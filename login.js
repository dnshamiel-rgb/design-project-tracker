/* Sign-in scene. Looks only: passwords and sign-in still run through selectUser, submitPin and Firebase in app.js. */
(() => {
"use strict";
const screen=document.getElementById("loginScreen"),modal=document.getElementById("pinModal"),K=window.fxClimbers;if(!screen||!modal||!K)return;
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,$=i=>document.getElementById(i),store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
for(const w of [500,600,800])new FontFace("Archivo",`url(https://cdn.jsdelivr.net/npm/@fontsource/archivo@6.0.1/files/archivo-latin-${w}-normal.woff2)`,{weight:String(w)}).load().then(f=>document.fonts.add(f)).catch(()=>{});
const css=document.createElement("style");css.textContent=`
#loginScreen{background:#96cbde;padding:0;overflow:hidden}#loginScreen .login-box{display:none}
#lg,#lg-bg,#lg-snow{position:absolute;inset:0}#lg{font-family:Archivo,Inter,system-ui,sans-serif;color:#0f2140}
#lg-bg{background:url(focus/dark.webp?v=2) 50% 14vh/auto max(100vh,42vw) no-repeat}
#lg-snow{background:url(focus/ledge.webp?v=2) 50% 0/auto 100% no-repeat;top:-12vh;bottom:-1px;filter:brightness(.93) saturate(.55) hue-rotate(175deg)}
#lg-t{position:absolute;left:16px;right:16px;top:6vh;text-align:center}#lg-t p{margin:0;font-size:18px;font-weight:600}#lg-t h1{margin:8px 0 0;font:800 clamp(34px,min(5.200vw,8.600vh),76px)/1 Archivo,Inter,sans-serif;letter-spacing:-.045em;color:#0f2140}
#lg-m{position:absolute;left:0;right:0;bottom:13.500vh;display:flex;justify-content:center;transition:opacity .25s}
#lg-m button{width:min(23vh,18.500vw);padding:0 0 4px;border:0;background:none;color:#0f2140;font:600 clamp(16px,2.300vh,20px)/1.2 Archivo,Inter,sans-serif;cursor:pointer;border-radius:18px}#lg svg{display:block;width:100%;overflow:visible;transition:transform .2s}
#lg-m span{display:inline-block;margin-top:4px;padding:4px 13px 5px;border-radius:99px;background:#0f2140;color:#fff}#lg-m button:hover span,#lg-m button:focus-visible span{background:#ffc52e;color:#0f2140}
#lg-m button:hover svg,#lg-m button:focus-visible svg{transform:translateY(-10px)}#lg button:focus-visible{outline:3px solid #0f2140;outline-offset:3px}
#lg-l{position:absolute;left:50%;bottom:3.500vh;transform:translateX(-50%);height:42px;padding:0 20px;border:0;border-radius:99px;background:#0f2140;color:#fff;font:600 16px Archivo,Inter,sans-serif;cursor:pointer}
#lg-h{position:absolute;left:14vw;bottom:9vh;width:min(37vh,30vw);visibility:hidden}#lg.one #lg-h{visibility:visible;animation:lgin .45s cubic-bezier(.2,.8,.3,1)}#lg.wait #lg-h{left:50%;margin-left:calc(min(37vh,30vw)/-2);bottom:13vh}
#lg.one #lg-m,#lg.lec #lg-m{opacity:0;visibility:hidden}#lg.one:not(.wait) #lg-t,#lg.lec #lg-t,#lg.one #lg-l,#lg.lec #lg-l{visibility:hidden}
#lg-h.no .hd{animation:lgno .5s}
@keyframes lgin{from{transform:translateX(12vw) scale(.7)}}@keyframes lgno{20%,60%{translate:-9px 0}40%,80%{translate:9px 0}}
#pinModal{background:none;backdrop-filter:none;justify-content:flex-start;padding:16px 16px 16px 50vw;font-family:Archivo,Inter,system-ui,sans-serif}#pinModal.lec{justify-content:center;padding:16px}
#pinModal .pin-box{width:min(470px,100%);max-height:100%;overflow:auto;padding:34px 34px 28px;border-radius:24px;background:#0f2140;color:#fff;text-align:left;box-shadow:none}
#pinModal .pin-avatar,#pinModal .pin-close-btn{display:none}#pinModal h3{margin:0;font:800 clamp(36px,4vw,56px)/1 Archivo,Inter,sans-serif;letter-spacing:-.04em;color:#fff}#pinModal .pin-subtitle{margin:12px 0 22px;font-size:18px;color:#fff}
#pinModal .pin-input{height:58px;padding:0 82px 0 20px;border:0;border-radius:15px;background:#fff;color:#0f2140;font:500 18px Archivo,Inter,sans-serif}#pinModal .pin-input:focus{box-shadow:0 0 0 4px #ffc52e}#pinModal .pin-visibility-btn{right:12px;font:600 16px Archivo,Inter,sans-serif;color:#0f2140}
#pinModal .pin-buttons{flex-direction:row-reverse;margin-top:12px}#pinModal .pin-buttons button{height:56px;padding:0 20px;border:0;border-radius:15px;font:600 18px Archivo,Inter,sans-serif;box-shadow:none}#pinModal .save-btn{flex:1;background:#ffc52e;color:#0f2140}#pinModal .cancel-btn{flex:0 0 auto;background:#ffffff1f;color:#fff}#pinModal .pin-buttons button:focus-visible,#pinModal .pin-visibility-btn:focus-visible{outline:3px solid #fff;outline-offset:2px}
#pinModal .pin-error{background:#ffd9d2;color:#8f1c0c;font-size:16px}#pinModal .pin-help{font-size:16px;color:#d6e4f2}
@media(max-width:760px){
 #lg-bg{background-position:50% 10vh;background-size:auto 92vh}#lg-snow{top:-26vh}
 #lg-m{flex-wrap:wrap;bottom:11vh;padding:0 12px;row-gap:10px}#lg-m button{width:min(30vw,15vh);font-size:17px}
 #lg-h{left:50%;margin-left:-12vh;width:24vh;bottom:auto;top:3vh}#lg.wait #lg-h{top:auto;bottom:24vh;width:30vh;margin-left:-15vh}
 #pinModal,#pinModal.lec{padding:0;align-items:flex-end}#pinModal .pin-box{width:100%;min-height:52vh;border-radius:24px 24px 0 0;padding:28px 22px}
}@media(max-width:760px) and (max-height:520px){#lg-h{display:none}}`;document.head.append(css);

const lg=document.createElement("div");lg.id="lg";lg.innerHTML='<div id="lg-bg"></div><div id="lg-snow"></div><div id="lg-t"><p>Design Project</p><h1>Who\'s climbing today?</h1></div><div id="lg-m"></div><div id="lg-h" aria-hidden="true"></div><button type="button" id="lg-l">Lecturer sign in</button>';screen.prepend(lg);
const svg=p=>{const s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","-104 -392 208 402");s.setAttribute("aria-hidden","true");p.x=0;p.y=0;s.append(p.g);return s};
const team=K.WHO.map(w=>{const p=K.make(w),b=document.createElement("button");b.type="button";b.append(svg(p),Object.assign(document.createElement("span"),{textContent:w[0]}));b.setAttribute("aria-label","Sign in as "+w[0]);b.onclick=()=>selectUser(w[0]);b.onpointerenter=()=>p.hi=1;b.onpointerleave=()=>p.hi=0;b.onfocus=()=>p.hi=1;b.onblur=()=>p.hi=0;$("lg-m").append(b);return p});
$("lg-l").onclick=()=>loginAsLecturer();
let hero=null,peek=0;
function show(name,cls){const w=K.WHO.find(x=>x[0]===name),h=$("lg-h");hero=null;h.replaceChildren();lg.className=cls||"";if(w&&cls!=="lec"){hero=K.make(w);h.append(svg(hero));hero.arm=[hero.q(".aB"),hero.q(".hB")];hero.home=hero.arm[0].nextElementSibling.nextElementSibling;lg.classList.add("one")}}
let last=0;function frame(now){requestAnimationFrame(frame);if(document.hidden||now-last<32||screen.classList.contains("hidden"))return;const dt=Math.min(.1,(now-last)/1000),t=now/1000;last=now;
 if(!hero)team.forEach((p,i)=>{p.joy=p.hi?1:0;p.R=p.hi?[58,-308+(calm?0:Math.sin(t*9)*10)]:[60,-114];p.L=[-60,-114];K.pose(p,t,i,dt)});
 else{const open=$("pinInput").type==="text";hero.joy=1;if(open!==hero.cover){hero.cover=open;const g=hero.q(".all");hero.arm.forEach(e=>open?g.append(e):g.insertBefore(e,hero.home))}hero.R=open?[15,-266]:[60+(calm?0:Math.sin(t*7)*12),-306];hero.L=open?[-15,-266]:[-60,-114];K.pose(hero,t,1,dt)}}
requestAnimationFrame(frame);

// app.js hooks
const wrap=(n,f)=>{const o=window[n];if(typeof o==="function")window[n]=function(){const r=o.apply(this,arguments);f.apply(this,arguments);return r}};
let lec=false,ready=false;const label=()=>{const b=$("pinSubmitBtn");if(b&&!b.disabled)b.textContent=lec?"Sign in":"Start climbing"};
modal.querySelector(".cancel-btn").textContent="Back";modal.querySelector(".pin-help").textContent="Forgot it? Ask the group leader.";$("pinInput").placeholder="Password";
wrap("openPinModal",m=>{lec=!K.WHO.some(w=>w[0]===m.name);modal.classList.toggle("lec",lec);show(m.name,lec?"lec":"");$("pinModalName").textContent=lec?"Lecturer sign in":`Hi, ${m.name}.`;modal.querySelector(".pin-subtitle").textContent=lec?"Enter your password to continue.":"Enter your password to join the team.";label()});
wrap("closePinModal",()=>{let ok=false;try{ok=!!auth?.currentUser}catch{}if(!ok)show("")});
wrap("setPinLoading",on=>{label();if(!on)setTimeout(()=>{if(modal.classList.contains("hidden")||$("pinError").classList.contains("hidden"))return;const h=$("lg-h");h.classList.remove("no");void h.offsetWidth;h.classList.add("no")},0)});
wrap("enterApp",()=>{const u=getCurrentUser();if(u&&!isLecturer())store.set("lastClimber",u)});
wrap("renderLoginScreen",()=>{const first=!ready;ready=true;if(!modal.classList.contains("hidden"))return;show("");$("lg-t").querySelector("h1").textContent="Who's climbing today?";
 const u=store.get("lastClimber");if(first&&!waited&&u&&K.WHO.some(w=>w[0]===u)&&innerWidth>760)selectUser(u)});
const known=store.get("designProjectCurrentUser"),waited=!!known;
if(known){$("lg-t").querySelector("h1").textContent=K.WHO.some(w=>w[0]===known)?`Welcome back, ${known}.`:"Welcome back.";show(known,K.WHO.some(w=>w[0]===known)?"wait":"lec");if(!hero)$("lg-t").style.visibility="visible";setTimeout(()=>{$("lg-t").style.visibility="";if(!ready&&!screen.classList.contains("hidden")){$("lg-t").querySelector("h1").textContent="Who's climbing today?";show("")}},9000)}
})();
