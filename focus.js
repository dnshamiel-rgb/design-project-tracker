/* Focus: the end-of-semester climb. First page for team members; the full tracker stays one click away.
   Reads tasks and Calendar events. Its only stored data is trackerData/focusView {routeIds, gold}.
   Never shown to the lecturer. Preview the ending with ?summit */
(() => {
"use strict";
const Q=new URLSearchParams(location.search),PREVIEW=Q.has("summit"),SKIP=Q.has("doom")||/(^|[?&])stage(=|&|$)/.test(location.search);
const NS="http://www.w3.org/2000/svg",calm=matchMedia("(prefers-reduced-motion: reduce)").matches,DIR="focus/",VER="?v=2";
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],HR=36e5,FINALE_DELAY=4*HR;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),cut=(s,n)=>s.length>n?s.slice(0,n-1).trim()+"…":s;
const short=s=>{s=s.replace(/\s*\([^)]*\)\s*$/,"");if(s.length<=25)return s;const w=s.slice(0,26).split(" ");if(w.length<2)return cut(s,25);w.pop();return w.join(" ").replace(/[\s&,–-]*(\d+(\.\d+)*)?$/,"")};
const mix=(a,b,t)=>a+(b-a)*t;
const head_=document.querySelector(".main > .header"),first=document.querySelector(".main .section");if(!head_||!first)return;

const css=document.createElement("style");css.textContent=`
#focus{position:fixed;inset:0;z-index:40;overflow:hidden;background:#96cbde;color:#0f2140;font-family:Archivo,Inter,system-ui,sans-serif}
#focus.hidden{display:none}
#fx-st{position:absolute;left:50%;bottom:0;width:1440px;height:900px;margin:0;transform-origin:50% 100%}
#fx-w,#fx-sv,#fx-s1,#fx-s2,#fx-s3,#fx-fc{position:absolute;left:0;top:0;width:1440px;height:900px;overflow:visible}
#fx-gl,#fx-top>img{position:absolute;left:-480px;top:0;width:2400px;height:900px;max-width:none}#fx-gl{background:url(${DIR}dark.webp${VER}) 0 0/100% 100%}
#fx-top{position:absolute;inset:0;visibility:hidden;pointer-events:none;transform-origin:50% 70%}
#fx-fl,#fx-veil{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}#fx-veil{background:#fff6ea}
#focus text{font-family:Archivo,Inter,system-ui,sans-serif}
#focus .n{font-size:20px;font-weight:600;fill:#fff;letter-spacing:-.01em}#focus .s{font-size:16px;font-weight:500;fill:#d6e4f2}#focus .d{fill:#0f2140}
#focus .lb rect{fill:#0f2140;opacity:.86}#focus .node{cursor:pointer}#focus .node:focus{outline:none}
#focus .c{fill:#fff;stroke:#0f2140;stroke-width:4;transition:fill .3s}#focus .me .c,#focus .ok .c{fill:#ffc52e}#focus .me .s{fill:#ffc52e}#focus .ok .n,#focus .ok .s{fill:#b9cde2}
#focus .node:hover rect{opacity:1}#focus .node:focus-visible rect{stroke:#fff;stroke-width:3}#focus .k{opacity:0;stroke:#0f2140;stroke-width:3;fill:none}#focus .ok .k{opacity:1}
#fx-tx{position:absolute;left:48px;top:118px}#fx-h{margin:0;font:800 84px/.92 Archivo,Inter,sans-serif;letter-spacing:-.045em;color:#0f2140}#fx-sub{margin:14px 0 0;font-size:21px;font-weight:500;color:#0f2140}
#fx-bt{display:flex;gap:8px;margin-top:20px;flex-wrap:wrap}#fx-bt button,#fx-pop button{height:42px;border:0;border-radius:99px;padding:0 18px;background:#0f2140;color:#fff;font:600 16px Archivo,Inter,sans-serif;cursor:pointer}#fx-bt button.lt,#fx-pop button.lt{background:#ffffffb0;color:#0f2140}#fx-bt .gold{background:#ffc52e!important;color:#0f2140!important}#focus button[hidden]{display:none}
#fx-pop{position:absolute;z-index:5;width:310px;padding:18px;border-radius:14px;background:#fff;color:#0f2140;box-shadow:0 12px 34px #0f214055}#fx-pop[hidden]{display:none}#fx-pop h3{margin:0;font-size:19px;line-height:1.25;font-weight:600}#fx-pop p{margin:8px 0 14px;font-size:16px;line-height:1.45;color:#41506b}#fx-pop div{display:flex;gap:8px}#fx-pop button{flex:1;padding:0 10px}#fx-pop button.lt{background:#e8edf4}
#fx-list{display:none}
#fx-sw{display:flex;padding:4px;border-radius:99px;background:#e6ecf6}#fx-sw button{border:0;border-radius:99px;padding:8px 16px;background:none;font:600 14px Inter,sans-serif;color:#334155;cursor:pointer;box-shadow:none}#fx-sw button[aria-pressed=true]{background:#0f2140;color:#fff}#fx-sw button:focus-visible,#focus button:focus-visible{outline:3px solid #2563eb;outline-offset:2px}
body.fx-on{overflow:hidden}body.fx-on .sidebar,body.fx-on .mobile-sidebar-overlay{display:none!important}
body.fx-on .main>.header{position:fixed!important;top:0;left:0;right:0;z-index:50;margin:0;padding:14px 32px!important;background:none!important;border:0!important;flex-wrap:nowrap;pointer-events:none}
body.fx-on .main>.header>*{pointer-events:auto}body.fx-on .main>.header>div:first-child{display:none}body.fx-on .main>.header .header-actions{width:100%;justify-content:flex-start}body.fx-on #fx-sw{margin-right:auto;background:#ffffff90}
body.fx-on .main>.announcement-banner:not(.hidden){position:fixed;z-index:49;top:76px;left:50%;transform:translateX(-50%);margin:0;width:max-content;max-width:min(640px,calc(100vw - 32px))}
#brainstormDrawer:not(.open){box-shadow:none!important}
@media(max-width:760px){
 body.fx-on .main>.header{padding:14px 12px 0 70px!important;flex-direction:row}body.fx-on .main>.header .header-actions{gap:6px;flex-wrap:nowrap}body.fx-on .brainstorm-header-wrap,body.fx-on #brainstormBtn{flex:none;width:44px;min-width:0;padding:0;justify-content:center}body.fx-on .header .add-btn,body.fx-on .team-chat-label,body.fx-on .header .online-count,body.fx-on #currentUserBadge{display:none}#fx-sw button{padding:8px 12px}
 body:not(.fx-on) #fx-sw{order:-1;flex:1 0 100%;justify-content:center}body:not(.fx-on) .header-actions{flex-wrap:wrap}
 #focus{overflow-y:auto;background:#22365c}#focus .lb,#focus .d{display:none}#fx-st{bottom:auto;top:0;transform-origin:0 0}
 #fx-bd{position:relative;height:var(--hh);overflow:hidden;background:#96cbde}
 #fx-tx{left:0;top:auto;position:relative;padding:22px 20px 4px;background:#22365c}#fx-tx *{color:#fff}#fx-h{font-size:46px}#fx-sub{font-size:17px}#fx-bt button.lt{color:#0f2140}
 #fx-list{display:block;list-style:none;margin:0;padding:12px 20px 40px}#fx-list li{position:relative;padding:0 0 0 38px}#fx-list li:not(:last-child)::before{content:"";position:absolute;left:11px;top:22px;bottom:-14px;border-left:3px dotted #9db4d0}
 #fx-list li>i{position:absolute;left:2px;top:14px;width:20px;height:20px;border-radius:50%;background:#fff;border:3px solid #0f2140;z-index:1}#fx-list .me>i,#fx-list .ok>i{background:#ffc52e}#fx-list .cp>i{border-radius:4px;background:#ff5a3c}
 #fx-list button,#fx-list .t{display:block;width:100%;padding:10px 0;border:0;background:none;text-align:left;font:600 17px/1.3 Archivo,Inter,sans-serif;color:#fff}#fx-list small{display:block;margin-top:2px;font-size:15px;font-weight:500;color:#c3d4e8}#fx-list .me small{color:#ffc52e}
 #fx-pop{position:fixed;left:16px!important;right:16px;bottom:16px;top:auto!important;width:auto}
}`;document.head.append(css);

