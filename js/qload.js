"use strict";
/* ============ 題目載入：Supabase＋瀏覽器快取 ============
 *
 *   1. 讀過的題目存在這台裝置的瀏覽器裡（IndexedDB），下次開頁直接拿來用。
 *   2. 開頁先問資料庫兩件小事：題目總數、最後一次更新時間（合稱 head）。
 *      和上次一樣 → 一題都不用下載。
 *      不一樣 → 只抓「每題的 id＋更新時間」清單，下載有變的題目、刪掉已經不在的題目。
 *   3. 這台裝置第一次開：分頁下載全部看得到的題目。
 *
 * 看得到哪些題目由資料庫的 RLS 決定：沒登入只拿得到公開題，成員才拿得到鎖定題。
 * 快取會記住是「誰」（帳號＋身分）存的，換人或身分改變就整個清掉重抓，
 * 鎖定題不會留給下一個在這台電腦上用的人。
 */
const QL={idb:null,build:'',h:new Map(),u:new Map(),fullP:null,who:'',head:''};
const QCOLS='id,data,is_public,updated_at';

function fnv(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(36);}
function qHash(q){return fnv(canon(q));}
function dataBuild(){const ids=[...QL.h.keys()].sort();let s='';for(const id of ids)s+=id+':'+QL.h.get(id)+'|';return ids.length+'-'+fnv(s);}
function hasStubs(){return false;}
function rowQ(r){return normQ(r.id,{...(r.data||{}),pub:r.is_public});}

/* ----- 瀏覽器快取（IndexedDB）：任何一步失敗就當作沒有快取 ----- */
function idbOpen(){return new Promise(res=>{let done=false;const fin=v=>{if(!done){done=true;res(v);}};
  try{const r=indexedDB.open('qb-supa',1);
    r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('q'))d.createObjectStore('q');if(!d.objectStoreNames.contains('m'))d.createObjectStore('m');};
    r.onsuccess=()=>fin(r.result);r.onerror=()=>fin(null);r.onblocked=()=>fin(null);setTimeout(()=>fin(null),3000);}catch(e){fin(null);}});}
function idbReq(r){return new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
function idbDone(t){return new Promise((res,rej)=>{t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error);});}
async function idbLoad(){const d=QL.idb;if(!d)return null;
  try{const t=d.transaction(['q','m'],'readonly'),m=t.objectStore('m');
    const [keys,vals,who,head]=await Promise.all([idbReq(t.objectStore('q').getAllKeys()),idbReq(t.objectStore('q').getAll()),idbReq(m.get('who')),idbReq(m.get('head'))]);
    const map=new Map();keys.forEach((k,i)=>{const v=vals[i];if(v&&v.q&&typeof v.u==='string')map.set(k,v);});return {map,who:who||'',head:head||''};}catch(e){return null;}}
async function idbSave(puts,dels,clear){const d=QL.idb;if(!d)return;
  try{const t=d.transaction(['q','m'],'readwrite');const s=t.objectStore('q');
    if(clear)s.clear();for(const id of puts||[]){const q=S.questions.get(id);if(q&&QL.u.has(id))s.put({q,u:QL.u.get(id)},id);}for(const id of dels||[])s.delete(id);
    t.objectStore('m').put(QL.who,'who');t.objectStore('m').put(QL.head,'head');await idbDone(t);}catch(e){}}
async function idbWipe(){const d=QL.idb||await idbOpen();if(!d)return;
  try{const t=d.transaction(['q','m'],'readwrite');t.objectStore('q').clear();t.objectStore('m').clear();await idbDone(t);}catch(e){}}

