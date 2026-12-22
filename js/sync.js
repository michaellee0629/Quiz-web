"use strict";
/* ============ 題目包、啟動 ============
 *
 * 資料放在哪裡：見 supa.js 開頭。
 *
 * 題目包（JSON 陣列，每個元素一題；管理員在「帳號 → 從檔案匯入」選檔案匯入）
 *   {id, ...題目欄位}                        新增或整題覆蓋（可加 pub:true/false 指定公開或鎖定）
 *   {id, op:'patch',  data:{欄位:值}}         只改部分欄位（例如 data:{pub:false} 把題目鎖起來）
 *   {id, op:'retag',  removePrefix, add:[]}   刪掉某前綴底下的標籤，再加上新標籤
 *   {id, op:'rename', map:{舊標籤:新標籤}}    標籤改名（子層一起改）
 *   {id, op:'delete', withNote}              刪除題目（withNote：一併刪掉自己的筆記）
 *   {id, op:'note',   note, force}           寫入自己的筆記
 */

/* ----- 標籤設定 ----- */
async function loadTagConfig(){
  try{const r=await fetch('tags.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const d=await r.json();
    setTagGroups({domains:d.groups});setTagOrder(d.order);setTagNames({names:d.names});scheduleRender();}catch(e){}
}

/* ----- 題目包：寫入 ----- */
const ID_OK=/^[A-Za-z0-9_\-.~:@+]{1,200}$/;
function retagged(cur,r){
  const old=(Array.isArray(cur.tags)?cur.tags:[]).filter(x=>typeof x==='string');
  let tags;
  if(r.op==='rename'){const mp=r.map&&typeof r.map==='object'?r.map:{};
    tags=old.map(x=>{for(const k in mp){if(typeof mp[k]!=='string')continue;if(x===k)return mp[k];if(x.startsWith(k+'/'))return mp[k]+x.slice(k.length);}return x;});}
  else{const pre=typeof r.removePrefix==='string'?r.removePrefix:'';
    tags=old.filter(x=>!(pre&&x.startsWith(pre))).concat((Array.isArray(r.add)?r.add:[]).filter(x=>typeof x==='string'));}
  return uniq(tags.map(normTag).filter(Boolean));
}
/* 回傳 true＝已寫入；false＝目標題目不存在而略過 */
async function applyOp(db,r){
  if(r.op==='note'||r.op==='delete'){await userOp(db,r);return true;}
  const ref=db.doc('questions/'+r.id);
  if(r.op==='patch'||r.op==='retag'||r.op==='rename'){
    const sn=await ref.get();if(!sn.exists)return false;
    if(r.op==='patch'){if(!r.data||typeof r.data!=='object')return false;await ref.update(r.data);return true;}
    await ref.update({tags:retagged(sn.data()||{},r)});return true;
  }
  await ref.set(qData(normQ(r.id,r)));return true;
}
async function userOp(db,r){
  if(!S.uid)throw{code:'invalid_argument',message:'未登入'};const ref=db.doc('data/users/'+S.uid+'/'+r.id);
  if(r.op==='note'){const sn=await ref.get();const cur=sn.exists?(sn.data()||{}):{};if(String(cur.note||'').trim()&&cur.note!==r.note&&!r.force)return;const m={...cur,note:String(r.note||''),at:Date.now()};await ref.set(m);S.mine.set(r.id,m);}
  else if(r.op==='delete'){await db.doc('questions/'+r.id).delete();dropQ(r.id);idbSave([],[r.id]);invalidate();if(r.withNote){try{await ref.delete();}catch(e){}S.mine.delete(r.id);}}
}

/* ----- 題目包：讀回比對（回傳 true，或說明哪裡不符的字串） ----- */
const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,kk)=>(o[kk]=x[kk],o),{}):x);
async function checkOp(db,r){
  if(r.op==='note'){const sn=await db.doc('data/users/'+S.uid+'/'+r.id).get();if(!sn.exists)return 'note-missing';const n=(sn.data()||{}).note;return n===r.note||String(n||'').trim()?true:'note-diff';}
  const sn=await db.doc('questions/'+r.id).get();
  if(r.op==='delete')return sn.exists?'still-exists':true;
  if(!sn.exists)return 'missing';
  const cur=sn.data()||{};
  if(r.op==='retag'||r.op==='rename'){const tags=Array.isArray(cur.tags)?cur.tags:[];
    if(r.op==='retag'){const add=(Array.isArray(r.add)?r.add:[]).map(normTag);const pre=typeof r.removePrefix==='string'?r.removePrefix:'';
      if(add.some(t=>!tags.includes(t)))return 'tags-missing';
      if(pre&&tags.some(t=>t.startsWith(pre)&&!add.includes(t)))return 'old-tags-left';return true;}
    const mp=r.map&&typeof r.map==='object'?r.map:{};return tags.some(t=>Object.keys(mp).some(k=>t===k||t.startsWith(k+'/')))?'old-tags-left':true;}
  const want=r.op==='patch'?r.data:qData(normQ(r.id,r));
  const diff=Object.keys(want).filter(k=>canon(want[k])!==canon(cur[k]));return diff.length?diff.join(','):true;
}