const root=document.createElement("section");root.id="focus";root.className="section hidden";root.setAttribute("aria-label","Focus");
root.innerHTML=`<div id="fx-bd"><div id="fx-st"><div id="fx-w"><canvas id="fx-gl" aria-hidden="true"></canvas><svg id="fx-sv" viewBox="0 0 1440 900"></svg></div>
<div id="fx-top"><img data-src="${DIR}summit.webp${VER}" alt=""><svg id="fx-s1" viewBox="0 0 1440 900"><g id="fx-sun"></g><g id="fx-late"></g></svg><img data-src="${DIR}ledge.webp${VER}" alt=""><svg id="fx-s2" viewBox="0 0 1440 900"><g id="fx-gp"></g></svg><canvas id="fx-fc" width="1440" height="900"></canvas><svg id="fx-s3" viewBox="0 0 1440 900"><g id="fx-ml"></g><g id="fx-cf2"></g><g id="fx-nm"></g></svg></div></div>
<div id="fx-veil"></div><div id="fx-fl"></div></div><div id="fx-tx"><h2 id="fx-h"></h2><p id="fx-sub"></p><div id="fx-bt"><button type="button" id="fx-gd" class="gold" hidden>We got Gold</button><button type="button" id="fx-sa" class="lt" hidden>Save photo</button><button type="button" id="fx-ag" class="lt" hidden>Play again</button></div></div><ol id="fx-list"></ol><div id="fx-pop" role="dialog" hidden></div>`;
first.before(root);const $=i=>root.querySelector("#fx-"+i);
const sw=document.createElement("div");sw.id="fx-sw";sw.hidden=true;sw.setAttribute("role","group");sw.setAttribute("aria-label","View");sw.innerHTML='<button type="button" data-m="focus">Focus</button><button type="button" data-m="full">Full</button>';head_.querySelector(".header-actions").prepend(sw);

// ---------- route ----------
const P=[[395,790],[646,804],[926,788],[1118,712],[972,658],[676,640],[452,592]],C=[[618,490],[905,338],[799,84]],A=[[-520,890],[-70,868],[172,838],...P,C[0],C[1],[866,292],[820,190],C[2]];
const PT_=[];let d="M"+A[0],LEN=0;for(let i=0;i<A.length-1;i++){const a=A[Math.max(i-1,0)],b=A[i],c=A[i+1],e=A[Math.min(i+2,A.length-1)],k=i<2?.1:.19;const u=[b[0]+(c[0]-a[0])*k,b[1]+(c[1]-a[1])*k],w=[c[0]-(e[0]-b[0])*k,c[1]-(e[1]-b[1])*k];d+=`C${u} ${w} ${c}`;
 for(let j=i?1:0;j<=60;j++){const t=j/60,q=1-t,z=m=>q*q*q*b[m]+3*q*q*t*u[m]+3*q*t*t*w[m]+t*t*t*c[m],x=z(0),y=z(1),o=PT_.at(-1);if(o)LEN+=Math.hypot(x-o[0],y-o[1]);PT_.push([x,y,LEN])}}
// The route is sampled once with plain arithmetic: SVG getPointAtLength froze slower laptops for many seconds.
const pointAt=s=>{let a=0,b=PT_.length-1;s=Math.max(0,Math.min(LEN,s));while(b-a>1){const m=(a+b)>>1;PT_[m][2]<=s?a=m:b=m}const p=PT_[a],q=PT_[b],t=(s-p[2])/((q[2]-p[2])||1);return{x:mix(p[0],q[0],t),y:mix(p[1],q[1],t)}};
const stopAt=i=>PT_[i*60][2],STOP={base:stopAt(2),p:P.map((_,i)=>stopAt(3+i)),c:[stopAt(10),stopAt(11),LEN]};
const COL=["#ffc52e","#ff5a3c","#ffffff","#37d0a5","#ff9ec4"],tent=(x,y,c)=>`<g transform="translate(${x} ${y})"><path d="M-22 0L0 -28L22 0z" fill="${c}"/><path d="M0 -28L-7 0H7z" fill="#0f2140"/></g>`;
$("sv").innerHTML=`<path d="${d}" fill="none" stroke="#0f2140" stroke-opacity=".45" stroke-width="9"/><path id="fx-dots" d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="1 11" stroke-linecap="round"/><path id="fx-done" pathLength="${LEN}" d="${d}" fill="none" stroke="#ffc52e" stroke-width="5"/><g id="fx-lbs"></g><path d="M799 88V44" stroke="#0f2140" stroke-width="3"/><path id="fx-flag" fill="#ff5a3c"/>`
+COL.map(c=>`<g class="man"><path stroke="#0f2140" stroke-width="4.500" stroke-linecap="round"/><path stroke="#0f2140" stroke-width="4.500" stroke-linecap="round"/><g><path d="M-10 -28h8v13h-8z" fill="#0f2140"/><path d="M-5 -13V-25a5 5 0 0 1 10 0V-13z" fill="${c}"/><circle cx="1" cy="-35" r="5" fill="#ffd9b0"/><path d="M-4.500 -36a5.500 5.500 0 0 1 11 0z" fill="${c}"/></g><path stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></g>`).join("");
const men=[...root.querySelectorAll(".man")];