/* ----- 下載 ----- */
function setBody(id,q,u){S.questions.set(id,q);QL.h.set(id,qHash(q));if(u)QL.u.set(id,u);}
function dropQ(id){S.questions.delete(id);QL.h.delete(id);QL.u.delete(id);}
/* 全部重抓一次（這台裝置第一次開，或變動太多） */
function fullLoad(){
  if(QL.fullP)return QL.fullP;
  QL.fullP=(async()=>{
    const {count,error}=await SB.from('questions').select('id',{count:'exact',head:true});if(error)throw sbErr(error);
    const pages=Math.ceil((count||0)/1000),m=new Map(),h=new Map(),u=new Map();let next=0,got=0;
    if(!S.questions.size)S.bodies=false;S.dl={got:0,total:count||0};renderStatus();
    const work=async()=>{while(next<pages){const p=next++;
      let res;for(let t=0;t<3;t++){res=await SB.from('questions').select(QCOLS).order('id').range(p*1000,p*1000+999);if(!res.error)break;await sleep(800*(t+1));}
      if(res.error)throw sbErr(res.error);
      for(const r of res.data){const q=rowQ(r);m.set(r.id,q);h.set(r.id,qHash(q));u.set(r.id,r.updated_at);}
      got+=res.data.length;S.dl={got,total:count||0};renderStatus();}};
    await Promise.all(Array.from({length:Math.min(4,pages)},work));
    S.questions=m;QL.h=h;QL.u=u;S.bodies=true;S.dl=null;QL.build=dataBuild();invalidate();scheduleRender();
    await idbSave([...m.keys()],[],true);
  })().finally(()=>{QL.fullP=null;});
  return QL.fullP;
}
/* 只抓指定的題目；資料庫裡沒有（或看不到）的就從手上刪掉 */
async function fetchIds(_db,ids){
  ids=uniq(ids);const seen=new Set();
  for(let i=0;i<ids.length;i+=100){const part=ids.slice(i,i+100);
    const {data,error}=await SB.from('questions').select(QCOLS).in('id',part);if(error)throw sbErr(error);
    for(const r of data){setBody(r.id,rowQ(r),r.updated_at);seen.add(r.id);}}
  const gone=ids.filter(id=>!seen.has(id));gone.forEach(dropQ);
  QL.build=dataBuild();invalidate();
  await idbSave([...seen],gone);
}
async function ensureBodies(){}
function scheduleIndex(){}

/* ----- 開頁 ----- */
async function readHead(){
  const [a,b]=await Promise.all([SB.from('questions').select('id',{count:'exact',head:true}),
    SB.from('questions').select('updated_at').order('updated_at',{ascending:false}).limit(1)]);
  if(a.error)throw sbErr(a.error);if(b.error)throw sbErr(b.error);
  return (a.count||0)+'@'+(((b.data||[])[0]||{}).updated_at||'');
}
function loadDone(){S.loaded=true;if(S.status!=='err')S.status='ok';renderStatus();scheduleRender();}
async function syncQuestions(){
  const head=await readHead();
  if(S.questions.size&&head===QL.head)return;
  if(!S.questions.size){await fullLoad();QL.head=head;await idbSave([],[]);return;}
  const rows=await sbAll(()=>SB.from('questions').select('id,updated_at').order('id'));
  const live=new Set(),need=[];
  for(const r of rows){live.add(r.id);if(!S.questions.has(r.id)||QL.u.get(r.id)!==r.updated_at)need.push(r.id);}
  const gone=[...S.questions.keys()].filter(id=>!live.has(id));
  if(need.length>3000){await fullLoad();}
  else{gone.forEach(dropQ);if(need.length)await fetchIds(null,need);else{QL.build=dataBuild();invalidate();}if(gone.length)await idbSave([],gone);}
  QL.head=head;await idbSave([],[]);scheduleRender();
}
async function loadQuestions(){
  const timer=setTimeout(()=>{if(!S.loaded){S.status='slow';renderStatus();}},10000);
  QL.idb=await idbOpen();QL.who=(S.uid||'anon')+':'+(S.role||'')+(S.role==='partial'?':'+fnv((S.books||[]).join('|')):'');
  const c=await idbLoad();
  if(c&&c.who!==QL.who){await idbWipe();}
  else if(c&&c.map.size&&!S.questions.size){
    const m=new Map();QL.h=new Map();QL.u=new Map();
    for(const [id,v] of c.map){m.set(id,v.q);QL.h.set(id,qHash(v.q));QL.u.set(id,v.u);}
    S.questions=m;S.bodies=true;S.loaded=true;QL.head=c.head;QL.build=dataBuild();clearTimeout(timer);invalidate();scheduleRender();}
  try{await syncQuestions();}catch(e){S.status='err';}
  clearTimeout(timer);loadDone();
}