/* ----- 題目包：執行（管理員選檔案匯入時呼叫） ----- */
async function withRetry(fn){
  for(let t=0;t<6;t++){try{return await fn();}catch(e){if(e&&(e.code==='resource_exhausted'||e.code==='unavailable')){await sleep(1500*(t+1));continue;}dbErr(e);return null;}}
  return null;
}
async function runPack(arr,title,onMsg){
  const ops=arr.filter(r=>r&&typeof r.id==='string'&&ID_OK.test(r.id));
  S.importing={title,done:0,total:ops.length};renderStatus();
  let ok=0,skipped=0;
  try{
    for(let i=0;i<ops.length;i++){
      if(ops[i].images&&!ops[i].op){const q=normQ(ops[i].id,ops[i]);try{await fixImgFolders(q);ops[i]={...ops[i],images:q.images};}catch(e){}}
      const res=await withRetry(()=>applyOp(S.db,ops[i]));if(res===true)ok++;else if(res===false)skipped++;
      S.importing.done=i+1;if(i%10===0){renderStatus();onMsg&&onMsg(`寫入 ${i+1}／${ops.length}`);}
    }
    let verified=0;const bad=[];
    for(let i=0;i<ops.length;i++){const r=ops[i];try{const c=await checkOp(S.db,r);if(c===true)verified++;else bad.push(r.id+':'+c);}catch(e){bad.push(r.id+':readfail');}
      if(i%20===0)onMsg&&onMsg(`讀回比對 ${i+1}／${ops.length}`);}
    try{await fetchIds(S.db,ops.filter(r=>r.op!=='note').map(r=>r.id));}catch(e){}
    scheduleRender();
    return {ok,skipped,total:arr.length,checked:ops.length,verified,mismatch:bad};
  }finally{S.importing=null;renderStatus();}
}

/* ----- 個人資料：筆記、收藏、錯題本、作答紀錄 ----- */
async function loadMyData(){
  const ht=setTimeout(()=>{if(!S.histLoaded){S.histLoaded=true;scheduleRender();}},10000);
  try{
    const rows=await sbAll(()=>SB.from('user_data').select('key,data').eq('user_id',S.uid).order('key'));
    const hist=[];
    for(const r of rows){const d=r.data||{};
      if(r.key.startsWith('_h/s/'))hist.push({id:r.key.slice(5),...d});
      else{const w=wq.get('data/users/'+S.uid+'/'+r.key);if(w&&(w.running||w.data))continue;S.mine.set(r.key,{...d});}}
    const keep=S.history.filter(h=>{const w=wq.get(histPath(h.id));return w&&(w.running||w.data);});
    S.history=[...keep,...hist.filter(h=>!keep.some(k=>k.id===h.id))].sort((a,b)=>(b.at||0)-(a.at||0));
  }catch(e){toast('個人資料載入失敗，請重新整理');}
  clearTimeout(ht);S.histLoaded=true;_stats=null;scheduleRender();
}

/* ----- 啟動 ----- */
function edPub(){const E=S.ed;if(!E)return true;return E.pub===null||E.pub===undefined?autoPub(splitTags(E.tags)):E.pub;}
async function boot(){
  render();
  loadTagConfig();
  try{await loadMe();}catch(e){}
  S.db=DB;S.user=ME.user;S.uid=ME.user?ME.user.id:null;S.email=ME.email;S.role=ME.role;S.books=ME.books;S.canEdit=ME.role==='admin';
  S.assets={upload:async f=>({id:await uploadImg(f,edPub())})};
  watchAuth();
  initAvatar();
  if(!S.uid)S.histLoaded=true;
  render();
  loadQuestions(DB);
  if(S.uid)loadMyData();
}
boot();