// ---------- data ----------
let shared=null,sharedReady=false,unsub=null,uid=null,M={slots:[],stones:[],done:0,total:0,open:0,behind:0,next:null,over:false},sig="";
const allowed=()=>{try{return !!auth?.currentUser&&!!getCurrentUser()&&!isLecturer()}catch{return false}};
const evMs=e=>Date.parse(e.date+"T"+(e.time||"23:59")+":00+08:00");
const mine=t=>{const u=getCurrentUser();return t.mainPIC===u||(Array.isArray(t.assigned)&&t.assigned.includes(u))};
function parse(t){let n=String(t.name||"Untitled task"),ch=(String(t.chapter||"").match(/\d+/)||n.match(/^\s*ch(?:apter)?\.?\s*(\d+)/i)?.slice(1)||[99])[0];n=n.replace(/^\s*ch(?:apter)?\.?\s*\d+\s*[–—:-]?\s*/i,"");const m=n.match(/^(\d+(?:\.\d+)+)\s*[–—:-]?\s*/),code=m?m[1]:"";if(m&&n.length>m[0].length)n=n.slice(m[0].length);return{name:n,code:code||(+ch<99?"Ch "+ch:""),key:[+ch,...(code||"0").split(".").map(Number)]}}
const byKey=(a,b)=>{for(let i=0;i<5;i++){const x=(a.key[i]??-1)-(b.key[i]??-1);if(x)return x}return a.name.localeCompare(b.name)};
const slotAt=n=>Array.from({length:n},(_,i)=>Math.min(6,Math.round((i+.5)*7/n-.5)));
function build(){const list=(typeof tasks!=="undefined"&&Array.isArray(tasks)?tasks:[]),ids=new Set((shared?.routeIds||[]).map(String)),on=list.filter(t=>t.status!=="Done"||ids.has(String(t.id))).map(t=>({t,...parse(t),ok:t.status==="Done",me:mine(t),p:Math.max(0,Math.min(100,Number(t.progress)||0))})).sort(byKey);
 let show=on,more=null,hid=0;if(on.length>7){const drop=on.filter(x=>x.ok).slice(0,on.length-7);show=on.filter(x=>!drop.includes(x));hid=drop.length;if(show.length>7){more=show.slice(6);show=show.slice(0,6)}}
 const sl=slotAt(show.length+(more?1:0)),slots=show.map((x,i)=>({...x,at:sl[i]}));if(more)slots.push({more:more.length,at:sl[6],ok:false,name:more.length+" more tasks",code:"Open Tasks",key:[99]});
 const seen=new Map();for(const e of window.courseEvents||[]){if(!["submission","assessment"].includes(e.category)||!e.date)continue;const k=e.title.trim().toLowerCase()+e.date,o=seen.get(k);if(!o||(!o.time&&e.time))seen.set(k,e)}
 const ev=[...seen.values()].sort((a,b)=>evMs(a)-evMs(b)).slice(-3),n=Date.now(),where=ev.length===3?[0,1,2]:ev.length===2?[0,2]:[2];
 const stones=ev.map((e,i)=>({title:e.title,ms:evMs(e),date:e.date,c:where[i],passed:evMs(e)<=n})),last=stones.at(-1);
 M={slots,stones,done:on.filter(x=>x.ok).length,total:on.length,open:on.filter(x=>!x.ok).length,behind:list.length-on.length+hid,next:stones.find(s=>!s.passed)||null,over:PREVIEW||(!!last&&n>last.ms+FINALE_DELAY),ready:list.length>0}}
const dlabel=s=>{const [,m,q]=s.date.split("-").map(Number);return q+" "+MON[m-1]};
const sub=x=>x.ok?"Done":x.more?x.code:[x.code,x.me?"your turn":(x.t.mainPIC||x.t.assigned?.[0]||""),x.p?x.p+"%":"not started"].filter(Boolean).join(", ");
const lab=(x,y,an,a,b)=>`<g class="lb"><text class="n" x="${x}" y="${y}" text-anchor="${an}">${esc(a)}</text><text class="s" x="${x}" y="${y+22}" text-anchor="${an}">${esc(b)}</text></g>`;
function draw(){const s=JSON.stringify([M.slots.map(x=>[x.t?.id,x.name,x.at,sub(x)]),M.stones,M.behind,M.over,shared?.gold]);if(s===sig)return;sig=s;
 let h=M.slots.map((x,i)=>{const [px,py]=P[x.at],nm=short(x.name);return `<g class="node${x.me?" me":""}${x.ok?" ok":""}" tabindex="0" role="button" data-i="${i}" aria-label="${esc(x.name+", "+sub(x))}">${x.at===6?lab(px-26,py-6,"end",nm,sub(x)):x.at===3?lab(px+26,py-6,"start",nm,sub(x)):lab(px,py+42,"middle",nm,sub(x))}<circle class="c" cx="${px}" cy="${py}" r="13"/><path class="k" d="M${px-5} ${py}l4 4l7 -8"/></g>`}).join("");
 h+=lab(58,752,"start","The team",M.behind+(M.behind===1?" task":" tasks")+" behind us");
 M.stones.forEach((s,i)=>{const a=(s.c===2?"Summit, ":"Camp "+(i+1)+", ")+dlabel(s),t=cut(s.title,34);if(s.c===0)h+=tent(...C[0],"#ffc52e")+lab(662,506,"start",a,t);if(s.c===1)h+=tent(...C[1],"#ff5a3c")+`<path d="M925 316L1010 236" stroke="#0f2140" stroke-width="2" class="d"/><text x="1018" y="222" class="n d">${esc(a)}</text><text x="1018" y="244" class="s d">${esc(t)}</text>`;if(s.c===2)h+=`<text x="848" y="112" class="n d">${esc(a)}</text><text x="848" y="134" class="s d">${esc(t)}</text>`});
 $("lbs").innerHTML=h;root.querySelectorAll("#fx-lbs .lb").forEach(e=>{const b=e.getBBox();if(!b.width)return;const r=document.createElementNS(NS,"rect");for(const [k,v] of Object.entries({x:b.x-11,y:b.y-5,width:b.width+22,height:b.height+10,rx:9}))r.setAttribute(k,v);e.prepend(r)});
 $("list").innerHTML=M.slots.map((x,i)=>`<li class="${x.me?"me ":""}${x.ok?"ok":""}"><i></i><button type="button" data-i="${i}">${esc(x.name)}<small>${esc(sub(x))}</small></button></li>`).join("")+M.stones.map((s,i)=>`<li class="cp"><i></i><div class="t">${s.c===2?"Summit":"Camp "+(i+1)}, ${dlabel(s)}<small>${esc(s.title)}</small></div></li>`).join("");ui()}
root.addEventListener("click",e=>{const n=e.target.closest("[data-i]");if(n)return pop(M.slots[+n.dataset.i],n);if(!e.target.closest("#fx-pop"))$("pop").hidden=true});
root.addEventListener("keydown",e=>{if(e.key==="Escape")$("pop").hidden=true;const n=e.target.closest?.(".node");if(n&&(e.key==="Enter"||e.key===" ")){e.preventDefault();pop(M.slots[+n.dataset.i],n)}});
function pop(x,n){if(x.more)return showSection("tasks");const o=$("pop"),t=x.t,who=[...new Set([t.mainPIC,...(t.assigned||[])].filter(Boolean))].join(", ")||"Nobody yet",due=/^\d{4}-\d\d-\d\d$/.test(t.deadline||"")?dlabel({date:t.deadline}):"no date";
 o.setAttribute("aria-label",x.name);o.innerHTML=`<h3>${esc(x.name)}</h3><p>${esc(who)}<br>Due ${esc(due)}, ${x.ok?"done":x.p+"%"}</p><div>${x.ok?"":'<button type="button" data-a="done">Mark as done</button>'}<button type="button" class="lt" data-a="open">Open task</button></div>`;o.hidden=false;
 const a=n.getBoundingClientRect(),w=310,h=o.offsetHeight;o.style.left=Math.max(12,Math.min(innerWidth-w-12,a.left+a.width/2-w/2))+"px";o.style.top=Math.max(76,a.top-h-10>76?a.top-h-10:Math.min(innerHeight-h-12,a.bottom+10))+"px";
 o.onclick=e=>{const k=e.target.dataset.a;if(!k)return;o.hidden=true;if(k==="open")window.openTaskDetails?.(t.id);else moveTaskToStatus(t.id,"Done")};o.querySelector("button").focus()}

