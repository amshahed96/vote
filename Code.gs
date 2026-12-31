const TOKEN=''; // ঐচ্ছিক: এখানে একটি গোপন শব্দ দিলে index.html-এর TOKEN-এও একই দিতে হবে
function doGet(){return ContentService.createTextOutput('OK');}
const ADMIN_USER='admin'; // এডমিনের ইউজার নাম
const USER_NAME='user'; // সাধারণ ইউজারের ইউজার নাম (পাসওয়ার্ড ব্যবস্থাপনা ফরম থেকে সেট হয়)
const ADMIN_PASS='12345'; // এখানে এডমিনের পাসওয়ার্ড দিন (খালি থাকলে এডমিন লগইন বন্ধ থাকবে)
const DEV_PASS='dev12345'; // ডেভেলপার তথ্য ফরমের পাসওয়ার্ড (নিজের মতো বদলে নিন)
function devAuth(p){if(!DEV_PASS||String(p)!==DEV_PASS){Utilities.sleep(1000);throw new Error('ডেভেলপার পাসওয়ার্ড ভুল');}return true;}
function doPost(e){let o;try{const q=JSON.parse(e.postData.contents);if(TOKEN&&q.t!==TOKEN)throw new Error('অনুমতি নেই');
  const P={searchVoters,getCands,login,getSettings,getWardNames,getPlaces};
  const UA={getWards,getVoters};
  const A={devCands,setCandOff,setSlip,devPlaces,setOff,devAuth,saveSettings,changePassword,setUserPassword,importVoters,saveCand,delCand,delWard,getUnions,addUnion,delUnionWard,saveUnion,renameWard,updateVoter,delVoter,addVoter,setArea};
  let fn=P[q.f];
  if(!fn){fn=UA[q.f]||A[q.f];if(!fn)throw new Error('অজানা অনুরোধ');const role=q.s?CacheService.getScriptCache().get('S_'+q.s):null;if(!role)throw new Error('সেশন শেষ, আবার লগইন করুন');if(!UA[q.f]&&role!=='admin')throw new Error('অনুমতি নেই');}
  o={data:fn.apply(null,q.a)};}catch(err){o={error:String(err.message||err)};}
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}
const SETH=['key','value'];
// স্লিপ অনুমোদন (শুধু ডেভেলপার): অফ করা স্লিপের ধরন slipOff-এ থাকে
const SLIPS=['চেয়ারম্যান','মেম্বার','মহিলা মেম্বার','j','t'];
function setSlip(pass,k,on){devAuth(pass);if(SLIPS.indexOf(k)<0)throw new Error('অজানা স্লিপ');const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const a=String(kvAll().slipOff||'').split(',').filter(x=>x&&x!==k);if(!on)a.push(k);const v=a.join(',');putKV({slipOff:v},x=>x=='slipOff');return v;}finally{lock.releaseLock();}}
// বন্ধ করা ইউনিয়ন (ইউনিয়ন|*) ও ওয়ার্ড (ইউনিয়ন|ওয়ার্ড) এর তালিকা; তথ্য মোছা হয় না, শুধু লুকানো থাকে
function offList(){try{return JSON.parse(kvAll().off||'[]');}catch(e){return [];}}
function offFn(){const m={};offList().forEach(k=>{m[k]=1;});return (u,w)=>!!(m[u+'|*']||(w!==undefined&&m[u+'|'+w]));}
function mustOn(u,w){if(offFn()(u,w))throw new Error('এই ইউনিয়ন বা ওয়ার্ড বন্ধ আছে');}
function devPlaces(pass){devAuth(pass);const m={};
  rows(sh('Unions',UH)).concat(vrows()).forEach(r=>{if(r[0])m[r[0]+'|'+r[1]]=[r[0],r[1]];});
  return {list:Object.keys(m).map(k=>m[k]),off:offList()};}
function setOff(pass,u,w,off){devAuth(pass);const k=u+'|'+(w===''?'*':w),lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const a=offList().filter(x=>x!==k);if(off)a.push(k);putKV({off:JSON.stringify(a)},x=>x=='off');}finally{lock.releaseLock();}
  return devPlaces(pass);}
