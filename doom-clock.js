/* Jam seram: kiraan detik di atas My Day dan Dashboard, dibaca dari acara Calendar.
   Official submission       -> tema SV (3 hari terakhir)
   Presentation / assessment -> tema penonton (24 jam terakhir)
   Internal target           -> monitor nadi (24 jam terakhir)
   Tidak pernah dipaparkan kepada lecturer. Uji: buka tracker dengan ?doom=submission, ?doom=assessment atau ?doom=internal */
(() => {
"use strict";
const W=1812,H=404;let TITLE="",WHEN="",mouse=null;
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const pad=n=>String(n).padStart(2,"0"),mix=(a,b,t)=>a+(b-a)*t,cl=x=>Math.max(0,Math.min(1,x));
const rnd=s=>()=>((s=Math.imul(s^s>>>15,1|s)+0x6D2B79F5|0,(s^s>>>14)>>>0)/4294967296);
const fmt=r=>{r=Math.max(0,Math.floor(r));return pad(r/3600|0)+":"+pad((r/60|0)%60)+":"+pad(r%60)};
function text(g,s,x,y,font,fill,al="left"){g.font=font;g.fillStyle=fill;g.textAlign=al;g.textBaseline="alphabetic";g.fillText(s,x,y)}
// digit lebar tetap supaya nombor tak melompat; pulangkan lebar
function digits(g,s,x,y,size,fam,fill,red,al="left"){g.font=size+"px "+fam;g.textAlign="center";g.textBaseline="alphabetic";
 const dw=Math.max(...[..."0123456789"].map(c=>g.measureText(c).width))*1.02,cw=dw*.5,w=dw*6+cw*2;let p=al=="center"?x-w/2:al=="right"?x-w:x;
 [...s].forEach((c,i)=>{const q=c==":"?cw:dw;g.fillStyle=red&&i>5?red:fill;g.fillText(c,p+q/2,c==":"?y-size*.05:y);p+=q});return w}

const clip=(g,s,w,f)=>{g.font=f;if(g.measureText(s).width<=w)return s;while(s&&g.measureText(s+"...").width>w)s=s.slice(0,-1);return s.trim()+"..."};
// tajuk panjang: pecah kepada dua baris, kecilkan jika perlu
function two(g,s,x,y,lh,w,wt,z,fam,c){for(;;z-=2){const f=wt+" "+z+"px "+fam;g.font=f;let a="",b="";for(const q of s.split(/\s+/))!b&&g.measureText((a+" "+q).trim()).width<=w?a=(a+" "+q).trim():b=(b+" "+q).trim();if(!a){a=b;b=""}
 if(z<=28||(g.measureText(b).width<=w&&g.measureText(a).width<=w)){text(g,clip(g,a,w,f),x,y,f,c);if(b)text(g,clip(g,b,w,f),x,y+lh,f,c);return}}}
// 1 ---------- koridor: ada orang di hujung, makin dekat
function corridor(g,t,rem,k){
 const vx=1290,vy=172,hw=470,hh=330,q=(z)=>[vx-hw/z,vx+hw/z,vy-hh*.8/z,vy+hh/z];
 const lamps=[.8,1.25,1.9,2.9,4.4,6.4],lit=lamps.map((z,i)=>i<Math.floor(k*4.1)?0:i==Math.floor(k*4.1)&&!calm?(Math.sin(t*2.1)+Math.sin(t*5.3)>.2?1:.25):1);
 const br=z=>{let b=.075;lamps.forEach((l,i)=>b+=lit[i]*.85*Math.exp(-Math.pow((z-l)/(l*.2),2)));return Math.min(1,b)};
 const col=(b,m)=>`rgb(${214*b*m|0},${186*b*m|0},${104*b*m|0})`;
 g.fillStyle="#050402";g.fillRect(0,0,W,H);
 const poly=(p,f)=>{g.fillStyle=f;g.beginPath();p.forEach((a,i)=>i?g.lineTo(a[0],a[1]):g.moveTo(a[0],a[1]));g.fill()};
 for(let z=.3;z<8;z*=1.025){const n=z*1.027,[a,b,c,d]=q(z),[e,f,h,i]=q(n),l=br(z),door=(Math.log(z)*3.1%1+1)%1<.42;
  poly([[a,d],[b,d],[f,i],[e,i]],col(l,.42));poly([[a,c],[b,c],[f,h],[e,h]],col(l,.55));
  poly([[a,c],[a,d],[e,i],[e,h]],col(l,.8));poly([[b,c],[b,d],[f,i],[f,h]],col(l,.8));
  const y0=vy-hh*.35/z,y1=vy-hh*.35/n;if(door){poly([[a,y0],[a,d],[e,i],[e,y1]],col(l,.3));poly([[b,y0],[b,d],[f,i],[f,y1]],col(l,.3))}
  else{const u=vy+hh*.45/z,v=vy+hh*.45/n;poly([[a,u],[a,d],[e,i],[e,v]],col(l,.5));poly([[b,u],[b,d],[f,i],[f,v]],col(l,.5))}}
 const [a,b,c,d]=q(8);g.fillStyle=col(1,.95);g.fillRect(a,c,b-a,d-c);
 lamps.forEach((z,i)=>{const n=z*1.14,s=.22;poly([[vx-hw*s/z,vy-hh*.79/z],[vx+hw*s/z,vy-hh*.79/z],[vx+hw*s/n,vy-hh*.79/n],[vx-hw*s/n,vy-hh*.79/n]],lit[i]?`rgba(255,240,190,${lit[i]})`:"#1b170d")});
 // sosok
 const gl=g.createRadialGradient(vx,vy,0,vx,vy,430);gl.addColorStop(0,`rgba(235,205,120,${.22+.4*k})`);gl.addColorStop(1,'rgba(235,205,120,0)');g.fillStyle=gl;g.fillRect(800,0,W-800,H);
 const z=mix(5.6,1.12,Math.pow(k,.95)),fy=vy+hh/z,u=hh*1.36/z,sway=calm?0:Math.sin(t*.7)*u*.006,x=vx+sway;
 g.fillStyle="#030201";g.beginPath();g.ellipse(x+u*.012,fy-u*.925,u*.052,u*.075,.16,0,7);g.fill();
 g.beginPath();g.moveTo(x-u*.03,fy-u*.87);g.quadraticCurveTo(x-u*.04,fy-u*.82,x-u*.135,fy-u*.79);
 g.quadraticCurveTo(x-u*.165,fy-u*.6,x-u*.165,fy-u*.3);g.lineTo(x-u*.135,fy-u*.29);g.lineTo(x-u*.105,fy-u*.62);g.lineTo(x-u*.095,fy);g.lineTo(x-u*.02,fy);g.lineTo(x,fy-u*.42);
 g.lineTo(x+u*.02,fy);g.lineTo(x+u*.095,fy);g.lineTo(x+u*.105,fy-u*.62);g.lineTo(x+u*.135,fy-u*.29);g.lineTo(x+u*.165,fy-u*.3);g.quadraticCurveTo(x+u*.165,fy-u*.6,x+u*.135,fy-u*.79);g.quadraticCurveTo(x+u*.04,fy-u*.82,x+u*.03,fy-u*.87);g.fill();
 const v=g.createLinearGradient(0,0,1000,0);v.addColorStop(0,"rgba(5,4,2,.97)");v.addColorStop(.7,"rgba(5,4,2,.8)");v.addColorStop(1,"rgba(5,4,2,0)");g.fillStyle=v;g.fillRect(0,0,1000,H);
 text(g,clip(g,WHEN+"  "+TITLE,860,"500 24px 'Barlow Condensed'"),60,84,"500 24px 'Barlow Condensed'","#c9b377");
 digits(g,fmt(rem),52,262,190,"'Saira Stencil One'","#f0dfa8");
 text(g,k>.93?"Dia dah sampai.":k>.45?"Dia makin dekat.":"Ada orang di hujung sana.",60,336,"500 38px 'Barlow Condensed'","#f0dfa8");
}
// 2 ---------- monitor nadi
const ecg=p=>{const b=(c,w,a)=>a*Math.exp(-Math.pow((p-c)/w,2));return b(.18,.03,.12)-b(.285,.011,.16)+b(.31,.013,1)-b(.338,.013,.34)+b(.55,.05,.22)};
function monitor(g,t,rem,k){
 const bpm=Math.round(mix(74,172,k)),G=rem<=0?"#ff4a3d":"#4dff9a",dim=rem<=0?"#7c1f19":"#1f7f52";
 g.fillStyle="#020a08";g.fillRect(0,0,W,H);g.strokeStyle="#0a2a20";g.lineWidth=1;
 for(let x=0;x<W;x+=30){g.globalAlpha=x%150?.45:1;g.beginPath();g.moveTo(x+.5,0);g.lineTo(x+.5,H);g.stroke()}
 for(let y=14;y<H;y+=30){g.globalAlpha=(y-14)%150?.45:1;g.beginPath();g.moveTo(0,y+.5);g.lineTo(W,y+.5);g.stroke()}g.globalAlpha=1;
 const v=330,head=(t*v)%W,base=330,amp=100;g.lineJoin="round";
 for(const [lw,al] of [[12,.12],[3.5,1]]){g.lineWidth=lw;g.strokeStyle=G;let pen=false;
  for(let x=0;x<W;x+=2){const age=(head-x+W)%W,tt=t-age/v;if(age>W-90){if(pen)g.stroke();pen=false;continue}
   const y=rem<=0?base:base-amp*ecg(((tt*bpm/60)%1+1)%1)+Math.sin(tt*37)*2.5*k;
   if(!pen||x%60==0){if(pen){g.lineTo(x,y);g.stroke()}g.globalAlpha=al*(1-.75*age/W);g.beginPath();g.moveTo(x,y);pen=true}else g.lineTo(x,y)}
  if(pen)g.stroke()}g.globalAlpha=1;
 if(rem>0){g.fillStyle="#eafff2";g.beginPath();g.arc(head,base-amp*ecg((t*bpm/60)%1),6,0,7);g.fill()}
 text(g,clip(g,WHEN+"  "+TITLE,1300,"26px 'Share Tech Mono'"),56,58,"26px 'Share Tech Mono'","#62b98d");
 digits(g,fmt(rem),48,212,186,"'Share Tech Mono'",G);
 text(g,"Nadi kau",W-56,58,"26px 'Share Tech Mono'","#62b98d","right");
 text(g,rem<=0?"0":bpm,W-52,212,"186px 'Share Tech Mono'",rem<=0?G:k>.55?"#ffd23e":G,"right");
}
// 3 ---------- mata penonton dalam gelap
const eyes=(()=>{const r=rnd(77),a=[];let n=0;while(a.length<64&&n++<9000){const s=mix(20,66,Math.pow(r(),1.5)),x=r()*W,y=r()*(H-20)+10;
 if(Math.abs(x-W/2)<520+s*2.6&&Math.abs(y-196)<112+s)continue;if(a.some(e=>Math.hypot((e.x-x)/2.5,e.y-y)<(e.s+s)*1.02))continue;a.push({x,y,s,o:r(),b:r()*9,p:4+r()*6,r:(r()-.5)*.16})}return a})();
function eyesD(g,t,rem,k){
 g.fillStyle="#030304";g.fillRect(0,0,W,H);
 const m=mouse||[W/2,H*2.2];
 eyes.forEach(e=>{let op=cl((mix(.12,1.1,k)-e.o)*7);if(!op)return;const bl=((t+e.b)%e.p);if(!calm&&bl<.16)op*=Math.abs(bl/.08-1);if(rem<=0)op=1.25;
  g.save();g.translate(e.x,e.y);g.rotate(e.r);const s=e.s,L=mix(.5,1,(s-20)/46);
  for(const d of [-1,1]){g.save();g.translate(d*s*1.12,0);g.beginPath();g.moveTo(-s*.85,s*.06);g.quadraticCurveTo(-s*.1,-s*.86*op,s*.85,0);g.quadraticCurveTo(0,s*.74*op,-s*.85,s*.06);g.clip();
   const f=g.createRadialGradient(0,0,s*.1,0,0,s*.9);f.addColorStop(0,`rgba(${236*L|0},${232*L|0},${220*L|0},1)`);f.addColorStop(1,`rgba(${96*L|0},${84*L|0},${78*L|0},1)`);g.fillStyle=f;g.fillRect(-s,-s,2*s,2*s);
   const dx=m[0]-e.x,dy=m[1]-e.y,q=Math.hypot(dx,dy)||1,j=calm?0:Math.sin(t*9+e.b*7)*s*.012*k,ix=dx/q*s*.26+j,iy=dy/q*s*.1;
   g.fillStyle="#4b463f";g.beginPath();g.arc(ix,iy,s*.33,0,7);g.fill();g.fillStyle="#000";g.beginPath();g.arc(ix,iy,s*mix(.24,.12,k),0,7);g.fill();
   g.fillStyle="rgba(255,255,255,.9)";g.beginPath();g.arc(ix-s*.12,iy-s*.12,s*.05,0,7);g.fill();g.restore()}g.restore()});
 const v=g.createRadialGradient(W/2,196,180,W/2,196,620);v.addColorStop(0,"#030304");v.addColorStop(.72,"rgba(3,3,4,.75)");v.addColorStop(1,"rgba(3,3,4,0)");g.save();g.translate(0,196);g.scale(1,.3);g.translate(0,-196);g.fillStyle=v;g.fillRect(0,-600,W,1600);g.restore();
 text(g,clip(g,WHEN+"  "+TITLE,980,"500 25px 'Barlow Condensed'"),W/2,96,"500 25px 'Barlow Condensed'","#a9a59d","center");
 digits(g,fmt(rem),W/2,254,186,"'Bodoni Moda'","#fbf8f0",null,"center");
 text(g,"Semua orang tengah tengok kau.",W/2,318,"italic 36px 'Bodoni Moda'","#d8d3c8","center");
}
// 4 ---------- kertas taip obses
let pc={};const off=document.createElement("canvas");
function paper(g,t,rem,k){
 const s=fmt(rem);if(pc.s!==s){pc.s=s;const cw=10.6,lh=17,C=Math.ceil(W/cw),R=Math.ceil(H/lh);off.width=C*3;off.height=R*3;const m=off.getContext("2d",{willReadFrequently:true});
  m.setTransform(3/cw,0,0,3/lh,0,0);digits(m,s,W/2,334,372,"Anton,Impact","#000","#f00","center");const px=m.getImageData(0,0,C*3,R*3).data;
  g.fillStyle="#e4dcc6";g.fillRect(0,0,W,H);const r=rnd(5),P="belum siap ";
  const rows={1:("   "+WHEN+", "+TITLE).slice(0,120)+"   ",[R-2]:"   kenapa aku belum siap   "};g.textAlign="left";g.textBaseline="alphabetic";let n=0;
  for(let y=0;y<R;y++){const sl=(r()-.5)*2.2*k;for(let x=0;x<C;x++){const o=((y*3+1)*C*3+x*3+1)*4,a=px[o+3]>120,red=a&&px[o]>120;let ch=P[n++%P.length];const L=rows[y];let hd=false;
    if(L&&x>=3&&x<3+L.length){ch=L[x-3];hd=true}
    const e=r(),jx=(r()-.5)*2.4*k,jy=(r()-.5)*3.2*k;if(e<.03*k&&!hd)ch="xmsaip"[e*1e5%6|0];
    const X=x*cw+jx,Y=y*lh+13+jy+sl;
    if(a&&!hd){g.fillStyle=red?"rgba(176,20,12,.30)":"rgba(28,22,18,.34)";g.fillRect(x*cw-.5,y*lh-.5,cw+1,lh+1);if(ch==" ")ch="x";g.font="20px 'Special Elite'";g.fillStyle=red?"#a80f08":"#0f0b09";g.fillText(ch,X-1,Y);g.fillText(ch,X-.3,Y+.4)}
    else{g.font=(hd?"18px":"16px")+" 'Special Elite'";g.fillStyle=hd?"#14100d":`rgba(88,74,60,${.3+r()*.22})`;g.fillText(ch,X,Y);if(hd)g.fillText(ch,X+.4,Y)}}}
  const v=g.createRadialGradient(W/2,H/2,300,W/2,H/2,1000);v.addColorStop(0,"rgba(70,40,15,0)");v.addColorStop(1,"rgba(70,40,15,.42)");g.fillStyle=v;g.fillRect(0,0,W,H)}
}
// 5 ---------- air naik
const A=document.createElement("canvas"),B=document.createElement("canvas");A.width=B.width=W;A.height=B.height=H;const bub=(()=>{const r=rnd(9);return Array.from({length:46},()=>[r()*W,r(),2+r()*r()*11,.04+r()*.09])})();
function water(g,t,rem,k){
 const put=(c,bg,ink,sub)=>{const h=c.getContext("2d"),f=h.createLinearGradient(0,0,0,H);f.addColorStop(0,bg[0]);f.addColorStop(1,bg[1]);h.fillStyle=f;h.fillRect(0,0,W,H);
  text(h,WHEN,64,150,"500 28px 'Barlow Condensed'",sub);two(h,TITLE,62,212,60,560,"600",62,"'Barlow Condensed'",ink);
  text(h,k>.9?"Dah tak boleh bernafas.":"Tarik nafas sementara boleh.",64,326,"500 31px 'Barlow Condensed'",sub);digits(h,fmt(rem),W-46,326,340,"'Barlow Condensed'",ink,null,"right")};
 put(A,["#aebcbc","#d3dcd8"],"#0b2029","#26434c");put(B,["#0c4756","#01090f"],"#c5e6e4","#86b8bb");g.drawImage(A,0,0);
 const lv=mix(H*.93,-26,k),w=x=>lv+Math.sin(x*.006+t*1.1)*9+Math.sin(x*.017-t*1.7)*4;
 g.save();g.beginPath();g.moveTo(0,H);for(let x=0;x<=W;x+=8)g.lineTo(x,w(x));g.lineTo(W,H);g.clip();
 for(let y=0;y<H;y+=2){const d=Math.max(0,y-lv),o=Math.sin(y*.055-t*2)*Math.min(9,2+d*.05);g.drawImage(B,0,y,W,2,o-14,y,W+28,2)}
 g.strokeStyle="rgba(200,240,240,.55)";g.lineWidth=1.5;bub.forEach(([x,o,r,v])=>{const y=H-((o+t*v)%1)*(H-lv);g.beginPath();g.arc(x+Math.sin(t*2+o*9)*6,y,r,0,7);g.stroke()});g.restore();
 g.strokeStyle="#eefaf8";g.lineWidth=3;g.beginPath();for(let x=0;x<=W;x+=8)x?g.lineTo(x,w(x)):g.moveTo(0,w(0));g.stroke();
}
// A ---------- pen merah: report kau disemak depan mata
const BODY="Imbangan jisim bagi keseluruhan loji dikira pada keadaan mantap dengan andaian tiada pengumpulan dalam sistem. Kadar alir suapan ditetapkan berdasarkan kapasiti pengeluaran tahunan dan masa operasi loji. Hasil simulasi dibandingkan dengan pengiraan manual bagi mengesahkan keputusan. Perbezaan antara kedua-dua kaedah dibincangkan dalam bahagian seterusnya. Pemilihan bahan binaan mengambil kira suhu, tekanan dan kadar kakisan. Kos peralatan dianggarkan menggunakan indeks kos semasa. ".repeat(9).split(" ");
function wob(g,pts,p,lw,sd){const r=rnd(sd);let L=0;const d=[0];for(let i=1;i<pts.length;i++){L+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);d.push(L)}
 g.strokeStyle="#cf1512";g.lineWidth=lw;g.lineCap=g.lineJoin="round";g.beginPath();pts.forEach((a,i)=>{if(d[i]>L*p)return;const x=a[0]+(r()-.5)*2.5,y=a[1]+(r()-.5)*2.5;i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke()}
const line=(a,b,c,d,n=24,bow=0)=>Array.from({length:n+1},(_,i)=>[mix(a,c,i/n),mix(b,d,i/n)+Math.sin(i/n*Math.PI)*bow]);
const loop=(x,y,rx,ry,tn=1.12)=>Array.from({length:70},(_,i)=>{const a=-2.2+i/69*tn*6.283,q=1+i/69*.07;return[x+Math.cos(a)*rx*q,y+Math.sin(a)*ry*q]});
const MARKS=[g=>[line(70,172,418,166,24,4),5],"Tajuk salah format",[372,60,62,-.03],g=>[loop(1560,82,150,28),5],"Sumber?",[1590,160,66,-.05],
 "Kira balik.",[92,262,78,-.05],g=>[line(1330,318,1760,306,24,5),5],"Unit mana?",[1420,372,78,.03],g=>[loop(905,196,445,118,1.2),8],"Ini je?",[96,372,92,-.06],
 g=>[line(470,300,1345,108,40,-10),8],g=>[line(480,112,1340,300,40,8),8],"BUAT SEMULA",[905,392,128,-.03]];
function redpen(g,t,rem,k){
 g.fillStyle="#f6f4ee";g.fillRect(0,0,W,H);g.font="400 17px 'Source Serif 4'";g.fillStyle="#8f8a82";g.textAlign="left";g.textBaseline="alphabetic";
 let i=0;const col=(x,y0,w)=>{for(let y=y0;y<H+20;y+=25){let l="";while(g.measureText(l+BODY[i]).width<w)l+=BODY[i++]+" ";g.fillText(l,x,y)}};
 col(70,210,370);col(1400,40,350);
 text(g,WHEN,70,70,"400 21px 'Source Serif 4'","#4c4842");two(g,TITLE,68,116,42,360,"700",46,"'Source Serif 4'","#171513");
 digits(g,fmt(rem),905,262,204,"'Source Serif 4'","#171513",null,"center");
 const M=[];for(let q=0;q<MARKS.length;q++)typeof MARKS[q]=="function"?M.push([MARKS[q]]):M.push([MARKS[q],MARKS[++q]]);
 const pos=mix(1.6,M.length,k);let tip=null;
 M.forEach((m,n)=>{const p=cl(pos-n);if(!p)return;if(m.length==1){const[a,lw]=m[0](g);wob(g,a,p,lw,n+3);if(p<1)tip=a[Math.floor((a.length-1)*p)]}
  else{const[x,y,z,ro]=m[1],s=m[0].slice(0,Math.ceil(m[0].length*p));g.save();g.translate(x,y);g.rotate(ro);const big=z>120;text(g,s,0,0,z+"px 'Reenie Beanie'","#cf1512",big?"center":"left");g.strokeStyle="#cf1512";g.lineWidth=big?4:1.6;g.strokeText(s,0,0);if(p<1){const w=g.measureText(s).width;tip=[x+(big?w/2:w),y-z*.15]}g.restore()}});
 // bayang tangan yang sedang menanda
 const T=tip||[mix(1380,1000,k),mix(240,330,k)],jx=calm?0:Math.sin(t*2.3)*3+Math.sin(t*7)*1.5,X=T[0]+jx,Y=T[1]+(calm?0:Math.cos(t*2.9)*3);
 const pen=(c,ox,oy,w)=>{g.strokeStyle=c;g.lineCap="round";g.lineWidth=w;g.beginPath();g.moveTo(X+ox+26,Y+oy+30);g.lineTo(X+ox+230,Y+oy+270);g.stroke();g.fillStyle=c;g.beginPath();g.moveTo(X+ox,Y+oy);g.lineTo(X+ox+38,Y+oy+20);g.lineTo(X+ox+15,Y+oy+42);g.fill()};
 pen("rgba(40,25,15,.16)",26,16,30);pen("#a50e0c",0,0,25);g.strokeStyle="#e4534c";g.lineWidth=5;g.beginPath();g.moveTo(X+42,Y+38);g.lineTo(X+240,Y+270);g.stroke();
}
// B ---------- cermin mata: masa kau terpantul dalam kanta dia
function specs(g,t,rem,k){
 g.fillStyle="#07080b";g.fillRect(0,0,W,H);const f=fmt(rem).split(":"),cx=W/2+40,cy=228,lw=390,lh=236,gap=92,br=calm?0:Math.sin(t*.9)*2.5;
 g.save();g.translate(0,br);
 const fc=g.createRadialGradient(cx,cy+30,60,cx,cy+30,640);fc.addColorStop(0,"#3a2a24");fc.addColorStop(.6,"#1a1311");fc.addColorStop(1,"rgba(7,8,11,0)");g.fillStyle=fc;g.fillRect(cx-700,-20,1400,H+40);
 // kening: makin turun bila masa makin suntuk
 const an=mix(.05,.27,k),dy=mix(-22,20,k);for(const d of[-1,1]){g.save();g.translate(cx+d*(gap/2+lw/2),cy-lh/2-26+dy);g.scale(d,1);g.rotate(-an);g.fillStyle="#040303";g.beginPath();g.moveTo(-lw*.52,2);g.quadraticCurveTo(-lw*.1,-54,lw*.52,-24);g.quadraticCurveTo(0,-8,-lw*.5,36);g.fill();g.restore()}
 g.strokeStyle=`rgba(0,0,0,${mix(.15,.9,k)})`;g.lineWidth=6;g.lineCap="round";for(const d of[-1,1]){g.beginPath();g.moveTo(cx+d*15,cy-lh/2-46);g.quadraticCurveTo(cx+d*8,cy-lh/2-14,cx+d*18,cy-lh/2+22);g.stroke()}
 const lens=x=>{g.beginPath();g.roundRect(x,cy-lh/2,lw,lh,[46,46,86,86])};
 [cx-gap/2-lw,cx+gap/2].forEach((x,i)=>{g.save();lens(x);g.clip();const h=g.createLinearGradient(x,cy-lh/2,x+lw,cy+lh/2);h.addColorStop(0,"#dcebf5");h.addColorStop(.5,"#a9c6d8");h.addColorStop(1,"#6b8ea6");g.fillStyle=h;g.fillRect(x,cy-lh/2,lw,lh);
  g.fillStyle="rgba(255,255,255,.34)";g.beginPath();const o=(calm?0:Math.sin(t*.5)*24)+x;g.moveTo(o+60,cy+lh);g.lineTo(o+210,cy-lh);g.lineTo(o+270,cy-lh);g.lineTo(o+120,cy+lh);g.fill();
  digits2(g,f[i],x+lw/2,cy+84,232,"#0b1218");
  g.restore();lens(x);g.strokeStyle="#000";g.lineWidth=20;g.stroke();lens(x);g.strokeStyle="#3b3f47";g.lineWidth=3;g.stroke()});
 g.strokeStyle="#000";g.lineWidth=18;g.beginPath();g.moveTo(cx-gap/2-4,cy-30);g.quadraticCurveTo(cx,cy-66,cx+gap/2+4,cy-30);g.stroke();
 for(const d of[-1,1]){g.beginPath();g.moveTo(cx+d*(gap/2+lw+6),cy-60);g.lineTo(cx+d*(gap/2+lw+92),cy-84);g.stroke()}
 g.restore();
 const wh=WHEN.split(", ");text(g,wh[0]+",",56,150,"500 28px 'Barlow Condensed'","#a7b4bd");text(g,wh[1],56,184,"500 28px 'Barlow Condensed'","#a7b4bd");two(g,TITLE,54,248,56,345,"600",58,"'Barlow Condensed'","#eef3f6");
 text(g,f[2],W-60,268,"600 150px 'Barlow Condensed'","#e23a2e","right");text(g,k>.7?"Dia tak senyum.":"Dia tengah baca.",W-60,320,"500 31px 'Barlow Condensed'","#eef3f6","right");
}
function digits2(g,s,x,y,z,c){g.font="600 "+z+"px 'Barlow Condensed'";g.textAlign="center";g.fillStyle=c;const w=z*.47;g.fillText(s[0],x-w/2,y);g.fillText(s[1],x+w/2,y)}
// C ---------- SV sedang menaip...
const MSG=["Report mana?","Saya tunggu.","Yang lain semua dah hantar.","Jumpa saya lepas ni."],DR=["Dr, saya nak minta tangguh","Dr, sikit lagi","Maaf Dr, laptop saya","Dr, saya"];
function chat(g,t,rem,k){
 g.fillStyle="#14161b";g.fillRect(0,0,W,H);g.fillStyle="#1c1f26";g.fillRect(0,0,800,H);
 g.fillStyle="#3b404b";g.beginPath();g.arc(66,48,25,0,7);g.fill();text(g,"SV",66,55,"600 19px Inter","#fff","center");text(g,"Supervisor",108,44,"600 21px Inter","#f2f3f5");
 const cyc=t%9,typing=calm||cyc<6.4;text(g,typing?"sedang menaip...":"online",108,70,"400 17px Inter",typing?"#62d29b":"#9aa1ad");
 const n=rem<=0?4:1+Math.floor(k*2.99),vis=MSG.slice(0,n).slice(-3);let y=100;
 vis.forEach(m=>{g.font="400 22px Inter";const w=g.measureText(m).width;g.fillStyle="#323743";g.beginPath();g.roundRect(40,y,w+44,48,[5,18,18,18]);g.fill();text(g,m,62,y+32,"400 22px Inter","#f2f3f5");y+=57});
 if(typing&&rem>0){g.fillStyle="#323743";g.beginPath();g.roundRect(40,y,96,46,[5,18,18,18]);g.fill();for(let i=0;i<3;i++){const a=calm?.7:.35+.65*Math.max(0,Math.sin(t*5-i*.9));g.fillStyle=`rgba(242,243,245,${a})`;g.beginPath();g.arc(68+i*20,y+23,6,0,7);g.fill()}}
 // kau menaip, padam, taip semula
 const L=5.2,d=DR[Math.floor(t/L)%4],p=(t%L)/L,c=calm?d.length:Math.floor(d.length*(p<.5?p/.5:p<.66?1:Math.max(0,1-(p-.66)/.2)));
 g.fillStyle="#2a2e37";g.beginPath();g.roundRect(32,338,736,48,24);g.fill();const tx=d.slice(0,c);text(g,tx||"Tulis mesej",58,369,"400 21px Inter",tx?"#f2f3f5":"#838a97");
 if(tx&&(calm||t%1<.55)){g.font="400 21px Inter";g.fillStyle="#62d29b";g.fillRect(60+g.measureText(tx).width,349,2.5,26)}
 text(g,clip(g,TITLE,880,"600 27px Inter"),860,82,"600 27px Inter","#f2f3f5");text(g,WHEN,860,116,"400 22px Inter","#a3aab6");
 const w=digits(g,fmt(rem),856,284,196,"Inter","#ffffff","#ff5247");
 text(g,rem<=0?"Dah lewat.":"Dia nampak kau online.",860,350,"400 31px Inter","#f2f3f5");
}

// ---------- jadual: [mula pada jam berbaki, design] ----------
const PLAN={
 submission:[[72,redpen],[24,specs],[3,chat]],
 assessment:[[24,paper],[12,corridor],[6,water],[3,monitor],[1,eyesD]],
 internal:[[24,monitor]]
};
const FONTS=[
 ["Anton", "anton@6.0.1/files/anton-latin-400-normal.woff2", "400", "normal"],
 ["Saira Stencil One", "saira-stencil-one@6.0.1/files/saira-stencil-one-latin-400-normal.woff2", "400", "normal"],
 ["Share Tech Mono", "share-tech-mono@6.0.0/files/share-tech-mono-latin-400-normal.woff2", "400", "normal"],
 ["Bodoni Moda", "bodoni-moda@6.0.0/files/bodoni-moda-latin-400-normal.woff2", "400", "normal"],
 ["Bodoni Moda", "bodoni-moda@6.0.0/files/bodoni-moda-latin-400-italic.woff2", "400", "italic"],
 ["Special Elite", "special-elite@6.0.0/files/special-elite-latin-400-normal.woff2", "400", "normal"],
 ["Barlow Condensed", "barlow-condensed@6.0.1/files/barlow-condensed-latin-400-normal.woff2", "400", "normal"],
 ["Barlow Condensed", "barlow-condensed@6.0.1/files/barlow-condensed-latin-500-normal.woff2", "500", "normal"],
 ["Barlow Condensed", "barlow-condensed@6.0.1/files/barlow-condensed-latin-600-normal.woff2", "600", "normal"],
 ["Reenie Beanie", "reenie-beanie@6.0.0/files/reenie-beanie-latin-400-normal.woff2", "400", "normal"],
 ["Source Serif 4", "source-serif-4@6.0.1/files/source-serif-4-latin-400-normal.woff2", "400", "normal"],
 ["Source Serif 4", "source-serif-4@6.0.1/files/source-serif-4-latin-700-normal.woff2", "700", "normal"],
 ["Inter", "inter@6.0.1/files/inter-latin-400-normal.woff2", "400", "normal"],
 ["Inter", "inter@6.0.1/files/inter-latin-600-normal.woff2", "600", "normal"]
];
const BULAN=["Januari","Februari","Mac","April","Mei","Jun","Julai","Ogos","September","Oktober","November","Disember"];
const kl=ms=>new Date(ms+288e5).toISOString().slice(0,10);
const dueMs=e=>Date.parse(e.date+"T"+(e.time||"23:59")+":00+08:00");
function when(e){const [h,m]=(e.time||"23:59").split(":").map(Number),d=e.date.split("-").map(Number),n=Date.now();
 const day=e.date===kl(n)?"Hari ini":e.date===kl(n+864e5)?"Esok":d[2]+" "+BULAN[d[1]-1];
 return (e.category==="assessment"?"":"Hantar ")+(e.category==="assessment"?day:day.replace(/^[HE]/,c=>c.toLowerCase()))+", "+((h+11)%12+1)+":"+pad(m)+" "+(h<12?"pagi":h<14?"tengah hari":h<19?"petang":"malam")}

const style=document.createElement("style");
style.textContent=`#doomClock{position:relative;margin:0 0 24px}#doomClock[hidden]{display:none}#doomClock canvas{display:block;width:100%;border-radius:20px}
#doomClock.dc-closed canvas,#doomClock.dc-closed .dc-mini{display:none!important}#doomClock .dc-mini{display:none}#doomClock .dc-foot{display:flex;justify-content:flex-end;gap:16px;align-items:center;margin-top:6px;font-size:12px;color:#64748b}
#doomClock button{font:inherit;color:inherit;background:none;border:0;padding:6px 0;text-decoration:underline;cursor:pointer}
#doomClock .dc-x{position:absolute;top:-10px;right:-10px;width:32px;height:32px;padding:0;border-radius:50%;background:#fff;border:1px solid #cbd5e1;color:#334155;font:400 20px/1 system-ui,sans-serif;text-decoration:none}
#doomClock .dc-x:hover{background:#0f172a;color:#fff}#doomClock button:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
#doomClock.dc-closed .dc-x,#doomClock:not(.dc-closed) .dc-show{display:none}
@media(max-width:700px){#doomClock canvas{display:none}#doomClock .dc-mini{display:block;background:#0a0505;color:#e9e1d8;border-radius:16px;padding:18px;font-size:14px}#doomClock .dc-mini b{display:block;font:400 17vw/1.15 Anton,Impact,sans-serif;color:#e3170a}}`;
document.head.append(style);
const box=document.createElement("div");box.id="doomClock";box.hidden=true;
box.innerHTML='<canvas width="1812" height="404" role="img"></canvas><div class="dc-mini"><span></span><b></b></div><button type="button" class="dc-x" aria-label="Sorok jam" title="Sorok jam">×</button><div class="dc-foot"><span></span><button type="button" class="dc-show">Tunjuk jam</button></div>';
const cv=box.querySelector("canvas"),mini=box.querySelector(".dc-mini"),note=box.querySelector(".dc-foot span"),btnX=box.querySelector(".dc-x"),btnShow=box.querySelector(".dc-show");
const homes=["myday","dashboard"].map(i=>document.getElementById(i)).filter(Boolean);if(!homes.length)return;homes[0].before(box);

const store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const allowed=()=>{try{return !!auth?.currentUser&&!!getCurrentUser()&&!isLecturer()}catch{return false}};  // jika ragu, jangan papar
let demo=new URLSearchParams(location.search).get("doom"),demoAt=0;if(!Object.hasOwn(PLAN,demo||""))demo=null;
let now_=null,cur="",cut=-9,closed=false,fontsReady=false,loading=false,last=0;
function pick(){
 if(!allowed())return null;
 if(demo)return{id:"demo",title:"Contoh "+demo,category:demo,date:kl(Date.now()+864e5),time:"17:00",demo:true};
 const n=Date.now();return (window.courseEvents||[]).filter(e=>Object.hasOwn(PLAN,e.category)&&dueMs(e)>n-36e5&&dueMs(e)-n<=PLAN[e.category][0][0]*36e5).sort((a,b)=>dueMs(a)-dueMs(b))[0]||null}
function left(e,pl){if(!e.demo)return Math.max(0,(dueMs(e)-Date.now())/1000);
 demoAt=demoAt||performance.now();const x=(performance.now()-demoAt)/12e3,i=Math.min(pl.length-1,Math.floor(x)),lo=pl[i+1]?.[0]||0;return Math.max(0,mix(pl[i][0],lo,Math.min(1,x-i)))*3600}
const phase=(pl,h)=>{let i=pl.length-1;while(i>0&&h>pl[i][0])i--;return i};
function check(){now_=pick();if(!now_||homes.every(s=>s.classList.contains("hidden"))){box.hidden=true;return}
 const pl=PLAN[now_.category],i=phase(pl,left(now_,pl)/3600);closed=!now_.demo&&store.get("doomClosed")===now_.id+":"+i;TITLE=now_.title;WHEN=when(now_);box.hidden=false;box.classList.toggle("dc-closed",closed);
 if(closed)note.textContent="";
 if(!loading&&!closed){loading=true;Promise.race([new Promise(ok=>setTimeout(ok,4000)),Promise.allSettled(FONTS.map(([n,u,w,s])=>new FontFace(n,"url(https://cdn.jsdelivr.net/npm/@fontsource/"+u+")",{weight:w,style:s}).load().then(f=>document.fonts.add(f))))]).then(()=>{pc={};fontsReady=true})}}
function tickFrame(n){requestAnimationFrame(tickFrame);if(n-last<30||box.hidden||closed||!now_||!fontsReady||!box.offsetParent)return;last=n;
 const t=n/1000,pl=PLAN[now_.category],rem=left(now_,pl),h=rem/3600,i=phase(pl,h),lo=pl[i+1]?.[0]||0,k=cl((pl[i][0]-h)/(pl[i][0]-lo)),key=now_.id+":"+i;
 mini.firstChild.textContent=WHEN+" · "+TITLE;mini.lastChild.textContent=fmt(rem);
 if(key!==cur){if(cur)cut=t;cur=key;pc={};cv.setAttribute("aria-label","Kiraan detik: "+TITLE+", "+WHEN);note.textContent=pl[i][1]===chat?"Mesej dalam jam ini simulasi sahaja.":""}
 if(!cv.offsetParent)return;const r=cv.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;
 const g=cv.getContext("2d"),a=t-cut;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;if(a<.75)pc={};pl[i][1](g,calm?3.4:t,rem,k);
 if(a<.75){g.fillStyle=`rgba(0,0,0,${a<.4?1:1-(a-.4)/.35})`;g.fillRect(0,0,W,H)}}
btnShow.onclick=()=>{store.set("doomClosed","");cur="";check()};
btnX.onclick=()=>{if(now_?.demo)demo=null;else if(now_){const pl=PLAN[now_.category];store.set("doomClosed",now_.id+":"+phase(pl,left(now_,pl)/3600))}check()};
cv.onpointermove=e=>{const b=cv.getBoundingClientRect();mouse=[(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height]};cv.onpointerleave=()=>mouse=null;
const seen=new MutationObserver(check);homes.forEach(s=>seen.observe(s,{attributes:true,attributeFilter:["class"]}));
setInterval(check,1000);check();requestAnimationFrame(tickFrame);
})();