// ---------- state ----------
let T0=0,M0=0,shot=0,pos=null,lv=4.4,ph=0,last=0,drawn=0,active=false,entered=false;
const seq=()=>{let i=0;while(i<M.slots.length&&M.slots[i].ok)i++;return i};
function goal(){if(M.over)return LEN;const k=seq();if(k<M.slots.length)return k?STOP.p[M.slots[k-1].at]:STOP.base;const r=M.stones.filter(s=>s.passed&&s.c<2).at(-1);return STOP.c[r?r.c:M.stones.some(s=>s.c===0)?0:1]}
const share=()=>M.total?M.done/M.total:1;
const plural=(n,w)=>n+" "+w+(n===1?"":"s");
function head(){let a,b;if(T0){a="We made<br>it.";b=M0?"Gold for everyone":"Everyone reached the summit"}
 else if(!M.ready){a="Good<br>morning.";b="Loading the route"}
 else if(M.next){const s=Math.max(0,(M.next.ms-Date.now())/6e4|0),q=[[s/1440|0,"day"],[(s%1440)/60|0,"hour"],[s%60,"min"]].filter(x=>x[0]).slice(0,2);a=q.length?q.map(([n,w])=>w==="min"?n+" min":plural(n,w)).join("<br>"):"Under<br>a minute";const i=M.stones.indexOf(M.next),nm=M.next.c===2?"the Summit":"Camp "+(i+1);b=M.open?`${plural(M.open,"task")} left, next stop ${nm}`:`All tasks done, next stop ${nm}`}
 else{a=M.open?plural(M.open,"task")+"<br>left":"All<br>done.";b=M.stones.length?"No more deadlines ahead":"Add your deadlines in Calendar"}
 if($("h").dataset.v!==a){$("h").dataset.v=a;$("h").innerHTML=a}if($("sub").textContent!==b)$("sub").textContent=b}
function ui(){const f=T0&&shot;let lead=false;try{lead=isGroupLeader()}catch{}$("gd").hidden=!(f&&!M0&&(lead||PREVIEW));$("sa").hidden=!f;$("ag").hidden=!f;head()}
$("ag").onclick=()=>start();$("sa").onclick=()=>save();
$("gd").onclick=async()=>{if(PREVIEW){M0=performance.now()-(calm?9000:0);return ui()}if(!confirm("Give everyone the Gold medal? The whole team will see it."))return;try{await db.collection("trackerData").doc("focusView").set({gold:true},{merge:true});M0=performance.now()-(calm?9000:0);ui()}catch(e){showToast("Could not save: "+e.message)}};

// ---------- mountain ----------
let U=null,started=false,K=1,GL=null,topReady=null;
const size=()=>{const cv=$("gl"),w=Math.min(2400,Math.max(900,Math.round(2400*K*Math.min(devicePixelRatio||1,1.25))));if(cv.width!==w){cv.width=w;cv.height=Math.round(w*.375);GL?.viewport(0,0,w,cv.height)}};
const loadTop=()=>topReady||(topReady=Promise.allSettled([...root.querySelectorAll("img[data-src]")].map(i=>{i.src=i.dataset.src;return i.decode()})).then(()=>topReady.ok=true));
function assets(){if(started)return;started=true;
 for(const w of [500,600,800])new FontFace("Archivo",`url(https://cdn.jsdelivr.net/npm/@fontsource/archivo@6.0.1/files/archivo-latin-${w}-normal.woff2)`,{weight:String(w)}).load().then(f=>{document.fonts.add(f);sig=""}).catch(()=>{});
 const cv=$("gl");size();const gl=cv.getContext("webgl",{alpha:true,premultipliedAlpha:true});if(!gl)return;GL=gl;gl.viewport(0,0,cv.width,cv.height);
 cv.addEventListener("webglcontextlost",()=>{U=null});const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},p=gl.createProgram();
 gl.attachShader(p,sh(gl.VERTEX_SHADER,"attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}"));
 gl.attachShader(p,sh(gl.FRAGMENT_SHADER,`precision highp float;varying vec2 u;uniform sampler2D L,D,T;uniform float v,t;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.5+n(p*2.1+3.)*.28+n(p*4.3+9.)*.15;}
void main(){float q=texture2D(T,u).r*7.-1.;vec3 c=mix(texture2D(D,u).rgb,texture2D(L,u).rgb,smoothstep(v-.03,v+.03,q));
float land=step(.004,texture2D(T,u).r),m=fb(vec2((u.x*1.667-.333)*5.-t*.022,u.y*13.+t*.006))-.42;m=smoothstep(0.,.32,m)*smoothstep(.98,.72,u.y)*smoothstep(.42,.6,u.y)*(1.-smoothstep(.02,.5,u.x*1.667-.333)*.86)*land;
vec3 fog=mix(vec3(.62,.70,.78),vec3(1.,.90,.78),smoothstep(2.,0.,v));c=mix(c,fog,m*.6);
float s=smoothstep(.52,.75,fb(vec2(u.x*5.3-t*.008,u.y*15.+4.)))*smoothstep(.42,.3,u.y)*(1.-land);c=mix(c,vec3(1.,.97,.93),s*.55);gl_FragColor=vec4(c,1.);}`));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))return;gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const a=gl.getAttribLocation(p,"a");gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const uv=gl.getUniformLocation(p,"v"),ut=gl.getUniformLocation(p,"t");let ready=0;
 ["light.webp","dark.webp","level.webp"].forEach((f,i)=>{const m=new Image;m.onload=()=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);for(const [x,y] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,x,y);gl.uniform1i(gl.getUniformLocation(p,"LDT"[i]),i);if(++ready===3)U=(v,t)=>{gl.uniform1f(uv,v);gl.uniform1f(ut,t);gl.drawArrays(gl.TRIANGLES,0,3)}};m.src=DIR+f+VER})}