function hashPw(p){return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,'vs:'+p));}
function kvAll(){const m={};rows(sh('Settings',SETH)).forEach(r=>{m[r[0]]=r[1];});return m;}
function checkPw(p,m){m=m||kvAll();if(m.pw)return hashPw(p)===m.pw;return !!ADMIN_PASS&&String(p)===ADMIN_PASS;}
function login(u,p){const m=kvAll();u=String(u);p=String(p);if(!m.pw&&!ADMIN_PASS&&!m.upw)throw new Error('Code.gs-এ ADMIN_PASS সেট করুন');
  let role='';
  if(u===ADMIN_USER&&checkPw(p,m))role='admin';
  else if(u===USER_NAME&&m.upw&&hashPw(p)===m.upw)role='user';
  if(!role){Utilities.sleep(1000);throw new Error('ইউজার বা পাসওয়ার্ড ভুল');}
  const t=Utilities.getUuid()+Utilities.getUuid();CacheService.getScriptCache().put('S_'+t,role,21600);return {t:t,r:role};}
function setUserPassword(p){p=String(p||'');if(p&&p.length<6)throw new Error('ইউজার পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন');
  const lock=LockService.getScriptLock();lock.waitLock(20000);try{putKV(p?{upw:hashPw(p)}:{},k=>k=='upw');}finally{lock.releaseLock();}return true;}
function getSettings(){const m=kvAll();let bg='';for(let i=0;m['bg_'+i]!==undefined;i++)bg+=m['bg_'+i];return {bg:bg,voteDate:m.voteDate||'',devName:m.devName||'',devTitle:m.devTitle||'',devPhone:m.devPhone||'',devPhoto:m.devPhoto||'',slipOff:m.slipOff||''};}
function putKV(m,del){const s=sh('Settings',SETH);const keep=rows(s).filter(r=>!del(r[0]));const add=Object.keys(m).map(k=>[k,m[k]]);const all=keep.concat(add);
  s.clearContents();s.getRange(1,1,1,2).setValues([SETH]);if(all.length)s.getRange(2,1,all.length,2).setNumberFormat('@').setValues(all);}
function saveSettings(o){const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const m={},del=k=>false;let dk=[];
    if(['devName','devTitle','devPhone','devPhoto'].some(k=>o[k]!==undefined&&o[k]!==null))devAuth(o.devPass);
    ['devName','devTitle','devPhone','devPhoto'].forEach(k=>{if(o[k]!==undefined&&o[k]!==null){if(String(o[k]).length>45000)throw new Error('ডেভেলপারের ছবি বা তথ্য অনেক বড়');m[k]=String(o[k]);dk.push(k);}});
    if(o.voteDate!==undefined&&o.voteDate!==null){m.voteDate=String(o.voteDate);dk.push('voteDate');}
    if(o.bg!==undefined&&o.bg!==null){dk.push('BG');const b=String(o.bg);for(let i=0;i*45000<b.length;i++)m['bg_'+i]=b.slice(i*45000,(i+1)*45000);}
    putKV(m,k=>dk.indexOf(k)>=0||(dk.indexOf('BG')>=0&&/^bg_\d+$/.test(k)));return true;}
  finally{lock.releaseLock();}}
function changePassword(oldP,newP){oldP=String(oldP||'');newP=String(newP||'');if(!checkPw(oldP))throw new Error('বর্তমান পাসওয়ার্ড ভুল');
  if(newP.length<6)throw new Error('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন');
  const lock=LockService.getScriptLock();lock.waitLock(20000);try{putKV({pw:hashPw(newP)},k=>k=='pw');}finally{lock.releaseLock();}return true;}
