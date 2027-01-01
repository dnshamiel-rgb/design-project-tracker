/* Files saved on this device for the Presentation Kit. Shared by the tracker (kit.js) and the Kit page. */
window.kitStore=(()=>{
const KEYS=["slides","report","drawings"];
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open("presentationKit",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const run=async(mode,f)=>{const d=await open();try{return await new Promise((ok,no)=>{const t=d.transaction("kv",mode),q=f(t.objectStore("kv"));t.oncomplete=()=>ok(q.result);t.onabort=t.onerror=()=>no(t.error||q.error)})}finally{d.close()}};
const get=k=>run("readonly",s=>s.get(k)),set=(k,v)=>run("readwrite",s=>s.put(v,k));
const isPdf=async b=>(await b.slice(0,1024).text()).includes("%PDF-");
async function keep(key,blob,url){if(!await isPdf(blob))throw Error("not-pdf");await set("file:"+key,{blob,url,at:Date.now()});try{navigator.storage?.persist?.()}catch{}}
async function save(key,url){const r=await fetch(url);if(!r.ok)throw Error("http "+r.status);await keep(key,await r.blob(),url)}
// for each file: "none" (leader has not added it), "missing", "old" or "saved"
async function status(cfg){const o={};for(const k of KEYS){const u=cfg?.files?.[k]?.url,f=await get("file:"+k);o[k]=!u?"none":!f?"missing":f.url===u?"saved":"old"}return o}
return{KEYS,get,set,keep,save,status};
})();