// ---------- summit ----------
// name, height, jacket, jacket shade, skin, headscarf, glasses
const WHO=[["Aina",.95,"#37d0a5","#1f9c7b","#efc09a","#fff1dc"],["Hamizan",1.17,"#ff5a3c","#c93a22","#d79b70",0],["Shamiel",1.02,"#ffc52e","#d99a0c","#e0a87e",0,1],["Aisyah",.96,"#ffffff","#c3d2e2","#efc09a","#1b7f8c"],["Aziemah",.97,"#ff9ec4","#db6a98","#e8b48c","#32407a"]];
const HX=[300,505,720,935,1130],BY=806;
function make([n,k,c,c2,sk,td,sp]){const g=document.createElementNS(NS,"g"),hair=n=="Hamizan"?"#1d1a22":"#2a2029";
 g.innerHTML=`<ellipse class="shd" cx="0" cy="2" rx="62" ry="9" fill="#2b4d78" opacity=".28"/><g class="all"><rect x="-56" y="-232" width="112" height="112" rx="26" fill="#0f2140"/><path class="aB" fill="none" stroke="${c2}" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/><circle class="hB" r="14" fill="#0f2140"/>
 <path class="lg" fill="none" stroke="#22365c" stroke-width="36" stroke-linecap="round"/><path class="bt" fill="none" stroke="#0f2140" stroke-width="22" stroke-linecap="round"/>
 <path d="M-34 -226Q0 -238 34 -226Q52 -218 52 -186L55 -114Q54 -100 40 -100H-40Q-54 -100 -55 -114L-52 -186Q-52 -218 -34 -226z" fill="${c}"/><path d="M8 -232Q26 -230 34 -226Q52 -218 52 -186L55 -114Q54 -100 40 -100H16Q30 -160 8 -232z" fill="${c2}" opacity=".75"/><path d="M-53 -186Q0 -174 53 -186M-54 -150Q0 -138 54 -150M-55 -118Q0 -108 55 -118" fill="none" stroke="${c2}" stroke-width="3"/><path d="M0 -230V-102" stroke="${c2}" stroke-width="4"/><path d="M-30 -228Q-36 -190 -33 -150M30 -228Q36 -190 33 -150" fill="none" stroke="#0f2140" stroke-width="8"/>
 <g class="hd">${td?"":`<path d="M-13 -244h26v22q-13 9 -26 0z" fill="${sk}"/><path d="M-26 -228Q0 -214 26 -228L22 -240Q0 -230 -22 -240z" fill="${c2}"/>`}
 ${td?`<path d="M0 -318C-36 -318 -46 -290 -44 -262C-43 -240 -56 -226 -52 -204C-46 -184 -18 -178 4 -170C22 -180 50 -186 53 -206C56 -228 43 -240 44 -262C46 -290 36 -318 0 -318z" fill="${td}"/><path d="M14 -317C38 -310 46 -288 44 -262C43 -240 56 -228 53 -206C50 -186 22 -180 4 -170C24 -200 34 -240 14 -317z" fill="#0f2140" opacity=".16"/><path d="M-32 -232Q-6 -206 34 -214M-40 -218Q-12 -192 18 -190" fill="none" stroke="#0f2140" stroke-opacity=".22" stroke-width="3" stroke-linecap="round"/>`:""}
 <ellipse cx="0" cy="-266" rx="${td?30:34.5}" ry="${td?34:37}" fill="${sk}"/>
 ${td?`<path d="M-31 -272Q0 -304 31 -272Q26 -302 0 -302Q-26 -302 -31 -272z" fill="${td}"/>`:n=="Hamizan"?`<path d="M-35 -262C-42 -300 -26 -320 -4 -316C8 -326 38 -314 36 -262C32 -274 32 -284 26 -290C10 -282 -10 -284 -22 -294C-28 -286 -31 -276 -35 -262z" fill="${hair}"/>`:`<path d="M-35 -260C-42 -300 -24 -316 2 -316C32 -316 40 -296 35 -260C32 -270 31 -280 27 -286C12 -290 0 -294 -8 -302C-12 -290 -26 -286 -30 -276C-32 -270 -33 -266 -35 -260z" fill="${hair}"/>`}
 ${td?"":`<circle cx="-33" cy="-262" r="6" fill="${sk}"/><circle cx="33" cy="-262" r="6" fill="${sk}"/>`}
 <path d="M-19 -279q7 -5 14 -1M5 -280q7 -4 14 1" stroke="#1d1a22" stroke-width="3" fill="none" stroke-linecap="round"/><path class="ey" stroke="#1d1a22" stroke-width="4" fill="none" stroke-linecap="round"/><path class="mo"/><circle cx="-20" cy="-254" r="6" fill="#ff5a3c" opacity=".25"/><circle cx="20" cy="-254" r="6" fill="#ff5a3c" opacity=".25"/>
 ${sp?`<g fill="#ffffff30" stroke="#0f2140" stroke-width="3.5"><rect x="-26" y="-275" width="23" height="19" rx="7"/><rect x="3" y="-275" width="23" height="19" rx="7"/><path d="M-3 -267h6M-26 -268l-7 -2M26 -268l7 -2" fill="none"/></g>`:""}</g>
 <g class="md" opacity="0"><path d="M-22 -224L0 -168L22 -224" fill="none" stroke="#c8302a" stroke-width="9"/><circle cx="0" cy="-152" r="22" fill="#c98a08"/><circle cx="0" cy="-154" r="21" fill="#ffc52e"/><circle cx="0" cy="-154" r="15" fill="none" stroke="#e09f12" stroke-width="2.5"/><path d="M0 -164l3 6.6 7.200 .8-5.400 4.900 1.500 7.100L0 -149.200l-6.300 3.600 1.500-7.100-5.400-4.900 7.200-.8z" fill="#fff3c4"/></g>
 <path class="aF" fill="none" stroke="${c}" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/><path class="aF2" fill="none" stroke="${c2}" stroke-width="3"/><circle class="hF" r="14" fill="#0f2140"/></g>`;
 const q=x=>g.querySelector(x);return {n,k,g,q,x:0,y:BY,R:[62,-112],L:[-62,-112],r:[62,-112],l:[-62,-112],hop:0,lean:0,tl:0,joy:0}}