const BD='০১২৩৪৫৬৭৮৯';
// ঠিকানার শুরুতে থাকা "ঠিকানা:" লেবেল বা তার ভাঙা অংশ কোলন চিহ্নসহ বাদ
function cad(a){let s=String(a||'').trim(),p;do{p=s;s=s
.replace(/^[^,।:：\d০-৯]{0,14}?(?:ান|াণ|না|ঠ)[^\s,।:：ঃ;\d০-৯]{0,2}\s*[:：ঃ;]+/,'')
.replace(/^\s*[^\s:：,।\d০-৯\-]{0,9}\s*[:：]/,'')
.replace(/^[\u09BE-\u09CD][^\s,:：ঃ;]{0,4}\s*[:：ঃ;]+/,'')
.replace(/^[\s:：ঃ;।.\-–|]+/,'')
.replace(/^(?:[^\s,]{0,2}ঠ[^\s,]{0,2}কানা|িকানা|ানা)(?=\s)/,'').trim();}while(s!==p);return s;}
function bnd(s){return String(s).replace(/[0-9]/g,d=>BD[d]);}
function getWardNames(){const m={},off=offFn();
  rows(sh('Unions',UH)).forEach(r=>{if(r[1]&&!off(r[0],r[1]))m[r[1]]=1;});
  const num=s=>parseFloat(String(s).replace(/[০-৯]/g,d=>BD.indexOf(d)));
  const a=Object.keys(m).sort((x,y)=>{const p=num(x),q=num(y);return (isNaN(p)||isNaN(q))?String(x).localeCompare(String(y)):p-q;});
  return a;}
// সব মিল দেখায়; সাজানো: ০=নাম, ১=পিতার নাম, ২=বাড়ির নাম, ৩=অন্যান্য (প্রতিটি ভাগে ইউনিয়ন, ওয়ার্ড, ক্রমিক অনুযায়ী)
function searchVoters(q,w,u){q=String(q||'').normalize('NFC').trim();w=String(w||'');u=String(u||'');if(q.length<2)return [];
  const norm=s=>bnd(String(s||'').normalize('NFC')),ks=q.split(/\s+/).filter(Boolean).map(norm),has=t=>{const h=norm(t);return ks.every(k=>h.indexOf(k)>=0);},out=[],off=offFn();
  for(const r of vrows()){if(off(r[0],r[1]))continue;if(u&&r[0]!=u)continue;if(w&&r[1]!=w)continue;
    if(!has([r[3],r[4],r[5],r[6],r[9]].join(' ')))continue;
    const k=has(r[3])?0:has(r[5])?1:has(r[10]||cad(r[9]).split(',')[0])?2:3;out.push(r.slice(0,14).concat(String(k)));}
  const en=s=>String(s).replace(/[০-৯]/g,d=>BD.indexOf(d)),cmp=(a,b)=>{const x=parseFloat(en(a)),y=parseFloat(en(b));return (isNaN(x)||isNaN(y)||x===y)?String(a).localeCompare(String(b)):x-y;};
  return out.sort((a,b)=>cmp(a[14],b[14])||cmp(a[0],b[0])||cmp(a[1],b[1])||cmp(a[2],b[2]));}
// হোমের ইউনিয়ন ও ওয়ার্ড বাছাইয়ের তালিকা
function getPlaces(){const off=offFn();return rows(sh('Unions',UH)).filter(r=>r[0]&&r[1]&&!off(r[0],r[1])).map(r=>[r[0],r[1]]);}
const VH=['ইউনিয়ন','ওয়ার্ড','ক্রমিক','নাম','ভোটার নং','পিতা','মাতা','পেশা','জন্ম তারিখ','ঠিকানা','বাড়ি','এলাকা','লিঙ্গ','ভোটার এলাকা'];
const CH=['id','ইউনিয়ন','ওয়ার্ড','পদ','ক্রমিক','নাম','প্রতীক','ছবি','প্রতীক ছবি','ভোট কেন্দ্র'];
function sh(n,h){const ss=SpreadsheetApp.getActiveSpreadsheet();let s=ss.getSheetByName(n);if(!s){s=ss.insertSheet(n);s.getRange(1,1,1,h.length).setValues([h]);}else if(s.getLastColumn()<h.length){s.getRange(1,1,1,h.length).setValues([h]);}return s;}
function vrows(){const n=VH.length;return rows(sh('Voters',VH)).map(r=>{while(r.length<n)r.push('');return r;});}
function rows(s){const v=s.getDataRange().getValues();return v.slice(1).map(r=>r.map(String));}
function getWards(){const m={},g={};vrows().forEach(r=>{const k=r[0]+'|'+r[1];m[k]=(m[k]||0)+1;const c=g[k]||(g[k]={'পুরুষ':0,'মহিলা':0}),x=r[12];if(x.indexOf('পুরুষ')>=0)c['পুরুষ']++;else if(x.indexOf('মহিলা')>=0||x.indexOf('নারী')>=0)c['মহিলা']++;});
  rows(sh('Unions',UH)).forEach(r=>{const k=r[0]+'|'+r[1];if(!(k in m))m[k]=0;});
  const off=offFn();
  return Object.keys(m).filter(k=>{const p=k.split('|');return !off(p[0],p[1]);}).sort().map(k=>{const p=k.split('|');const c=g[k]||{};return {u:p[0],w:p[1],n:m[k],male:c['পুরুষ']||0,female:c['মহিলা']||0};});}
