/* Presentation Day: run-of-show, shared live timer, rehearsal log and a
 * tablet "stage display" for the presenter.
 *
 * Data: trackerData/presentationDay  (segments, limits, live run, rehearsals)
 *       trackerData/presentationStage (heartbeat from the stage tablet)
 *       trackerData/presentationClock (server-time offset per user)
 *
 * The timer is computed locally from one start timestamp, corrected to
 * Firestore server time, so every device shows the same countdown and
 * nothing is written every second.
 *
 * Views:
 *  - Controller (Presentation tab, laptop): controls, keyboard shortcuts,
 *    cues to the presenter, stage status and a preview of the stage.
 *  - Stage display (open the app with ?stage, tablet facing the presenter):
 *    full screen, display only, huge countdown, colour flashes and cues.
 * Hidden from the lecturer (internal team tool). */
(() => {
  'use strict';

  const DOC = 'presentationDay';
  const STAGE_DOC = 'presentationStage';
  const CLOCK_DOC = 'presentationClock';
  const WARN_SECONDS = 30;          // amber zone before a segment ends
  const MAX_REHEARSALS = 10;
  const DEFAULT_TALK = 25 * 60;     // 25 min presentation
  const DEFAULT_QNA = 25 * 60;      // 25 min Q&A
  const STEP_COOLDOWN_MS = 1500;    // stops a double-tap skipping a speaker
  const CUE_MS = 6000;              // how long a cue stays on the stage
  const HEARTBEAT_MS = 10000;       // stage tablet "I'm here" interval
  const STAGE_ONLINE_MS = 25000;    // stage counts as online within this window
  const CUES = ['Wrap up', 'Slow down', 'Louder', 'Next slide'];
  const STAGE_MODE = /(^|[?&])stage(=|&|$)/.test(location.search);

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let data = null;          // latest snapshot of presentationDay
  let stageInfo = null;     // latest snapshot of presentationStage
  let draft = null, draftLimits = null, dirty = false;
  let unsubscribe = null, unsubStage = null;
  let offset = 0, offsetReady = false;
  let tickTimer = null, heartbeatTimer = null;
  let wakeLock = null;
  let busy = false;
  let setupOpen = null, historyOpen = false;
  let authHooked = false;
  let lastStepAt = 0;
  let flashKey = '';        // stage flash bookkeeping

  // ------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------

  const ref = () => db.collection('trackerData').doc(DOC);
  const stageRef = () => db.collection('trackerData').doc(STAGE_DOC);
  const me = () => (typeof getCurrentUser === 'function' && getCurrentUser()) || 'Someone';
  const lecturer = () => typeof isLecturer === 'function' && isLecturer();
  const now = () => Date.now() + offset;
  const uid = () => Math.random().toString(36).slice(2, 10);
  const initial = name => (String(name || '?').trim()[0] || '?').toUpperCase();

  function memberNames() {
    try { return members.map(m => m.name); } catch (_) { return []; }
  }

  function fmt(sec) {
    const neg = sec < 0;
    const s = Math.abs(Math.round(sec));
    const out = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    return neg ? `+${out}` : out;
  }

  function clockTime(ms) {
    return new Date(ms - offset).toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' });
  }

  function parseTime(text) {
    const m = String(text || '').trim().match(/^(\d{1,3})(?::(\d{1,2}))?$/);
    if (!m) return null;
    const sec = Number(m[1]) * 60 + Number(m[2] || 0);
    return sec > 0 && sec <= 180 * 60 ? sec : null;
  }

  function defaultSegments() {
    const names = memberNames();
    const each = names.length ? Math.floor(DEFAULT_TALK / names.length) : DEFAULT_TALK;
    const segs = names.map((n, i) => ({ id: uid(), speaker: n, title: `Part ${i + 1}`, sec: each, qna: false }));
    segs.push({ id: uid(), speaker: 'All', title: 'Q&A', sec: DEFAULT_QNA, qna: true });
    return segs;
  }

  function segments() { return (data && Array.isArray(data.segments) && data.segments.length) ? data.segments : defaultSegments(); }
  function limits() { return Object.assign({ talk: DEFAULT_TALK, qna: DEFAULT_QNA }, data && data.limits); }
  function live() { return data && data.live && data.live.runId ? data.live : null; }

  function zoneOf(left) {
    if (left < 0) return 'over';
    if (left <= WARN_SECONDS) return 'warn';
    return 'ok';
  }

  // Everything the views need about the current moment.
  function model() {
    const segs = segments(), l = live(), lim = limits();
    if (!l) return { state: 'idle', segs, lim };
    if (l.idx >= segs.length) {
      const total = Object.values(l.actual || {}).reduce((a, v) => a + v, 0) / 1000;
      return { state: 'done', segs, lim, l, total };
    }
    const seg = segs[l.idx];
    const spent = ((l.acc || 0) + (l.running ? Math.max(0, now() - l.segStart) : 0)) / 1000;
    const left = seg.sec - spent;
    const actual = l.actual || {};
    const talkDone = segs.slice(0, l.idx).filter(s => !s.qna).reduce((a, s) => a + (actual[s.id] || 0) / 1000, 0);
    const talkPlannedSoFar = segs.slice(0, l.idx).filter(s => !s.qna).reduce((a, s) => a + s.sec, 0);
    const restPlanned = segs.slice(l.idx + 1).reduce((a, s) => a + s.sec, 0);
    const cue = l.cue && now() - l.cue.at < CUE_MS ? l.cue : null;
    return {
      state: 'run', segs, lim, l, seg, spent, left, zone: zoneOf(left), cue,
      next: segs[l.idx + 1] || null,
      talkElapsed: talkDone + (seg.qna ? 0 : spent),
      drift: talkDone - talkPlannedSoFar,             // + means behind
      endsAt: now() + Math.max(0, left) * 1000 + restPlanned * 1000
    };
  }

  function paceText(m) {
    if (m.seg.qna || m.l.idx === 0) return '';
    if (Math.abs(m.drift) < 5) return 'On pace';
    return m.drift > 0 ? `Behind by ${fmt(m.drift)}` : `Ahead by ${fmt(-m.drift)}`;
  }

  function stageOnline() {
    return !!(stageInfo && stageInfo.lastSeen && now() - stageInfo.lastSeen < STAGE_ONLINE_MS);
  }

  function status(msg) { const el = $('pd-status'); if (el) el.textContent = msg || ''; }

  // ------------------------------------------------------------
  // Server clock offset (so every device shows the same time)
  // ------------------------------------------------------------

  async function syncClock() {
    try {
      const clock = db.collection('trackerData').doc(CLOCK_DOC);
      const field = 'u_' + me().replace(/[^A-Za-z0-9]/g, '') + (STAGE_MODE ? '_stage' : '');
      const t0 = Date.now();
      await clock.set({ [field]: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      const snap = await clock.get({ source: 'server' });
      const t1 = Date.now();
      const server = snap.get(field);
      if (server && server.toMillis) {
        offset = server.toMillis() - (t0 + t1) / 2;
        offsetReady = true;
      }
    } catch (e) {
      console.warn('Presentation clock sync failed; using device clock.', e);
    }
  }

  // ------------------------------------------------------------
  // Firestore actions (transactions so two people can't double-press)
  // ------------------------------------------------------------

  async function mutate(fn, okMsg) {
    if (busy) return;
    busy = true;
    try {
      await db.runTransaction(async tx => {
        const snap = await tx.get(ref());
        const cur = snap.exists ? snap.data() : {};
        const next = fn(cur);
        if (next) tx.set(ref(), next, { merge: true });
      });
      if (okMsg) status(okMsg);
    } catch (e) {
      status(e && e.message && !/aborted/i.test(e.message) ? 'Could not update: ' + e.message : 'Someone else changed it first. Showing the latest.');
    } finally {
      busy = false;
      render();
    }
  }

  function startRun(mode) {
    if (!offsetReady) syncClock();
    const segs = segments();
    mutate(cur => {
      if (cur.live && cur.live.runId && cur.live.idx < (cur.segments || segs).length) return null; // already running
      return {
        segments: cur.segments && cur.segments.length ? cur.segments : segs,
        limits: cur.limits || limits(),
        live: { mode, runId: uid(), idx: 0, running: true, segStart: now(), acc: 0, actual: {}, by: me(), startedAt: now() }
      };
    }, mode === 'rehearsal' ? 'Rehearsal started.' : 'Live timer started.');
  }

  function togglePause() {
    const seen = live(); if (!seen || seen.idx >= segments().length) return;
    mutate(cur => {
      const l = cur.live;
      if (!l || l.runId !== seen.runId || l.idx !== seen.idx) return null;
      if (l.running) return { live: Object.assign({}, l, { running: false, acc: (l.acc || 0) + Math.max(0, now() - l.segStart) }) };
      return { live: Object.assign({}, l, { running: true, segStart: now() }) };
    });
  }

  function finishRecord(cur, l, actual) {
    if (l.mode !== 'rehearsal') return {};
    const rows = (cur.segments || []).map(s => ({ speaker: s.speaker, title: s.title, qna: !!s.qna, planned: s.sec, actual: actual[s.id] != null ? Math.round(actual[s.id] / 1000) : null }));
    const list = [{ runId: l.runId, at: now(), by: l.by || me(), rows }].concat(cur.rehearsals || []).slice(0, MAX_REHEARSALS);
    return { rehearsals: list };
  }

  function step(dir) {
    const seen = live(); if (!seen || seen.idx >= segments().length) return;
    if (Date.now() - lastStepAt < STEP_COOLDOWN_MS) { status('Wait a moment before moving again.'); return; }
    lastStepAt = Date.now();
    mutate(cur => {
      const l = cur.live, segs = cur.segments || [];
      if (!l || l.runId !== seen.runId || l.idx !== seen.idx) return null; // someone already moved it
      const seg = segs[l.idx];
      const actual = Object.assign({}, l.actual);
      const spent = (l.acc || 0) + (l.running ? Math.max(0, now() - l.segStart) : 0);
      if (dir > 0) {
        if (seg) actual[seg.id] = spent;
        const idx = l.idx + 1;
        if (idx >= segs.length) {
          return Object.assign({ live: Object.assign({}, l, { idx, running: false, acc: 0, actual, endedAt: now(), cue: null }) }, finishRecord(cur, l, actual));
        }
        return { live: Object.assign({}, l, { idx, acc: 0, segStart: now(), running: true, actual, cue: null }) };
      }
      if (l.idx <= 0) return null;
      const prev = segs[l.idx - 1];
      const acc = actual[prev.id] || 0;
      delete actual[prev.id];
      if (seg) delete actual[seg.id];
      return { live: Object.assign({}, l, { idx: l.idx - 1, acc, segStart: now(), actual, cue: null }) };
    });
  }

  function sendCue(text) {
    const seen = live();
    text = String(text || '').trim().slice(0, 40);
    if (!seen || !text || seen.idx >= segments().length) return;
    mutate(cur => {
      const l = cur.live;
      if (!l || l.runId !== seen.runId) return null;
      return { live: Object.assign({}, l, { cue: { id: uid(), text, at: now(), by: me() } }) };
    }, `Sent "${text}" to the stage display.`);
  }

  function stopRun() {
    const l = live(); if (!l) return;
    const done = l.idx >= segments().length;
    if (!done && !confirm('Stop this run? Times recorded so far will be discarded.')) return;
    mutate(() => ({ live: firebase.firestore.FieldValue.delete() }), done ? 'Run cleared.' : 'Run stopped.');
  }

  function saveSetup() {
    if (!draft) return;
    for (const s of draft) {
      if (!s.title.trim()) { status('Every segment needs a title.'); return; }
      if (!s.sec) { status('Check the times. Use minutes or mm:ss, e.g. 5 or 4:30.'); return; }
    }
    const clean = draft.map(s => ({ id: s.id, speaker: String(s.speaker).slice(0, 40), title: s.title.trim().slice(0, 80), sec: s.sec, qna: !!s.qna }));
    const lim = draftLimits;
    mutate(cur => {
      if (cur.live && cur.live.runId && cur.live.idx < (cur.segments || []).length) return null;
      return { segments: clean, limits: lim };
    }, 'Run-of-show saved.').then(() => { dirty = false; draft = null; render(); });
  }

  function clearRehearsals() {
    if (!confirm('Delete all rehearsal records?')) return;
    mutate(() => ({ rehearsals: [] }), 'Rehearsal records cleared.');
  }

  // ------------------------------------------------------------
  // Wake lock
  // ------------------------------------------------------------

  async function keepAwake(on) {
    try {
      if (on && !wakeLock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!on && wakeLock) {
        await wakeLock.release(); wakeLock = null;
      }
    } catch (_) { /* not supported or denied */ }
  }

  // ------------------------------------------------------------
  // Controller view (Presentation tab)
  // ------------------------------------------------------------

  function mount() {
    const sec = $('presentation');
    if (!sec || sec.dataset.mounted) return;
    sec.dataset.mounted = '1';
    sec.innerHTML = `
      <div class="pd-wrap">
        <div class="pd-head">
          <div><span class="pd-eyebrow">TEAM ONLY</span><h2>Presentation day</h2>
          <p>Control the timer here. Put the tablet in front of the presenter as the stage display.</p></div>
        </div>
        <p id="pd-status" class="pd-status" role="status"></p>
        <div id="pd-live"></div>
        <div id="pd-stagecard"></div>
        <div id="pd-setup"></div>
        <div id="pd-history"></div>
      </div>`;
  }

  function ring(m, size) {
    const r = size / 2 - 10, c = 2 * Math.PI * r;
    const frac = m.state === 'run' ? Math.min(1, Math.max(0, m.left / m.seg.sec)) : 1;
    return `<svg class="pd-ring" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="pd-ring-track"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="pd-ring-fill" id="pd-ring-fill"
        stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - frac)).toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    </svg>`;
  }

  function strip(m, id) {
    const l = m.l;
    return `<div class="pd-strip" ${id ? `id="${id}"` : ''}>${m.segs.map((s, i) => {
      const st = !l ? '' : i < l.idx ? 'done' : i === l.idx ? 'current' : '';
      return `<div class="pd-strip-seg ${st} ${s.qna ? 'qna' : ''}" style="flex:${s.sec}"><span>${s.qna ? 'Q&amp;A' : i + 1}</span></div>`;
    }).join('')}</div>`;
  }

  function runList(m) {
    const l = m.l;
    return `<ol class="pd-runlist">${m.segs.map((s, i) => {
      const actual = l && l.actual && l.actual[s.id] != null ? l.actual[s.id] / 1000 : null;
      const st = !l ? '' : i < l.idx ? 'done' : i === l.idx ? 'current' : '';
      const diff = actual == null ? null : actual - s.sec;
      return `<li class="${st}">
        <span class="pd-num">${s.qna ? '' : i + 1}</span>
        <span class="pd-who">${esc(s.speaker)}${s.qna ? ' · Q&amp;A' : ''}<small>${esc(s.title)}</small></span>
        <span class="pd-t">${actual == null ? fmt(s.sec) : fmt(actual)}${diff != null && Math.abs(diff) >= 5 ? `<b class="${diff > 0 ? 'pd-bad' : 'pd-good'}">${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))}</b>` : ''}</span>
      </li>`;
    }).join('')}</ol>`;
  }

  function renderLive() {
    const box = $('pd-live'); if (!box) return;
    const m = model();
    const talkPlanned = m.segs.filter(s => !s.qna).reduce((a, s) => a + s.sec, 0);
    const qnaPlanned = m.segs.filter(s => s.qna).reduce((a, s) => a + s.sec, 0);

    let left;
    if (m.state === 'idle') {
      left = `
        <div class="pd-ctl-top"><span class="pd-chip">Ready</span><span class="pd-sync">${offsetReady ? '● Synced' : '○ Device clock'}</span></div>
        <div class="pd-idle-body">
          <div class="pd-idle-big">${m.segs.filter(s => !s.qna).length} speakers</div>
          <div class="pd-idle-sub ${talkPlanned > m.lim.talk ? 'pd-bad' : ''}">Talk ${fmt(talkPlanned)} / ${fmt(m.lim.talk)} · Q&amp;A ${fmt(qnaPlanned)}</div>
          <div class="pd-btns">
            <button type="button" class="pd-primary" id="pd-start-live">▶ Start live</button>
            <button type="button" id="pd-start-reh">Start rehearsal</button>
          </div>
        </div>
        ${strip(m)}`;
    } else if (m.state === 'done') {
      left = `
        <div class="pd-ctl-top"><span class="pd-chip">${m.l.mode === 'rehearsal' ? 'Rehearsal finished' : 'Finished'}</span><span class="pd-sync">${offsetReady ? '● Synced' : '○ Device clock'}</span></div>
        <div class="pd-idle-body">
          <div class="pd-idle-big">Total ${fmt(m.total)}</div>
          <div class="pd-idle-sub">${m.l.mode === 'rehearsal' ? 'Saved to rehearsal records below.' : 'Clear it when you are done.'}</div>
          <div class="pd-btns"><button type="button" id="pd-clear">Clear</button></div>
        </div>
        ${strip(m)}`;
    } else {
      left = `
        <div class="pd-ctl-top"><span class="pd-chip">${m.l.mode === 'rehearsal' ? 'Rehearsal' : 'Live'} · segment ${m.l.idx + 1} of ${m.segs.length}${m.l.running ? '' : ' · paused'}</span><span class="pd-sync">${offsetReady ? '● Synced' : '○ Device clock'}</span></div>
        <div class="pd-speaker-row">
          <div class="pd-avatar">${esc(initial(m.seg.speaker))}</div>
          <div><div class="pd-name">${esc(m.seg.speaker)}</div><div class="pd-title">${esc(m.seg.title)}</div></div>
        </div>
        <div class="pd-main">
          <div class="pd-ringbox">${ring(m, 200)}
            <div class="pd-ringtext"><div class="pd-time" id="pd-time"></div><div class="pd-time-label" id="pd-time-label"></div></div>
          </div>
          <div class="pd-side">
            <div class="pd-info" id="pd-talk"></div>
            <div class="pd-info" id="pd-ends"></div>
            <div class="pd-nextbox">${m.next ? `<span>Next up</span><strong>${esc(m.next.speaker)} · ${esc(m.next.title)} (${fmt(m.next.sec)})</strong>` : '<span>Last segment</span>'}</div>
          </div>
        </div>
        <div class="pd-btns">
          <button type="button" id="pd-prev" ${m.l.idx === 0 ? 'disabled' : ''} title="Previous (←)">◀ Previous</button>
          <button type="button" id="pd-pause" title="Pause (P)">${m.l.running ? '❚❚ Pause' : '▶ Resume'}</button>
          <button type="button" class="pd-primary pd-wide" id="pd-next" title="Next speaker (→)">${m.next ? 'Next speaker ▶' : 'Finish ■'}</button>
          <button type="button" id="pd-stop">■ Stop</button>
        </div>
        <div class="pd-cues">
          <span>Cue to presenter</span>
          ${CUES.map(c => `<button type="button" class="pd-cue" data-cue="${esc(c)}">${esc(c)}</button>`).join('')}
          <form id="pd-cue-form" class="pd-cue-form"><input id="pd-cue-text" maxlength="40" placeholder="Custom cue" aria-label="Custom cue"><button type="submit">Send</button></form>
        </div>
        ${strip(m, 'pd-strip')}
        <div class="pd-keys">Shortcuts: → next · ← previous · P pause</div>`;
    }

    box.innerHTML = `
      <div class="pd-ctl pd-${m.zone || 'idle'}" id="pd-ctl">
        <div class="pd-ctl-main">${left}</div>
        <div class="pd-ctl-list"><h3>Run-of-show</h3>${runList(m)}</div>
      </div>`;

    if (m.state === 'idle') { $('pd-start-live').onclick = () => startRun('live'); $('pd-start-reh').onclick = () => startRun('rehearsal'); }
    if (m.state === 'done') $('pd-clear').onclick = stopRun;
    if (m.state === 'run') {
      $('pd-prev').onclick = () => step(-1);
      $('pd-next').onclick = () => step(1);
      $('pd-pause').onclick = togglePause;
      $('pd-stop').onclick = stopRun;
      box.querySelectorAll('.pd-cue').forEach(b => b.onclick = () => sendCue(b.dataset.cue));
      $('pd-cue-form').onsubmit = e => { e.preventDefault(); sendCue($('pd-cue-text').value); $('pd-cue-text').value = ''; };
      updateNumbers();
    }
  }

  // Updates only the changing numbers, so buttons are never rebuilt mid-click.
  function updateNumbers() {
    const m = model(), card = $('pd-ctl');
    if (m.state !== 'run' || !card || !$('pd-time')) return;
    card.classList.remove('pd-ok', 'pd-warn', 'pd-over');
    card.classList.add('pd-' + m.zone);
    $('pd-time').textContent = fmt(m.left);
    $('pd-time-label').textContent = m.left < 0 ? 'over time' : m.left <= WARN_SECONDS ? 'wrap up' : 'left of ' + fmt(m.seg.sec);
    const fill = $('pd-ring-fill');
    if (fill) {
      const c = Number(fill.getAttribute('stroke-dasharray'));
      fill.setAttribute('stroke-dashoffset', (c * (1 - Math.min(1, Math.max(0, m.left / m.seg.sec)))).toFixed(1));
    }
    const pace = paceText(m);
    $('pd-talk').innerHTML = `Talk <b>${fmt(m.talkElapsed)}</b> / ${fmt(m.lim.talk)}${pace ? ` · <span class="${m.drift > 5 ? 'pd-bad' : 'pd-good'}">${pace}</span>` : ''}`;
    $('pd-ends').textContent = `Ends at about ${clockTime(m.endsAt)}`;
    updatePreview(m);
  }

  // Stage status + a live miniature of what the tablet shows.
  function renderStageCard() {
    const box = $('pd-stagecard'); if (!box) return;
    const url = location.origin + location.pathname + '?stage';
    box.innerHTML = `
      <div class="pd-card pd-stagecard">
        <div class="pd-stage-status">
          <h3>Stage display (tablet)</h3>
          <div id="pd-stage-dot" class="pd-dot off">Not connected</div>
          <p>On the tablet, sign in once, then open:</p>
          <div class="pd-link"><code>${esc(url)}</code><button type="button" id="pd-copy">Copy link</button></div>
          <p class="pd-sub">Tablet in landscape, facing the presenter. Tap it once to go full screen.</p>
        </div>
        <div class="pd-preview" id="pd-preview" aria-label="Preview of the stage display"></div>
      </div>`;
    $('pd-copy').onclick = async () => { try { await navigator.clipboard.writeText(url); status('Stage link copied.'); } catch (_) { status(url); } };
    updatePreview(model());
  }

  function updatePreview(m) {
    const p = $('pd-preview');
    if (p) p.innerHTML = stageHTML(m, true);
    const dot = $('pd-stage-dot');
    if (dot) {
      const online = stageOnline();
      dot.className = 'pd-dot ' + (online ? 'on' : 'off');
      dot.textContent = online ? `Online${stageInfo && stageInfo.by ? ' · signed in as ' + stageInfo.by : ''}` : 'Not connected';
    }
  }

  function renderSetup() {
    const box = $('pd-setup'); if (!box) return;
    const l = live();
    if (l && l.idx < segments().length) {
      box.innerHTML = `<div class="pd-card pd-muted">Editing the run-of-show is locked while a run is in progress.</div>`;
      return;
    }
    if (!draft) { draft = segments().map(s => Object.assign({}, s)); draftLimits = Object.assign({}, limits()); }
    const names = memberNames().concat(['All']);

    box.innerHTML = `
      <details class="pd-card pd-setup" id="pd-setup-box" ${(setupOpen ?? !(data && data.segments)) || dirty ? 'open' : ''}>
        <summary><h3>Set up run-of-show</h3></summary>
        <div class="pd-limits">
          <label>Presentation slot (min)<input id="pd-lim-talk" inputmode="numeric" value="${Math.round(draftLimits.talk / 60)}"></label>
          <label>Q&amp;A slot (min)<input id="pd-lim-qna" inputmode="numeric" value="${Math.round(draftLimits.qna / 60)}"></label>
        </div>
        <div class="pd-edit-rows">${draft.map((s, i) => `
          <div class="pd-edit" data-i="${i}">
            <select data-f="speaker" aria-label="Speaker">${names.concat(names.includes(s.speaker) ? [] : [s.speaker]).map(n => `<option ${n === s.speaker ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
            <input data-f="title" value="${esc(s.title)}" placeholder="Material balance" aria-label="Segment title" maxlength="80">
            <input data-f="sec" value="${s.sec ? fmt(s.sec) : ''}" inputmode="numeric" placeholder="5:00" aria-label="Duration" class="pd-dur">
            <label class="pd-qna"><input type="checkbox" data-f="qna" ${s.qna ? 'checked' : ''}> Q&amp;A</label>
            <span class="pd-move">
              <button type="button" data-a="up" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" data-a="down" aria-label="Move down" ${i === draft.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" data-a="del" aria-label="Delete segment">✕</button>
            </span>
          </div>`).join('')}
        </div>
        <div class="pd-totals"></div>
        <div class="pd-actions">
          <button type="button" id="pd-add">+ Add segment</button>
          <button type="button" id="pd-equal">Split talk time equally</button>
          <button type="button" class="pd-primary" id="pd-save" ${dirty ? '' : 'disabled'}>Save</button>
        </div>
      </details>`;
    renderSetupTotals();

    $('pd-setup-box').addEventListener('toggle', e => { setupOpen = e.target.open; });
    box.querySelectorAll('.pd-edit').forEach(row => {
      const i = Number(row.dataset.i);
      row.querySelectorAll('[data-f]').forEach(el => {
        const f = el.dataset.f;
        const handler = () => {
          if (f === 'qna') draft[i].qna = el.checked;
          else if (f === 'sec') { draft[i].sec = parseTime(el.value); el.classList.toggle('pd-invalid', !draft[i].sec); }
          else draft[i][f] = el.value;
          dirty = true;
          $('pd-save').disabled = false;
          if (f !== 'title') renderSetupTotals();
        };
        el.addEventListener(f === 'title' || f === 'sec' ? 'input' : 'change', handler);
        if (f === 'sec') el.addEventListener('blur', () => { if (draft[i].sec) el.value = fmt(draft[i].sec); });
      });
      row.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'del') { if (draft.length <= 1) return; draft.splice(i, 1); }
        if (a === 'up' && i > 0) [draft[i - 1], draft[i]] = [draft[i], draft[i - 1]];
        if (a === 'down' && i < draft.length - 1) [draft[i + 1], draft[i]] = [draft[i], draft[i + 1]];
        dirty = true; renderSetup();
      });
    });
    const lim = (id, key) => $(id).addEventListener('input', e => { const v = Number(e.target.value); if (v > 0 && v <= 180) { draftLimits[key] = v * 60; dirty = true; $('pd-save').disabled = false; renderSetupTotals(); } });
    lim('pd-lim-talk', 'talk'); lim('pd-lim-qna', 'qna');
    $('pd-add').onclick = () => { const qi = draft.findIndex(s => s.qna); const seg = { id: uid(), speaker: memberNames()[0] || 'All', title: 'New segment', sec: 180, qna: false }; qi >= 0 ? draft.splice(qi, 0, seg) : draft.push(seg); dirty = true; renderSetup(); };
    $('pd-equal').onclick = () => { const talks = draft.filter(s => !s.qna); if (!talks.length) return; const each = Math.floor(draftLimits.talk / talks.length); talks.forEach(s => s.sec = each); dirty = true; renderSetup(); };
    $('pd-save').onclick = saveSetup;
  }

  function renderSetupTotals() {
    const el = document.querySelector('.pd-totals'); if (!el || !draft) return;
    const talk = draft.filter(s => !s.qna).reduce((a, s) => a + (s.sec || 0), 0);
    const qna = draft.filter(s => s.qna).reduce((a, s) => a + (s.sec || 0), 0);
    const over = talk - draftLimits.talk;
    el.classList.toggle('pd-bad', over > 0);
    el.textContent = `Talk ${fmt(talk)} / ${fmt(draftLimits.talk)}${over > 0 ? ` · over by ${fmt(over)}, trim before the day` : ''} · Q&A ${fmt(qna)} / ${fmt(draftLimits.qna)}`;
  }

  function renderHistory() {
    const box = $('pd-history'); if (!box) return;
    const runs = (data && data.rehearsals) || [];
    if (!runs.length) { box.innerHTML = `<div class="pd-card pd-muted">Rehearsal records appear here after you finish a rehearsal. Use them to see who regularly runs over and rebalance the time.</div>`; return; }

    const per = {};
    runs.forEach(r => r.rows.forEach(row => {
      if (row.qna || row.actual == null) return;
      (per[row.speaker] = per[row.speaker] || []).push(row.actual - row.planned);
    }));
    const avg = Object.entries(per).map(([name, d]) => ({ name, mean: d.reduce((a, v) => a + v, 0) / d.length }))
      .sort((a, b) => b.mean - a.mean);

    box.innerHTML = `
      <div class="pd-card">
        <h3>Rehearsal records</h3>
        <p class="pd-sub">Average over or under planned time, from ${runs.length} rehearsal${runs.length > 1 ? 's' : ''}.</p>
        <ul class="pd-avg">${avg.map(a => `<li><span>${esc(a.name)}</span><b class="${a.mean > 5 ? 'pd-bad' : a.mean < -5 ? 'pd-good' : ''}">${Math.abs(a.mean) < 5 ? 'On time' : (a.mean > 0 ? 'Over ' : 'Under ') + fmt(Math.abs(a.mean))}</b></li>`).join('')}</ul>
        <details id="pd-hist-box" ${historyOpen ? 'open' : ''}><summary>Each rehearsal</summary>
          ${runs.map(r => `<div class="pd-run"><div class="pd-run-head">${esc(new Date(r.at).toLocaleString('en-MY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · by ${esc(r.by)}</div>
            ${r.rows.map(row => `<div class="pd-row"><span>${esc(row.speaker)} · ${esc(row.title)}</span><span>${row.actual == null ? 'skipped' : `${fmt(row.actual)} / ${fmt(row.planned)}`}</span></div>`).join('')}</div>`).join('')}
        </details>
        <div class="pd-actions"><button type="button" class="pd-ghost" id="pd-clear-reh">Clear records</button></div>
      </div>`;
    $('pd-hist-box').addEventListener('toggle', e => { historyOpen = e.target.open; });
    $('pd-clear-reh').onclick = clearRehearsals;
  }

  // ------------------------------------------------------------
  // Stage display (tablet, ?stage)
  // ------------------------------------------------------------

  function stageHTML(m, mini) {
    if (m.state === 'idle') {
      return `<div class="pd-stage-inner pd-idle">
        <div class="pd-s-top"><span>Presentation day</span><span>${offsetReady ? '● Synced' : '○ Device clock'}</span></div>
        <div class="pd-s-wait">Waiting for the timer to start</div>
        <div class="pd-s-next">${m.segs[0] ? `First: ${esc(m.segs[0].speaker)} · ${esc(m.segs[0].title)}` : ''}</div>
        ${strip(m)}${mini ? '' : '<div class="pd-s-exit">Tap to go full screen · <a href="?" class="pd-s-exitlink">Exit stage</a></div>'}
      </div>`;
    }
    if (m.state === 'done') {
      return `<div class="pd-stage-inner pd-idle">
        <div class="pd-s-top"><span>Presentation day</span><span></span></div>
        <div class="pd-s-wait">Thank you</div>
        <div class="pd-s-next">Total ${fmt(m.total)}</div>
        ${strip(m)}
      </div>`;
    }
    const label = m.left < 0 ? 'OVER TIME' : m.left <= WARN_SECONDS ? 'WRAP UP' : m.l.running ? 'left' : 'PAUSED';
    return `<div class="pd-stage-inner pd-${m.zone}${m.l.running ? '' : ' pd-paused'}">
      <div class="pd-s-top"><span>${m.l.mode === 'rehearsal' ? 'Rehearsal' : 'Live'} · ${m.l.idx + 1} of ${m.segs.length}</span><span>${m.seg.qna ? '' : `Talk ${fmt(m.talkElapsed)} / ${fmt(m.lim.talk)}`}</span></div>
      <div class="pd-s-name">${esc(m.seg.speaker)}<small>${esc(m.seg.title)}</small></div>
      <div class="pd-s-time">${fmt(m.left)}</div>
      <div class="pd-s-label">${label}</div>
      <div class="pd-s-next">${m.next ? `Next: ${esc(m.next.speaker)}` : 'Last segment'}</div>
      ${strip(m)}
      ${m.cue ? `<div class="pd-s-cue">${esc(m.cue.text)}</div>` : ''}
    </div>`;
  }

  function renderStage() {
    let root = $('pd-stage');
    if (!root) {
      root = document.createElement('div');
      root.id = 'pd-stage';
      document.body.appendChild(root);
      root.addEventListener('click', e => {
        if (e.target.closest('a')) return;
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
        keepAwake(true);
      });
    }
    const m = model();
    root.innerHTML = stageHTML(m, false);

    // Flash the whole screen when the zone changes, and every 30 s in overtime.
    if (m.state === 'run') {
      const key = m.l.runId + ':' + m.l.idx;
      const z = m.zone === 'over' ? 'over' + Math.floor(-m.left / 30) : m.zone;
      const full = key + '|' + z;
      if (flashKey && flashKey !== full && flashKey.split('|')[0] === key && m.zone !== 'ok') {
        root.style.setProperty('--flash', m.zone === 'over' ? '#ef4444' : '#f59e0b');
        root.classList.remove('pd-flash'); void root.offsetWidth; root.classList.add('pd-flash');
        clearTimeout(renderStage.flashTimer);
        renderStage.flashTimer = setTimeout(() => root.classList.remove('pd-flash'), 1500);
      }
      flashKey = full;
    } else flashKey = '';
  }

  async function heartbeat() {
    try { await stageRef().set({ lastSeen: now(), by: me() }, { merge: true }); } catch (_) { /* offline */ }
  }

  function startStage() {
    if (lecturer()) return;
    document.body.classList.add('pd-stage-mode');
    listen();
    keepAwake(true);
    if (!heartbeatTimer) { heartbeat(); heartbeatTimer = setInterval(heartbeat, HEARTBEAT_MS); }
    renderStage();
  }

  // ------------------------------------------------------------
  // Render + lifecycle
  // ------------------------------------------------------------

  function render() {
    if (STAGE_MODE && document.body.classList.contains('pd-stage-mode')) { renderStage(); return; }
    if (!$('presentation') || !$('presentation').dataset.mounted) return;
    renderLive();
    renderStageCard();
    if (!document.activeElement || !document.activeElement.closest('#pd-setup')) renderSetup();
    renderHistory();
    const m = model();
    keepAwake(m.state === 'run' && m.l.running && !$('presentation').classList.contains('hidden'));
  }

  function tick() {
    if (STAGE_MODE && document.body.classList.contains('pd-stage-mode')) { renderStage(); return; }
    const m = model();
    if (m.state === 'run' && m.l.running) updateNumbers();
    else updatePreview(m);
  }

  function listen() {
    if (unsubscribe || typeof db === 'undefined' || !db) return;
    if (!offsetReady) syncClock().then(render);
    unsubscribe = ref().onSnapshot(snap => {
      data = snap.exists ? snap.data() : {};
      if (!dirty) draft = null;
      render();
    }, err => status('Could not load presentation data: ' + err.message));
    unsubStage = stageRef().onSnapshot(snap => { stageInfo = snap.exists ? snap.data() : null; updatePreview(model()); }, () => {});
    if (!tickTimer) tickTimer = setInterval(tick, 250);
    if (!authHooked && typeof auth !== 'undefined' && auth && auth.onAuthStateChanged) { authHooked = true; auth.onAuthStateChanged(u => { if (!u) stop(); }); }
  }

  function stop() {
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    if (unsubStage) { unsubStage(); unsubStage = null; }
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
    keepAwake(false);
    data = null; stageInfo = null; draft = null; dirty = false; offsetReady = false;
    document.body.classList.remove('pd-stage-mode');
    const st = $('pd-stage'); if (st) st.remove();
  }

  function open() {
    if (lecturer()) { stop(); return; }
    mount();
    listen();
    render();
  }

  function onKey(e) {
    if (STAGE_MODE) return;
    const sec = $('presentation');
    if (!sec || sec.classList.contains('hidden') || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
    const m = model();
    if (m.state !== 'run') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); togglePause(); }
  }

  function install() {
    if ($('presentation')) return;
    const anchor = $('gantt') || document.querySelector('.section');
    if (!anchor) return;
    const sec = document.createElement('section');
    sec.id = 'presentation';
    sec.className = 'section hidden';
    anchor.after(sec);

    const meetings = $('navMeetings');
    if (meetings && !$('navPresentation')) {
      const btn = document.createElement('button');
      btn.id = 'navPresentation';
      btn.type = 'button';
      btn.textContent = '🎤 Presentation';
      btn.onclick = () => showSection('presentation');
      meetings.after(btn);
    }

    const origShow = window.showSection;
    if (typeof origShow === 'function') {
      window.showSection = function (name) {
        if (name === 'presentation' && lecturer()) name = 'dashboard';
        const args = [name].concat([].slice.call(arguments, 1));
        const result = origShow.apply(this, args);
        if (name === 'presentation') open();
        else if (!STAGE_MODE) keepAwake(false);
        return result;
      };
    }
    const origRoles = window.applyRoleRestrictions;
    const syncNav = () => { const b = $('navPresentation'); if (b) b.style.display = lecturer() ? 'none' : ''; if (lecturer()) stop(); };
    if (typeof origRoles === 'function') {
      window.applyRoleRestrictions = function () { const r = origRoles.apply(this, arguments); syncNav(); return r; };
    }
    syncNav();

    // Stage mode starts once the app has signed in and entered.
    if (STAGE_MODE) {
      const origEnter = window.enterApp;
      if (typeof origEnter === 'function') {
        window.enterApp = function () { const r = origEnter.apply(this, arguments); startStage(); return r; };
      }
      // If the app already signed in before this script installed.
      if (typeof auth !== 'undefined' && auth && auth.currentUser) startStage();
    }

    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (STAGE_MODE && document.body.classList.contains('pd-stage-mode')) keepAwake(true);
      else { const m = model(); if (m.state === 'run' && m.l.running && !$('presentation').classList.contains('hidden')) keepAwake(true); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();

  // Exposed for tests only.
  window.dpPresentation = { fmt, parseTime, zoneOf, startStage, _state: () => ({ data, offset, offsetReady, stageInfo }) };
})();