const G=WHO.map(make),gp=$("gp");G.forEach(p=>gp.append(p.g));
const el=(sx,sy,hx,hy,s)=>{const dx=hx-sx,dy=hy-sy,L=Math.min(118,Math.hypot(dx,dy)||1),b=Math.sqrt(Math.max(0,59*59-L*L/4)),m=Math.hypot(dx,dy)||1,ux=dx/m,uy=dy/m;return [sx+ux*L/2-uy*b*s,sy+uy*L/2+ux*b*s,sx+ux*L,sy+uy*L]};
function pose(p,t,i,dt){const e=calm?1:1-Math.exp(-dt*9);for(const a of ["r","l"]){const T=a=="r"?p.R:p.L;p[a]=p[a].map((v,j)=>v+(T[j]-v)*e)}p.lean+=(p.tl-p.lean)*e;
 const br=calm?0:Math.sin(t*2.2+i)*1.4,lift=p.hop;p.g.setAttribute("transform",`translate(${p.x} ${p.y}) scale(${p.k*.98})`);p.q(".all").setAttribute("transform",`translate(0 ${-lift}) rotate(${p.lean})`);p.q(".shd").setAttribute("transform",`scale(${1-Math.min(.4,lift/120)})`);
 const w=p.wk||0,a=Math.sin(w)*15,u=Math.max(0,Math.cos(w))*(p.wk?9:0),v=Math.max(0,-Math.cos(w))*(p.wk?9:0);
 p.q(".lg").setAttribute("d",`M-20 -112L${-23+a} ${-28-u}M20 -112L${23-a} ${-28-v}`);p.q(".bt").setAttribute("d",`M${-23+a} ${-11-u}h${-8}M${23-a} ${-11-v}h8`);
 const A=el(44,-206,p.r[0],p.r[1],p.r[1]<-206?1:-1),B=el(-44,-206,p.l[0],p.l[1],p.l[1]<-206?-1:1),d=(q,s)=>`M${s*44} -206L${q[0]} ${q[1]}L${q[2]} ${q[3]}`;
 p.q(".aF").setAttribute("d",d(A,1));p.q(".aF2").setAttribute("d",`M${A[0]-9} ${A[1]}h18`);p.q(".hF").setAttribute("cx",A[2]);p.q(".hF").setAttribute("cy",A[3]);p.q(".aB").setAttribute("d",d(B,-1));p.q(".hB").setAttribute("cx",B[2]);p.q(".hB").setAttribute("cy",B[3]);
 p.q(".hd").setAttribute("transform",`translate(0 ${br}) rotate(${-p.lean*.4} 0 -240)`);
 const bl=!calm&&((t+i*1.7)%4.1)<.12;p.q(".ey").setAttribute("d",p.joy?"M-19 -262q6 -8 12 0M7 -262q6 -8 12 0":bl?"M-18 -264h10M8 -264h10":"M-13 -266v4M13 -266v4");
 const m=p.q(".mo");if(p.joy){m.setAttribute("d","M-12 -250Q0 -247 12 -250Q9 -235 0 -235Q-9 -235 -12 -250z");m.setAttribute("fill","#7a1d1a");m.removeAttribute("stroke")}else{m.setAttribute("d","M-8 -248q8 7 16 0");m.setAttribute("fill","none");m.setAttribute("stroke","#1d1a22");m.setAttribute("stroke-width","3.5");m.setAttribute("stroke-linecap","round")}}