function getVoters(u,w){const off=offFn();return vrows().filter(r=>r[0]==u&&(w===''||r[1]==w)&&!off(r[0],r[1]));}
function importVoters(u,w,list,mode){mustOn(u,w);const s=sh('Voters',VH),all0=vrows(),keepOld=mode=='keep';
  const seen={};if(keepOld)all0.forEach(r=>{if(r[0]==u&&r[1]==w&&r[4])seen[r[4]]=1;});
  const keep=all0.filter(r=>keepOld||!(r[0]==u&&r[1]==w));
  const add=list.filter(x=>{const k=String(x.vn||'');if(!k)return true;if(seen[k])return false;seen[k]=1;return true;}).map(x=>{x.addr=cad(x.addr);const p=String(x.addr||'').split(',').map(t=>t.trim());
    return [u,w,x.ser,x.name,x.vn,x.father,x.mother,x.job,x.dob,x.addr,p[0]||'',p.slice(1,-3).join(', '),String(x.gender||''),String(x.area||'')];});
  const all=keep.concat(add);s.clearContents();s.getRange(1,1,1,VH.length).setValues([VH]);
  if(all.length)s.getRange(2,1,all.length,VH.length).setNumberFormat('@').setValues(all);return add.length;}
const FEM='মহিলা মেম্বার'; // মহিলা মেম্বারের ৩টি ওয়ার্ড '|' দিয়ে একসাথে রাখা হয়
function wl(x){return String(x||'').split('|');}
// প্রার্থী অনুমোদন (শুধু ডেভেলপার): অফ করা প্রার্থীর id candOff-এ থাকে
function candOff(){try{return JSON.parse(kvAll().candOff||'[]').map(String);}catch(e){return [];}}
function devCands(pass,u){devAuth(pass);const all=rows(sh('Candidates',CH)),off=candOff();
  return {unions:all.map(r=>r[1]).filter((x,i,a)=>x&&a.indexOf(x)==i).sort(),list:all.filter(r=>r[1]==u).map(r=>({id:r[0],w:r[2],post:r[3],no:r[4],name:r[5],off:off.indexOf(r[0])>=0}))};}
function setCandOff(pass,u,id,isOff){devAuth(pass);const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const a=candOff().filter(x=>x!==String(id));if(isOff)a.push(String(id));putKV({candOff:JSON.stringify(a)},x=>x=='candOff');}finally{lock.releaseLock();}
  return devCands(pass,u);}
function getCands(u,w,sid){const hide=sid&&CacheService.getScriptCache().get('S_'+sid)=='admin'?[]:candOff();const off=offFn();if(off(u)||(w!==''&&off(u,w)))return [];
  return rows(sh('Candidates',CH)).map(r=>{while(r.length<CH.length)r.push('');return r;}).filter(r=>hide.indexOf(r[0])<0&&r[1]==u&&(w===''||r[3]=='চেয়ারম্যান'||wl(r[2]).indexOf(String(w))>=0)
    &&(r[3]=='চেয়ারম্যান'||wl(r[2]).some(x=>!off(u,x))));}
