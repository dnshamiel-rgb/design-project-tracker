/* Presentation Day: run-of-show, shared live timer and rehearsal log.
 * Data: trackerData/presentationDay (segments, live state, rehearsals).
 * Clock: each device estimates its offset to Firestore server time via
 * trackerData/presentationClock, so every phone shows the same countdown.
 * The timer is computed locally from one start timestamp; nothing is
 * written every second. Hidden from the lecturer (internal team tool). */
(() => {
  'use strict';

  const DOC = 'presentationDay';
  const CLOCK_DOC = 'presentationClock';
  const WARN_SECONDS = 30;          // amber zone before a segment ends
  const MAX_REHEARSALS = 10;
  const DEFAULT_TALK = 25 * 60;     // 25 min presentation
  const DEFAULT_QNA = 25 * 60;      // 25 min Q&A

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let data = null;          // latest snapshot of the doc
  let draft = null;         // segments being edited in setup
  let draftLimits = null;
  let dirty = false;
  let unsubscribe = null;
  let offset = 0;           // serverMs - Date.now()
  let offsetReady = false;
  let tickTimer = null;
  let wakeLock = null;
  let lastZone = '';        // for vibration on zone change
  let lastZoneKey = '';
  let busy = false;
  let focusView = false;
  let setupOpen = null;     // remembers whether the setup panel is expanded
  let historyOpen = false;
  let authHooked = false;
  let lastStepAt = 0;       // guards against double-taps skipping a speaker
  const STEP_COOLDOWN_MS = 1500;

  // ------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------

  const ref = () => db.collection('trackerData').doc(DOC);
  const me = () => (typeof getCurrentUser === 'function' && getCurrentUser()) || 'Someone';
  const lecturer = () => typeof isLecturer === 'function' && isLecturer();
  const now = () => Date.now() + offset;
  const uid = () => Math.random().toString(36).slice(2, 10);

  function memberNames() {
    try { return members.map(m => m.name); } catch (_) { return []; }
  }

  function fmt(sec, signed) {
    const neg = sec < 0;
    const s = Math.abs(Math.round(sec));
    const out = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    return neg ? `+${out}` : (signed ? `-${out}` : out);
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

  function elapsedMs(l) {
    if (!l) return 0;
    return (l.acc || 0) + (l.running ? Math.max(0, now() - l.segStart) : 0);
  }

  function status(msg) { const el = $('pd-status'); if (el) el.textContent = msg || ''; }

  // ------------------------------------------------------------
  // Server clock offset (so every phone shows the same time)
  // ------------------------------------------------------------

  async function syncClock() {
    try {
      const clock = db.collection('trackerData').doc(CLOCK_DOC);
      const field = 'u_' + me().replace(/[^A-Za-z0-9]/g, '');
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
    const seen = live(); if (!seen) return;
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
    const seen = live(); if (!seen) return;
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
          return Object.assign({ live: Object.assign({}, l, { idx, running: false, acc: 0, actual, endedAt: now() }) }, finishRecord(cur, l, actual));
        }
        return { live: Object.assign({}, l, { idx, acc: 0, segStart: now(), running: true, actual }) };
      }
      if (l.idx <= 0) return null;
      const prev = segs[l.idx - 1];
      const acc = actual[prev.id] || 0;
      delete actual[prev.id];
      if (seg) delete actual[seg.id];
      return { live: Object.assign({}, l, { idx: l.idx - 1, acc, segStart: now(), actual }) };
    });
  }

  function stopRun() {
    const l = live(); if (!l) return;
    const done = l.idx >= segments().length;
    if (!done && !confirm('Stop this run? Times recorded so far will be discarded.')) return;
    mutate(cur => ({ live: firebase.firestore.FieldValue.delete() }), done ? 'Run cleared.' : 'Run stopped.');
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
  // Wake lock + vibration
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

  function buzz(zone, key) {
    if (key !== lastZoneKey) { lastZoneKey = key; lastZone = zone; return; } // new segment: no buzz
    if (zone === lastZone) return;
    lastZone = zone;
    if (!('vibrate' in navigator)) return;
    if (zone === 'warn') navigator.vibrate(250);
    if (zone === 'over') navigator.vibrate([250, 120, 250]);
  }

  // ------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------

  function mount() {
    const sec = $('presentation');
    if (!sec || sec.dataset.mounted) return;
    sec.dataset.mounted = '1';
    sec.innerHTML = `
      <div class="pd-wrap">
        <div class="pd-head">
          <div><span class="pd-eyebrow">TEAM ONLY</span><h2>Presentation day</h2>
          <p>Run-of-show and a shared timer. Anyone in the team can control it.</p></div>
          <button type="button" id="pd-focus" class="pd-ghost">Focus view</button>
        </div>
        <p id="pd-status" class="pd-status" role="status"></p>
        <div id="pd-live"></div>
        <div id="pd-list"></div>
        <div id="pd-setup"></div>
        <div id="pd-history"></div>
      </div>`;
    $('pd-focus').onclick = () => { focusView = !focusView; sec.classList.toggle('pd-focus', focusView); $('pd-focus').textContent = focusView ? 'Exit focus view' : 'Focus view'; };
  }

  function zoneOf(left, seg) {
    if (left < 0) return 'over';
    if (left <= WARN_SECONDS) return 'warn';
    return 'ok';
  }

  function renderLive() {
    const box = $('pd-live'); if (!box) return;
    const segs = segments(), l = live(), lim = limits();
    const talkPlanned = segs.filter(s => !s.qna).reduce((a, s) => a + s.sec, 0);

    if (!l) {
      box.innerHTML = `
        <div class="pd-card pd-idle">
          <div class="pd-idle-text"><strong>Ready</strong><span>${segs.filter(s => !s.qna).length} speakers · talk ${fmt(talkPlanned)} / ${fmt(lim.talk)} · Q&amp;A ${fmt(segs.filter(s => s.qna).reduce((a, s) => a + s.sec, 0))}</span></div>
          <div class="pd-actions">
            <button type="button" class="pd-primary" id="pd-start-live">Start live</button>
            <button type="button" id="pd-start-reh">Start rehearsal</button>
          </div>
        </div>`;
      $('pd-start-live').onclick = () => startRun('live');
      $('pd-start-reh').onclick = () => startRun('rehearsal');
      keepAwake(false);
      return;
    }

    const done = l.idx >= segs.length;
    if (done) {
      const total = Object.values(l.actual || {}).reduce((a, v) => a + v, 0) / 1000;
      box.innerHTML = `
        <div class="pd-card pd-idle">
          <div class="pd-idle-text"><strong>${l.mode === 'rehearsal' ? 'Rehearsal finished' : 'Finished'}</strong><span>Total ${fmt(total)}${l.mode === 'rehearsal' ? ' · saved to rehearsal records below' : ''}</span></div>
          <div class="pd-actions"><button type="button" id="pd-clear">Clear</button></div>
        </div>`;
      $('pd-clear').onclick = stopRun;
      keepAwake(false);
      return;
    }

    const seg = segs[l.idx];
    const next = segs[l.idx + 1];

    box.innerHTML = `
      <div class="pd-card pd-timer" id="pd-timer">
        <div class="pd-meta">
          <span>${l.mode === 'rehearsal' ? 'Rehearsal' : 'Live'} · segment ${l.idx + 1} of ${segs.length}${l.running ? '' : ' · paused'}</span>
          <span>${offsetReady ? 'Synced' : 'Device clock'}</span>
        </div>
        <div class="pd-now">${seg.qna ? 'Q&amp;A' : 'Now speaking'}</div>
        <div class="pd-speaker">${esc(seg.speaker)} · ${esc(seg.title)}</div>
        <div class="pd-clock">
          <div class="pd-time" id="pd-time" aria-live="off"></div>
          <div class="pd-time-label" id="pd-time-label"></div>
        </div>
        <div class="pd-bar"><div id="pd-bar"></div></div>
        <div class="pd-pace"><span id="pd-talk"></span><span id="pd-drift"></span></div>
        ${next ? `<div class="pd-next"><span>Next:</span> ${esc(next.speaker)} · ${esc(next.title)} (${fmt(next.sec)})</div>` : '<div class="pd-next">Last segment</div>'}
        <div class="pd-controls">
          <button type="button" id="pd-prev" aria-label="Previous segment" ${l.idx === 0 ? 'disabled' : ''}>◀</button>
          <button type="button" id="pd-pause">${l.running ? 'Pause' : 'Resume'}</button>
          <button type="button" class="pd-primary pd-wide" id="pd-next">${next ? 'Next speaker ▶' : 'Finish'}</button>
          <button type="button" id="pd-stop" class="pd-ghost">Stop</button>
        </div>
      </div>`;
    $('pd-prev').onclick = () => step(-1);
    $('pd-next').onclick = () => step(1);
    $('pd-pause').onclick = togglePause;
    $('pd-stop').onclick = stopRun;
    updateNumbers();
    keepAwake(l.running && !$('presentation').classList.contains('hidden'));
  }

  // Updates only the changing numbers, so buttons are never rebuilt mid-click.
  function updateNumbers() {
    const l = live(), segs = segments(), card = $('pd-timer');
    if (!l || !card || l.idx >= segs.length) return;
    const lim = limits(), seg = segs[l.idx];
    const spent = elapsedMs(l) / 1000;
    const left = seg.sec - spent;
    const zone = zoneOf(left, seg);
    buzz(zone, l.runId + ':' + l.idx);

    const talkDone = segs.slice(0, l.idx).filter(s => !s.qna).reduce((a, s) => a + ((l.actual || {})[s.id] || 0) / 1000, 0);
    const talkPlannedSoFar = segs.slice(0, l.idx).filter(s => !s.qna).reduce((a, s) => a + s.sec, 0);
    const drift = talkDone - talkPlannedSoFar; // + means behind schedule
    const talkElapsed = talkDone + (seg.qna ? 0 : spent);

    card.classList.remove('pd-ok', 'pd-warn', 'pd-over');
    card.classList.add('pd-' + zone);
    $('pd-time').textContent = fmt(left);
    $('pd-time-label').textContent = left < 0 ? 'over time' : left <= WARN_SECONDS ? 'left · wrap up' : 'left of ' + fmt(seg.sec);
    $('pd-bar').style.width = Math.min(100, Math.max(0, spent / seg.sec * 100)).toFixed(1) + '%';
    $('pd-talk').textContent = `Talk ${fmt(talkElapsed)} / ${fmt(lim.talk)}`;
    $('pd-drift').textContent = seg.qna || l.idx === 0 ? '' : Math.abs(drift) < 5 ? 'On pace' : drift > 0 ? `Behind by ${fmt(drift)}` : `Ahead by ${fmt(-drift)}`;
  }

    function tick() {
    const l = live();
    if (!l || !l.running || l.idx >= segments().length) return;
    updateNumbers();
  }

  function renderList() {
    const box = $('pd-list'); if (!box) return;
    const segs = segments(), l = live();
    box.innerHTML = `
      <div class="pd-card">
        <h3>Run-of-show</h3>
        <ol class="pd-rows">${segs.map((s, i) => {
          const actual = l && l.actual && l.actual[s.id] != null ? l.actual[s.id] / 1000 : null;
          const state = !l ? '' : i < l.idx ? 'done' : i === l.idx ? 'current' : '';
          const diff = actual == null ? '' : actual - s.sec;
          return `<li class="pd-row ${state}">
            <span class="pd-row-name">${state === 'done' ? '✓ ' : state === 'current' ? '▶ ' : ''}${esc(s.speaker)} · ${esc(s.title)}${s.qna ? ' <em>Q&amp;A</em>' : ''}</span>
            <span class="pd-row-time">${actual == null ? fmt(s.sec) : `${fmt(actual)} / ${fmt(s.sec)}`}${diff !== '' && Math.abs(diff) >= 5 ? ` <b class="${diff > 0 ? 'pd-bad' : 'pd-good'}">${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))}</b>` : ''}</span>
          </li>`;
        }).join('')}</ol>
      </div>`;
  }

  function renderSetup() {
    const box = $('pd-setup'); if (!box) return;
    const l = live();
    if (l && l.idx < segments().length) {
      box.innerHTML = `<div class="pd-card pd-muted">Editing is locked while a run is in progress.</div>`;
      return;
    }
    if (!draft) { draft = segments().map(s => Object.assign({}, s)); draftLimits = Object.assign({}, limits()); }
    const names = memberNames().concat(['All']);
    const talk = draft.filter(s => !s.qna).reduce((a, s) => a + (s.sec || 0), 0);
    const qna = draft.filter(s => s.qna).reduce((a, s) => a + (s.sec || 0), 0);
    const over = talk - draftLimits.talk;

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
        <div class="pd-totals ${over > 0 ? 'pd-bad' : ''}">
          Talk ${fmt(talk)} / ${fmt(draftLimits.talk)}${over > 0 ? ` · over by ${fmt(over)}, trim before the day` : ''} · Q&amp;A ${fmt(qna)} / ${fmt(draftLimits.qna)}
        </div>
        <div class="pd-actions">
          <button type="button" id="pd-add">+ Add segment</button>
          <button type="button" id="pd-equal">Split talk time equally</button>
          <button type="button" class="pd-primary" id="pd-save" ${dirty ? '' : 'disabled'}>Save</button>
        </div>
      </details>`;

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

    // Average difference per speaker (talk segments only) across rehearsals.
    const per = {};
    runs.forEach(r => r.rows.forEach(row => {
      if (row.qna || row.actual == null) return;
      (per[row.speaker] = per[row.speaker] || []).push(row.actual - row.planned);
    }));
    const avg = Object.entries(per).map(([name, d]) => ({ name, n: d.length, mean: d.reduce((a, v) => a + v, 0) / d.length }))
      .sort((a, b) => b.mean - a.mean);

    box.innerHTML = `
      <div class="pd-card">
        <h3>Rehearsal records</h3>
        <p class="pd-sub">Average over or under planned time, from ${runs.length} rehearsal${runs.length > 1 ? 's' : ''}.</p>
        <ul class="pd-avg">${avg.map(a => `<li><span>${esc(a.name)}</span><b class="${a.mean > 5 ? 'pd-bad' : a.mean < -5 ? 'pd-good' : ''}">${Math.abs(a.mean) < 5 ? 'On time' : (a.mean > 0 ? 'Over ' : 'Under ') + fmt(Math.abs(a.mean))}</b></li>`).join('')}</ul>
        <details id="pd-hist-box" ${historyOpen ? 'open' : ''}><summary>Each rehearsal</summary>
          ${runs.map(r => `<div class="pd-run"><div class="pd-run-head">${esc(new Date(r.at).toLocaleString('en-MY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · by ${esc(r.by)}</div>
            ${r.rows.map(row => `<div class="pd-row"><span class="pd-row-name">${esc(row.speaker)} · ${esc(row.title)}</span><span class="pd-row-time">${row.actual == null ? 'skipped' : `${fmt(row.actual)} / ${fmt(row.planned)}`}</span></div>`).join('')}</div>`).join('')}
        </details>
        <div class="pd-actions"><button type="button" class="pd-ghost" id="pd-clear-reh">Clear records</button></div>
      </div>`;
    $('pd-hist-box').addEventListener('toggle', e => { historyOpen = e.target.open; });
    $('pd-clear-reh').onclick = clearRehearsals;
  }

  function render() {
    if (!$('presentation') || !$('presentation').dataset.mounted) return;
    renderLive(); renderList();
    if (!document.activeElement || !document.activeElement.closest('#pd-setup')) renderSetup();
    renderHistory();
  }

  // ------------------------------------------------------------
  // Lifecycle
  // ------------------------------------------------------------

  function listen() {
    if (unsubscribe || typeof db === 'undefined' || !db) return;
    if (!offsetReady) syncClock().then(render);
    unsubscribe = ref().onSnapshot(snap => {
      data = snap.exists ? snap.data() : {};
      if (!dirty) draft = null;
      render();
    }, err => status('Could not load presentation data: ' + err.message));
    if (!tickTimer) tickTimer = setInterval(tick, 250);
    if (!authHooked && typeof auth !== 'undefined' && auth && auth.onAuthStateChanged) { authHooked = true; auth.onAuthStateChanged(u => { if (!u) stop(); }); }
  }

  function stop() {
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    keepAwake(false);
    data = null; draft = null; dirty = false; offsetReady = false;
  }

  function open() {
    if (lecturer()) { stop(); return; }
    mount();
    listen();
    render();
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

    // Open/refresh when the section is shown; hide the nav from the lecturer.
    const origShow = window.showSection;
    if (typeof origShow === 'function') {
      window.showSection = function (name) {
        if (name === 'presentation' && lecturer()) name = 'dashboard';
        const result = origShow.apply(this, arguments.length ? [name].concat([].slice.call(arguments, 1)) : arguments);
        if (name === 'presentation') open();
        else keepAwake(false);
        return result;
      };
    }
    const origRoles = window.applyRoleRestrictions;
    const syncNav = () => { const b = $('navPresentation'); if (b) b.style.display = lecturer() ? 'none' : ''; if (lecturer()) stop(); };
    if (typeof origRoles === 'function') {
      window.applyRoleRestrictions = function () { const r = origRoles.apply(this, arguments); syncNav(); return r; };
    }
    syncNav();

    document.addEventListener('visibilitychange', () => {
      const l = live();
      if (document.visibilityState === 'visible' && l && l.running && !$('presentation').classList.contains('hidden')) keepAwake(true);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();

  // Exposed for tests only.
  window.dpPresentation = { fmt, parseTime, zoneOf, _state: () => ({ data, offset, offsetReady }) };
})();