window.fxClimbers={WHO,make,pose}; // shared with login.js
// flag
const fo=document.createElement("canvas");fo.width=470;fo.height=190;
function flagArt(){const c=fo.getContext("2d");c.fillStyle="#ff5a3c";c.fillRect(0,0,470,190);c.fillStyle="#fff";c.font="800 62px Archivo";c.textBaseline="alphabetic";c.letterSpacing="-2px";c.fillText("We made it",26,88);c.fillText("guys",26,148);c.fillStyle="#fff";c.font="600 21px Archivo";c.letterSpacing="0px";c.fillText("Design Project",290,146)}
function flag(c,x,y,open,t){if(open<=0)return;for(let i=0;i<470;i+=2){const u=i/470,am=calm?3:u*17,ph=u*7.5-t*5.2,X=x+i*open*(.985),Y=y+Math.sin(ph)*am+u*u*(1-open)*150;c.drawImage(fo,i,0,2,190,X,Y,3,190);const s=Math.cos(ph)*u;c.fillStyle=s>0?`rgba(255,240,220,${s*.2})`:`rgba(70,10,20,${-s*.3})`;c.fillRect(X,Y,2*open*.985,190)}}
const PX=770,PT=176,ez=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},out=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),3);
let c1=0,c2=0;const top_=$("top"),veil=$("veil");
const down=p=>{p.R=[60,-114];p.L=[-60,-114]},loc=(p,X,Y)=>[(X-p.x)/(p.k*.98),(Y-p.y+0)/(p.k*.98)];
const conf=(id,x,y,n)=>{$(id).innerHTML=Array.from({length:n},(_,i)=>`<rect width="9" height="14" fill="${COL[i%5]}"/>`).join("");$(id).dataset.x=x;$(id).dataset.y=y};
const blow=(id,s)=>{const e=$(id);[...e.children].forEach((r,i)=>{const a=-Math.PI*(.08+.84*((i*.618)%1)),sp=330+((i*97)%330);r.setAttribute("transform",`translate(${+e.dataset.x+Math.cos(a)*sp*s} ${+e.dataset.y+Math.sin(a)*sp*s+210*s*s}) rotate(${s*220+i*40})`)});if(s>4)e.innerHTML=""};
function start(){flagArt();T0=performance.now();M0=0;shot=0;c1=c2=0;if(calm)T0-=20000;$("nm").innerHTML="";$("ml").innerHTML="";$("cf2").innerHTML="";G.forEach((p,i)=>{p.q(".md").setAttribute("opacity",0);p.x=HX[i];p.y=BY;p.joy=0;p.hop=0;p.lean=p.tl=0;p.wk=0;down(p);p.r=[...p.R];p.l=[...p.L]});fit();ui()}
function stop(){T0=0;M0=0;top_.style.opacity=0;top_.style.visibility="hidden";veil.style.opacity=0;$("w").style.transform="";$("w").style.visibility="";fit();ui()}
function fin(now,dt){if(!T0)return;const t=now/1000,s=(now-T0)/1000;
 // 0-2.2 zoom in
 const z=1+Math.pow(Math.min(1,s/1.9),3)*7;{const q=$("w");q.style.transformOrigin="799px 96px";q.style.transform=s<2.1?`scale(${z})`:"";q.style.visibility=s<2.1?"":"hidden"}
 veil.style.opacity=s<1.9?ez((s-1.1)/.8):1-ez((s-1.95)/.9);const on=s>=1.9;top_.style.visibility=on?"visible":"hidden";top_.style.opacity=on?1:0;top_.style.transform=`scale(${1.1-.1*out((s-1.9)/2.6)})`;if(!on)return;
 const [Ai,Ha,Sh,As,Az]=G,mm=M0?(now-M0)/1000:-1;
 // 2-6.6 Hamizan pulls Shamiel up
 const EX=1205;if(s<7.2){
  const heave=[0,.3,.34,.68,.72,1],h=Math.max(0,s-3.4)/2.2,u=h<=0?0:h<.3?ez(h/.3)*.34:h<.42?.34:h<.68?.34+ez((h-.42)/.26)*.34:h<.78?.68:.68+ez((h-.78)/.22)*.32;
  const up=ez((s-5.6)/.01);Ai.x=HX[0]+90;Ha.x=1050;As.x=640;Az.x=840;
  Sh.y=BY+(1-u)*235;Sh.x=EX+10-u*10;
  Ha.tl=s<5.6?-6-4*Math.sin(h*9):0;const hand=[EX-52,Math.min(BY-150,Sh.y-215)];
  if(s<5.7){Ha.R=loc(Ha,...hand);Ha.L=[-40,-120];Sh.L=loc(Sh,...hand);Sh.R=[58,-250+u*110];for(const p of [Ai,As,Az]){p.R=[48,-300+Math.sin(t*9+p.x)*18];p.L=[-48,-300+Math.cos(t*9+p.x)*18];p.joy=0}}
  else{G.forEach(p=>{p.joy=1;p.R=[52,-318];p.L=[-52,-318];p.hop=calm?0:Math.abs(Math.sin((s-5.7)*6.2+p.x))*20*(1-ez((s-6.8)/.4))})}
  (s<5.6?$("late"):gp).append(Sh.g);if(s>=5.6){[Ai,Ha,Sh,As,Az].forEach(p=>gp.append(p.g))}
 }else{if(Sh.g.parentNode!==gp)G.forEach(p=>gp.append(p.g)); // later joins if the climb was skipped
  // 7.2-8.8 walk into place
  const w=ez((s-7.2)/1.5),fr=[HX[0]+90,1050,EX,640,840];G.forEach((p,i)=>{p.y=BY;p.x=mix(fr[i],HX[i],w);const go=w>0&&w<1&&Math.abs(fr[i]-HX[i])>5;p.wk=go&&!calm?s*11+i:0;p.hop=0;if(s<8.8){down(p);p.joy=0;p.tl=go?Math.sign(HX[i]-fr[i])*3:0}});
  if(s>=8.8){const pl=out((s-9)/.9),sl=ez((s-10)/.35),y0=mix(-70,0,sl);G.forEach((p,i)=>{p.tl=0});
   const gy=[0,BY-176,BY-222,BY-200,0];Sh.R=loc(Sh,PX,gy[2]+y0*.6);Sh.L=[-60,-114];Ha.R=[58,-114];As.L=loc(As,PX+4,gy[3]+y0*.6);Ha.R=[70,-150];
   if(s>10.35){const j=s<14||mm>4?1:1;G.forEach(p=>p.joy=j);Ai.R=[52,-316];Ai.L=[-54,-312];Ha.L=[-56,-318];Ha.R=[56,-312];As.R=[54,-316];Az.R=[54,-314];Az.L=[-52,-318];Sh.L=[-54,-318];
    const hp=s<12.6?1-ez((s-11.8)/.8):0;G.forEach((p,i)=>{if(!calm&&i!=2&&i!=3)p.hop=Math.abs(Math.sin((s-10.35)*5.4+i))*26*hp})}
  }}
 // flag
 const c=$("fc").getContext("2d");c.clearRect(0,0,1440,900);if(s>8.8){const a=out((s-8.9)/.5),sl=ez((s-10)/.35),dy=mix(-70,0,sl)+(1-a)*-760;c.strokeStyle="#0f2140";c.lineWidth=9;c.lineCap="round";c.beginPath();c.moveTo(PX,PT-26+dy);c.lineTo(PX,BY+2+dy);c.stroke();c.fillStyle="#ffc52e";c.beginPath();c.arc(PX,PT-32+dy,11,0,7);c.fill();flag(c,PX+4,PT-14+dy,out((s-10.5)/1.1),t);
  // hands in front of the pole
  if(s>9.2)for(const [p,q] of [[Sh,".hF"],[As,".hB"]]){const e=p.q(q),X=p.x+e.getAttribute("cx")*p.k*.98,Y=p.y+e.getAttribute("cy")*p.k*.98;if(Math.abs(X-PX)<16){c.fillStyle="#0f2140";c.beginPath();c.arc(X,Y,14*p.k*.98,0,7);c.fill()}}}
 if(s>10.35&&s<12&&!c1&&!calm&&(c1=1))conf("cf2",PX,PT+20,90);if($("cf2").children.length&&mm<0)blow("cf2",s-10.35);
 // group photo
 const fs=(s-12.9);$("fl").style.opacity=fs>0&&fs<.7&&!calm?Math.pow(1-fs/.7,2):0;if(fs>0&&!shot){shot=1;$("nm").innerHTML=G.map((p,i)=>`<text x="${HX[i]}" y="862" text-anchor="middle" font-size="25" font-weight="800" fill="#0f2140">${p.n}</text>`).join("");ui()}
 // the sun becomes the medal
 let sx=300,sy=430,sr=58,gd=0;if(mm>=0){const a=ez(mm/1.5);sx=mix(300,505,a);sy=mix(430,330,a)-Math.sin(a*Math.PI)*60;sr=mix(58,112,a);gd=ez((mm-.7)/.9);if(mm>2.3)sr*=1-ez((mm-2.3)/.35)}
 $("sun").innerHTML=mm>2.7?"":`<circle cx="${sx}" cy="${sy}" r="${sr*1.75}" fill="#fff3d0" opacity=".28"/><circle cx="${sx}" cy="${sy}" r="${sr*1.35}" fill="#fff3d0" opacity=".45"/><circle cx="${sx}" cy="${sy}" r="${sr}" fill="${gd>.02?"#ffc52e":"#fff6dc"}"/>`+(gd>0?`<g transform="translate(${sx} ${sy}) scale(${sr/112*Math.max(.05,Math.abs(Math.cos((1-gd)*7)))} ${sr/112})"><circle r="112" fill="#d9960c"/><circle r="104" fill="#ffc52e"/><circle r="84" fill="none" stroke="#e09f12" stroke-width="6"/><text y="21" text-anchor="middle" font-size="60" font-weight="800" fill="#7a4a00" letter-spacing="-2">Gold</text></g>`:"");
 if(mm>2.3){const L=[];G.forEach((p,i)=>{const a=(mm-2.35-i*.13)/1,X=p.x,Y=p.y-154*p.k*.98;if(a<1&&a>0){const e=ez(a);L.push(`<g transform="translate(${mix(505,X,e)} ${mix(330,Y,e)-Math.sin(e*Math.PI)*130}) scale(${mix(1.6,p.k,e)}) rotate(${(1-e)*400})"><circle r="21" fill="#ffc52e" stroke="#c98a08" stroke-width="3"/><circle r="14" fill="none" stroke="#e09f12" stroke-width="2.5"/></g>`)}if(a>=1||calm)p.q(".md").setAttribute("opacity",1)});$("ml").innerHTML=L.join("");
  if(mm>4&&mm<6&&!c2&&!calm&&(c2=1))conf("cf2",720,420,120);if($("cf2").children.length)blow("cf2",mm-4);if(mm>4&&!calm){const hp=1-ez((mm-6)/.8);G.forEach((p,i)=>{if(i!=2&&i!=3)p.hop=Math.abs(Math.sin((mm-4)*5.4+i))*26*hp})}}
 G.forEach((p,i)=>pose(p,t,i,dt))}