function saveCand(o){if(o.post===FEM){const ws=wl(o.w).filter((x,i,a)=>x&&a.indexOf(x)==i);if(ws.length!==3)throw new Error('মহিলা মেম্বারের জন্য ঠিক ৩টি ওয়ার্ড বাছুন');o.w=ws.join('|');}
  if(o.post==='মেম্বার')mustOn(o.u,o.w);else mustOn(o.u);
  const s=sh('Candidates',CH);if(s.getLastColumn()<CH.length)s.getRange(1,1,1,CH.length).setValues([CH]);
  const row=[o.id||Utilities.getUuid(),o.u,o.w,o.post,o.no,o.name,o.symbol,o.photo||'',o.symImg||'',String(o.center||'')];
  const v=s.getDataRange().getValues();const i=v.findIndex((r,k)=>k>0&&r[0]==o.id);
  const n=i>0?i+1:s.getLastRow()+1;s.getRange(n,1,1,CH.length).setNumberFormat('@').setValues([row]);return row[0];}
function delCand(id){const s=sh('Candidates',CH);const v=s.getDataRange().getValues();const i=v.findIndex((r,k)=>k>0&&r[0]==id);if(i>0)s.deleteRow(i+1);}
function delWard(u,w){mustOn(u,w);const s=sh('Voters',VH);const keep=vrows().filter(r=>!(r[0]==u&&r[1]==w));
  s.clearContents();s.getRange(1,1,1,VH.length).setValues([VH]);if(keep.length)s.getRange(2,1,keep.length,VH.length).setNumberFormat('@').setValues(keep);
  const c=sh('Candidates',CH);const v=c.getDataRange().getValues();for(let i=v.length-1;i>0;i--)if(v[i][1]==u&&v[i][3]=='মেম্বার'&&v[i][2]==w)c.deleteRow(i+1);return true;}
const UH=['ইউনিয়ন','ওয়ার্ড'];
function getUnions(){const off=offFn();return rows(sh('Unions',UH)).filter(r=>!off(r[0],r[1]));}
function addUnion(u,ws){ws.forEach(w=>mustOn(u,w));const s=sh('Unions',UH);const ex=rows(s).map(r=>r[0]+'|'+r[1]);const add=ws.filter((w,i)=>w&&ws.indexOf(w)==i&&!ex.includes(u+'|'+w)).map(w=>[u,w]);
  if(add.length)s.getRange(s.getLastRow()+1,1,add.length,2).setNumberFormat('@').setValues(add);return add.length;}
function delUnionWard(u,w){const off=offFn();const s=sh('Unions',UH);const v=s.getDataRange().getValues();for(let i=v.length-1;i>0;i--)if(v[i][0]==u&&(w===''||v[i][1]==w)&&!off(String(v[i][0]),String(v[i][1])))s.deleteRow(i+1);}
// প্রার্থীদের ইউনিয়ন ও ওয়ার্ডের নাম একবারে বদলানো
function renameCands(u,nu,map){const s=sh('Candidates',CH),n=s.getLastRow();if(n<2)return;
  const g=s.getRange(2,2,n-1,3),v=g.getValues();let ch=0;
  v.forEach(r=>{if(String(r[0])!=u)return;const old=String(r[1]),nx=wl(old).map(x=>map.hasOwnProperty(x)?map[x]:x).join('|');
    if(nx!==old||u!==nu){r[0]=nu;r[1]=nx;ch=1;}});
  if(ch)g.setNumberFormat('@').setValues(v);}
