/* Presentation Kit: setup page in the tracker, plus the switch to the offline page in kit/.
   Data: trackerData/presentationKit {slidesUrl, date, files:{slides,pfd,drawings:{url,name,at,by}}}. Hidden from the lecturer. */
(() => {
"use strict";
const S=window.kitStore,DOC="presentationKit",DATE="2027-01-27",LEAD=7,NAMES={slides:["Slides PDF","Opens when Canva can't"],pfd:["PFD & P&ID PDF","Both diagrams in one file"],drawings:["Drawings PDF","Equipment drawings and the rest, in one file"]};
const sw=document.getElementById("fx-sw"),anchor=document.getElementById("gantt")||document.querySelector(".section");if(!S||!anchor)return;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const allowed=()=>{try{return !!auth?.currentUser&&!!getCurrentUser()&&!isLecturer()}catch{return false}},leader=()=>{try{return isGroupLeader()}catch{return false}},toast=(m,t)=>{try{showToast(m,t)}catch{}};
let cfg=null,ready=false,uid=null,unsub=null,entered=false,busy="";
const css=document.createElement("style");css.textContent=`
#kitSetup{max-width:820px}#kitSetup h2{margin:0 0 6px;font-size:28px}#kitSetup>p{margin:0 0 24px;color:#475569;line-height:1.5}
#kitSetup .kr{display:flex;align-items:center;gap:16px;padding:18px 0;border-top:1px solid #dbe3ee}#kitSetup .kr>div{flex:1;min-width:0}#kitSetup .kr b{display:block;font-size:18px}#kitSetup .kr span{color:#475569;overflow-wrap:anywhere}
#kitSetup label{display:block;font-weight:600;margin-bottom:8px}#kitSetup .ki{display:flex;gap:10px;margin-bottom:8px}#kitSetup input{flex:1;min-width:0;height:44px;padding:0 14px;border:1px solid #94a3b8;border-radius:10px;font:inherit;background:#fff;color:#10204f}#kitSetup input[type=date]{flex:0 0 180px}
#kitSetup button{height:44px;padding:0 18px;border:0;border-radius:10px;background:#e6ecf6;color:#10204f;font:600 15px Inter,sans-serif;cursor:pointer;white-space:nowrap}#kitSetup button.p{background:#10204f;color:#fff}#kitSetup button:disabled{opacity:.55;cursor:default}#kitSetup button:focus-visible,#kitSetup input:focus-visible{outline:3px solid #2563eb;outline-offset:2px}
#kitSetup .kh{margin:0 0 22px;color:#475569;font-size:15px;line-height:1.5}#kitSetup .kh.bad{color:#b3261e}#kitSetup .kg{display:flex;gap:10px;margin-top:22px;flex-wrap:wrap}
@media(max-width:600px){#kitSetup .kr{flex-wrap:wrap}#kitSetup .kr>div{flex-basis:100%}}`;document.head.append(css);
const sec=document.createElement("section");sec.id="kitSetup";sec.className="section hidden";anchor.after(sec);
const nav=document.createElement("button");nav.type="button";nav.id="navKit";nav.textContent="🎫 Presentation Kit";nav.hidden=true;nav.onclick=()=>showSection("kitSetup");(document.getElementById("navPresentation")||document.getElementById("navMeetings"))?.after(nav);
const go=()=>{try{sessionStorage.fxMode="kit"}catch{}location.href="kit/"};
let kb=null;if(sw){kb=document.createElement("button");kb.type="button";kb.dataset.m="kit";kb.textContent="Kit";kb.hidden=true;kb.onclick=e=>{e.stopPropagation();go()};sw.prepend(kb)}
// the Kit shows from a week before the presentation until the end of that day, Malaysia time
const date=()=>cfg?.date||DATE,inWindow=()=>{const t=new Date(Date.now()+288e5).toISOString().slice(0,10),n=Math.round((Date.parse(date())-Date.parse(t))/864e5);return n>=0&&n<=LEAD};
const from=()=>new Date(Date.parse(date())-LEAD*864e5).toLocaleDateString("en-GB",{day:"numeric",month:"long",timeZone:"UTC"});
function checkLink(v){let u;try{u=new URL(v)}catch{return"Paste the full link, starting with https://"}if(u.protocol!=="https:"||!/(^|\.)(canva\.com|canva\.link|canva\.site)$/.test(u.hostname))return"That isn't a Canva link.";if(/\/edit\b/.test(u.pathname))return"That is the edit link. Anyone who scans the QR could change your slides. In Canva choose Share, set access to Can view, then copy the link again.";return""}
async function write(v){await db.collection("trackerData").doc(DOC).set(v,{merge:true})}
let linkDraft=null,hint="",bad=false;
function draw(){if(sec.classList.contains("hidden"))return;if(!allowed())return;const L=leader(),f=cfg?.files||{},a=document.activeElement?.id;
 sec.innerHTML=`<h2>Presentation Kit</h2><p>${inWindow()?"The Kit is now the first screen for the team.":`The Kit becomes the first screen for the team on ${esc(from())}.`} Dr Meor doesn't see it.</p>
 ${L?`<label for="kt-u">Canva view link</label><div class="ki"><input id="kt-u" type="url" autocomplete="off" placeholder="https://www.canva.com/design/.../view" value="${esc(linkDraft??cfg?.slidesUrl??"")}"><button type="button" id="kt-s" class="p">Save link</button></div><p class="kh${bad?" bad":""}" role="status">${esc(hint||"Used by the Slides button and the QR. Test it in a private window before the day.")}</p>
 <label for="kt-d">Presentation date</label><div class="ki"><input id="kt-d" type="date" value="${esc(date())}"></div><p class="kh">The Kit appears 7 days before this date.</p>`:`<p>${cfg?.slidesUrl?"Canva link added.":"Canva link not added yet."} Only the group leader can change these files.</p>`}
 ${S.KEYS.map(k=>`<div class="kr"><div><b>${esc(NAMES[k][0])}</b><span>${f[k]?`${esc(f[k].name)}, added ${esc(new Date(f[k].at).toLocaleDateString("en-GB",{day:"numeric",month:"short"}))}`:NAMES[k][1]}</span></div>${L?`<button type="button" data-up="${k}" ${busy?"disabled":""}>${busy.startsWith(k)?esc(busy.slice(k.length)):f[k]?"Replace":"Choose PDF"}</button>`:f[k]?"":"<span>Not added yet</span>"}</div>`).join("")}
 <div class="kg"><button type="button" id="kt-o" class="p">Open the Kit</button></div><p class="kh" style="margin-top:12px">In the Kit, press Save for offline on each laptop that may be used on the day.</p>`;
 if(a)document.getElementById(a)?.focus();
 const q=i=>document.getElementById(i);q("kt-o").onclick=go;if(!L)return;
 q("kt-u").oninput=e=>linkDraft=e.target.value;
 q("kt-s").onclick=async()=>{const v=q("kt-u").value.trim(),e=v?checkLink(v):"";bad=!!e;hint=e;if(e)return draw();try{await write({slidesUrl:v});linkDraft=null;hint=v?"Link saved.":"Link removed."}catch(x){bad=true;hint="The link wasn't saved. Check your internet and try again."}draw()};
 q("kt-d").onchange=async e=>{if(!e.target.value)return;try{await write({date:e.target.value})}catch{toast("The date wasn't saved.","error")}};
 sec.querySelectorAll("[data-up]").forEach(b=>b.onclick=()=>{const i=document.createElement("input");i.type="file";i.accept="application/pdf";i.onchange=()=>i.files[0]&&upload(b.dataset.up,i.files[0]);i.click()})}
async function upload(k,file){if(!(await file.slice(0,1024).text()).includes("%PDF-"))return toast("Choose a PDF file.","error");
 busy=k+"Uploading...";draw();try{const t=storage.ref().child(`resources/${Date.now()}_kit_${k}.pdf`).put(file,{contentType:"application/pdf"});
 await new Promise((ok,no)=>t.on("state_changed",s=>{busy=k+Math.round(s.bytesTransferred/s.totalBytes*100)+"%";const b=sec.querySelector(`[data-up="${k}"]`);if(b)b.textContent=busy.slice(k.length)},no,ok));
 await write({files:{[k]:{url:await t.snapshot.ref.getDownloadURL(),name:file.name,at:Date.now(),by:getCurrentUser()}}});toast(`${NAMES[k][0]} added.`,"success")}catch(e){console.error("Kit upload",e);toast(`${NAMES[k][0]} wasn't uploaded. Try again.`,"error")}busy="";draw()}
// ---------- sync ----------
function listen(){const u=allowed()?auth.currentUser.uid:null;if(u===uid)return;unsub?.();unsub=null;uid=u;cfg=null;ready=false;entered=false;if(!u)return;
 unsub=db.collection("trackerData").doc(DOC).onSnapshot(async s=>{const mine=uid;cfg=s.exists?s.data():null;if(!s.metadata.fromCache)try{await S.set("cfg",{slidesUrl:cfg?.slidesUrl||"",date:date(),files:cfg?.files||{},synced:Date.now()})}catch(e){console.warn("Kit not stored on this device",e)}if(uid!==mine)return;if(!s.metadata.fromCache)ready=true;refresh();draw()},e=>console.warn("Kit",e))}
function refresh(){const ok=allowed();nav.hidden=!ok;if(kb)kb.hidden=!ok||!inWindow();if(!ok&&!sec.classList.contains("hidden")){sec.classList.add("hidden");if(auth?.currentUser)showSection("dashboard")}listen();enter()}
function enter(){if(entered||!ready||!allowed()||document.getElementById("loginScreen")?.classList.contains("hidden")===false)return;entered=true;let m="";try{m=sessionStorage.fxMode||""}catch{}if(!inWindow()||location.search||(m&&m!=="kit"))return;go()}
new MutationObserver(draw).observe(sec,{attributes:true,attributeFilter:["class"]});
setInterval(refresh,1000);refresh();
})();