async function save(){const c=document.createElement("canvas");c.width=1440;c.height=900;const x=c.getContext("2d"),im=u=>new Promise((r,j)=>{const m=new Image;m.onload=()=>r(m);m.onerror=j;m.src=u}),sv=i=>im("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString($(i)).replace("<svg",'<svg width="1440" height="900"')));
 $("cf2").innerHTML="";const nm=$("nm").innerHTML;$("nm").innerHTML="";x.drawImage(await im(DIR+"summit.webp"+VER),-480,0,2400,900);const ms=M0;if(!ms)x.drawImage(await sv("s1"),0,0);x.drawImage(await im(DIR+"ledge.webp"+VER),-480,0,2400,900);x.drawImage(await sv("s2"),0,0);x.drawImage($("fc"),0,0);$("nm").innerHTML=nm;x.fillStyle="#0f2140";x.textAlign="center";x.font="800 25px Archivo";G.forEach((p,i)=>x.fillText(p.n,HX[i],862));x.textAlign="left";x.font="800 60px Archivo";x.letterSpacing="-2.5px";x.fillText("We made it.",48,100);x.letterSpacing="0px";x.font="500 22px Archivo";x.fillText("Design Project, "+(M.stones.at(-1)?dlabel(M.stones.at(-1))+" "+M.stones.at(-1).date.slice(0,4):""),50,138);
 const a=document.createElement("a");a.download="we-made-it.png";a.href=c.toDataURL("image/png");a.click();return a.href.length}

function frame(now){if(!active)return;requestAnimationFrame(frame);if(document.hidden)return;if(now-last<(T0?14:30))return;
 const dt=Math.min(.06,(now-last)/1000);last=now;const t=now/1000;
 if(pos===null){if(!M.ready)return head();pos=calm?goal():Math.max(STOP.base,goal()-150)}
 const g=goal(),dist=g-pos,v=Math.sign(dist)*Math.min(Math.abs(dist)*1.6+8,150)*dt,mv=Math.abs(dist)>.6;pos=calm||!mv||Math.abs(v)>Math.abs(dist)?g:pos+v;if(mv)ph+=Math.abs(v)*.2;
 const tl=2-share()*2.9;lv=calm?tl:lv+(tl-lv)*Math.min(1,dt*1.1);
 if(!T0||now-T0<2200){men.forEach((m,i)=>{const s=Math.max(0,pos-i*(pos>STOP.c[1]?17:25)),q=pointAt(s),z=pointAt(s+3),y=pointAt(s-3),f=z.x<y.x?-1:1,a=mv&&!calm?Math.sin(ph+i*1.3):.35,w=mv&&!calm?Math.abs(Math.cos(ph+i*1.3))*1.6:calm?0:Math.sin(t*2+i)*.5,k=q.y<500?.72:.95;
  m.setAttribute("transform",`translate(${q.x} ${q.y-2}) scale(${f*k} ${k})`);m.children[0].setAttribute("d",`M0 -13L${-a*8} 0`);m.children[1].setAttribute("d",`M0 -13L${a*8} 0`);m.children[2].setAttribute("transform",`translate(0 ${-w})`);const x=12+(mv?a*3:0);m.children[3].setAttribute("d",`M3 ${-24-w}L${x} -19M${x} -29L${x-(mv?a*2:0)} 0`)});
 $("done").setAttribute("stroke-dasharray",`${pos} ${LEN*2}`);const w=calm?0:t*5;let fl="M800 44";for(let x=0;x<=34;x+=2)fl+=`L${800+x} ${44+x*.28+Math.sin(x*.24-w)*x*.09}`;for(let x=34;x>=0;x-=2)fl+=`L${800+x} ${66-x*.3+Math.sin(x*.24-w)*x*.09}`;$("flag").setAttribute("d",fl+"z");U?.(lv,calm?0:t)}
 if(M.over)loadTop();if(M.over&&!mv&&!T0&&topReady.ok){start();let seen=false;try{seen=sessionStorage.fxSeen==="1";sessionStorage.fxSeen="1"}catch{}if(seen&&!PREVIEW)T0-=13500}
 if(shared?.gold&&T0&&shot&&!M0&&!PREVIEW&&now-T0>14500){M0=now-(calm?9000:0);ui()}
 if(!M.over&&T0)stop();fin(now,dt)}
function fit(){const w=innerWidth,h=innerHeight,s=$("st"),tx=$("tx");if(w<=760){const k=T0?w/1440:w/900,_=K=k,H=Math.round(900*k*(T0?1:.98))+(T0?70:0);$("bd").style.setProperty("--hh",H+"px");s.style.left="0";s.style.marginLeft="0";s.style.transform=`translate(${T0?0:-360*k}px,${T0?70:0}px) scale(${k})`;tx.style.transform="";if(tx.parentNode!==root)root.insertBefore(tx,$("list"))}
 else{const k=K=Math.max(Math.min(w/1440,h/900),w/2400);s.style.left="50%";s.style.marginLeft="-720px";s.style.transform=`scale(${k})`;if(tx.parentNode!==s)s.append(tx)}if(started)size()}
addEventListener("resize",()=>{if(active)fit()});

// ---------- switching ----------
function paint(on){document.body.classList.toggle("fx-on",on);sw.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.m==="focus")===on)));if(on===active)return;active=on;if(on){fit();assets();sig="";refresh();last=0;requestAnimationFrame(frame)}else $("pop").hidden=true}
new MutationObserver(()=>paint(!root.classList.contains("hidden")&&allowed())).observe(root,{attributes:true,attributeFilter:["class"]});
const setMode=m=>{try{sessionStorage.fxMode=m}catch{}};
sw.onclick=e=>{const m=e.target.dataset.m;if(!m)return;setMode(m);showSection(m==="focus"?"focus":"myday")};
const nav=document.querySelector("#sidebar nav");if(nav){const b=document.createElement("button");b.type="button";b.id="navFocus";b.textContent="🏔️ Focus";b.hidden=true;b.onclick=()=>{setMode("focus");showSection("focus")};nav.prepend(b)}
function listen(){const u=allowed()?auth.currentUser.uid:null;if(u===uid)return;unsub?.();unsub=null;uid=u;shared=null;sharedReady=false;if(u)unsub=db.collection("trackerData").doc("focusView").onSnapshot(s=>{shared=s.exists?s.data():null;sharedReady=!s.metadata.fromCache;refresh()},()=>{})}
let writing=false;
async function seed(){ // the leader's first visit records which tasks are on the climb, so finished ones keep their tick
 if(writing||PREVIEW||!sharedReady||shared?.routeIds||!M.ready||!M.open)return;try{if(!isGroupLeader())return}catch{return}writing=true;const ids=tasks.filter(t=>t.status!=="Done").map(t=>t.id);
 try{const ref=db.collection("trackerData").doc("focusView");await db.runTransaction(async x=>{const s=await x.get(ref);if(!s.data()?.routeIds)x.set(ref,{routeIds:ids},{merge:true})})}catch(e){console.warn("Focus route not saved",e)}setTimeout(()=>writing=false,6e4)}
function refresh(){const ok=allowed();sw.hidden=!ok;const n=document.getElementById("navFocus");if(n)n.hidden=!ok;if(!ok){entered=false;if(!root.classList.contains("hidden")){root.classList.add("hidden");if(typeof showSection==="function"&&auth?.currentUser)showSection("dashboard")}listen();return}listen();build();seed();if(active){draw();head()}}
function enter(){if(entered||SKIP||!allowed())return;entered=true;let m="";try{m=sessionStorage.fxMode}catch{}if(m==="full"&&!PREVIEW)return;showSection("focus")}
const orig=window.enterApp;if(typeof orig==="function")window.enterApp=function(){const r=orig.apply(this,arguments);refresh();enter();return r};
setInterval(refresh,1000);refresh();paint(false);if(allowed())enter();
})();