function renameWard(u,w,nu,nw,noCand){mustOn(u,w);mustOn(nu,nw);
  if(!noCand){
    if(u===nu){const m={};m[w]=nw;renameCands(u,nu,m);}
    else{const s=sh('Candidates',CH),n=s.getLastRow();if(n>1){const g=s.getRange(2,2,n-1,2),v=g.getValues();let ch=0;
      v.forEach(r=>{if(String(r[0])==u&&String(r[1])==w){r[0]=nu;r[1]=nw;ch=1;}});if(ch)g.setNumberFormat('@').setValues(v);}}}
  [['Voters',VH,0],['Unions',UH,0]].forEach(a=>{const s=sh(a[0],a[1]);const n=s.getLastRow();if(n<2)return;
  const g=s.getRange(2,a[2]+1,n-1,2),v=g.getValues();let ch=0;v.forEach(r=>{if(String(r[0])==u&&String(r[1])==w){r[0]=nu;r[1]=nw;ch=1;}});if(ch)g.setNumberFormat('@').setValues(v);});}
// তালিকায় দেখানো ভোটারদের ভোটার এলাকা একসাথে বসায়
function setArea(u,w,area,keys){mustOn(u,w);const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const s=sh('Voters',VH),v=s.getDataRange().getValues().map(r=>r.map(String)),set={};keys.forEach(k=>set[k]=1);let n=0;
    const col=v.map((r,i)=>{if(i&&r[0]==u&&r[1]==w&&set[[r[2],r[3],r[4]].join('|')]){n++;return[area];}return[r[13]||''];});
    col[0]=['ভোটার এলাকা'];s.getRange(1,14,col.length,1).setValues(col);return n;
  }finally{lock.releaseLock();}}
function updateVoter(u,w,vn,o){mustOn(u,w);const s=sh('Voters',VH),v=s.getDataRange().getValues();
  for(let i=1;i<v.length;i++)if(v[i][0]==u&&v[i][1]==w&&v[i][4]==vn){o.addr=cad(o.addr);const p=String(o.addr||'').split(',').map(t=>t.trim());
    s.getRange(i+1,1,1,VH.length).setNumberFormat('@').setValues([[u,w,o.ser,o.name,o.vn,o.father,o.mother,o.job,o.dob,o.addr,p[0]||'',p.slice(1,-3).join(', '),String(o.gender||''),String(o.area||'')]]);return true;}return false;}
function addVoter(u,w,o){mustOn(u,w);const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const s=sh('Voters',VH);if(rows(s).some(r=>r[0]==u&&r[1]==w&&r[4]==o.vn))return false;
    o.addr=cad(o.addr);const p=String(o.addr||'').split(',').map(t=>t.trim());
    s.getRange(s.getLastRow()+1,1,1,VH.length).setNumberFormat('@').setValues([[u,w,o.ser,o.name,o.vn,o.father,o.mother,o.job,o.dob,o.addr,p[0]||'',p.slice(1,-3).join(', '),String(o.gender||''),String(o.area||'')]]);return true;}
  finally{lock.releaseLock();}}
function delVoter(u,w,vn){mustOn(u,w);const s=sh('Voters',VH),v=s.getDataRange().getValues();
  for(let i=v.length-1;i>0;i--)if(v[i][0]==u&&v[i][1]==w&&v[i][4]==vn){s.deleteRow(i+1);return true;}return false;}
function saveUnion(old,nu,ws){ws.forEach(w=>mustOn(nu,w));
  if(old&&old!==nu&&offList().some(k=>k.indexOf(old+'|')===0))throw new Error('এই ইউনিয়নে বন্ধ করা ওয়ার্ড আছে, তাই নাম বদলানো যাবে না। ডেভেলপারকে জানান');
  if(!old){addUnion(nu,ws);return true;}
  const olds=getUnions().filter(r=>r[0]==old).map(r=>r[1]),m=Math.min(olds.length,ws.length),ch=i=>olds[i]!=ws[i]||old!=nu;
  for(let i=0;i<m;i++)if(ch(i))renameWard(old,olds[i],nu,'§'+i,true);
  for(let i=0;i<m;i++)if(ch(i))renameWard(nu,'§'+i,nu,ws[i],true);
  const map={};for(let i=0;i<m;i++)map[olds[i]]=ws[i];renameCands(old,nu,map);
  for(let i=m;i<olds.length;i++)delUnionWard(old,olds[i]);
  if(ws.length>m)addUnion(nu,ws.slice(m));return true;}
