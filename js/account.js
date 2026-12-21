"use strict";
/* ============ 帳號：登入、登出、身分；管理員從檔案匯入 ============ */

const ROLE_NAME={admin:'管理員',reader:'可看鎖定題'};
function renderAcct(){const b=$('#acctbtn');if(!b)return;
  b.textContent=S.uid?(S.email||'帳號').split('@')[0]:'登入';b.title=S.uid?S.email:'登入';b.classList.toggle('on',!!S.uid);}

function openAcct(){
  if(!S.uid){
    openModal(`<div class="mhead"><h2>登入</h2><button class="btn sm ghost" data-act="close">✕</button></div>
    <p class="small muted" style="margin-top:-6px">輸入你的 email，會收到一封登入信。點信裡的連結就會回到這裡並完成登入，不用設密碼。</p>
    <div class="field" style="margin-top:12px"><label>Email</label><input type="email" id="acct-email" autocomplete="email" placeholder="you@example.com"></div>
    <div class="row-btns" style="justify-content:flex-end"><button class="btn pri" data-act="acct-send">寄登入連結</button></div>
    <p id="acct-msg" class="small" style="margin-top:10px"></p>
    <p class="small muted" style="margin-top:14px">沒登入也可以做公開題目。登入後才能保存筆記、收藏和作答紀錄；鎖定的題目只有題庫管理者加進白名單的帳號看得到。</p>`,'sm');
    const i=$('#acct-email');if(i){i.focus();i.onkeydown=e=>{if(e.key==='Enter')sendLink();};}
    return;
  }
  const role=S.role?`<span class="acct-role">${esc(ROLE_NAME[S.role]||S.role)}</span>`:'';
  openModal(`<div class="mhead"><h2>帳號</h2><button class="btn sm ghost" data-act="close">✕</button></div>
  <p><b>${esc(S.email)}</b>${role}</p>
  <p class="small muted">${S.role?'你看得到所有題目，包括鎖定題。':'你看得到公開題目。若需要看鎖定題，請題庫管理者把這個 email 加進白名單，之後重新整理即可。'}</p>
  <div class="row-btns" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-act="acct-out">登出</button></div>
  ${S.canEdit?`<hr style="margin:18px 0;border:0;border-top:1px solid var(--line)">
  <h3 style="margin:0 0 6px">從檔案匯入</h3>
  <p class="small muted">選「完整備份」的 zip，或題目包（.json，或含 questions.json 與 images/ 的 .zip）。題目沒寫公開或鎖定的，依出處自動決定。重複匯入同一個檔案是安全的。匯入時請保持頁面開著。</p>
  <div class="row-btns"><label class="btn pri" style="cursor:pointer">選擇檔案<input type="file" id="imp-file" accept=".zip,.json,application/zip,application/json" hidden></label></div>
  <p id="imp-msg" class="small" style="margin-top:10px"></p><div id="imp-log" class="imp-log" hidden></div>
  <p class="small muted" style="margin-top:12px">白名單在 Supabase 後台的 Table Editor → members 管理：新增一列填 email（小寫），role 填 reader（可看鎖定題）或 admin。</p>`:''}`,'sm');
  const f=$('#imp-file');if(f)f.onchange=()=>{if(f.files[0])importFile(f.files[0]);f.value='';};
}
async function sendLink(){
  const i=$('#acct-email'),m=$('#acct-msg');if(!i)return;const email=i.value.trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){m.textContent='請輸入正確的 email。';return;}
  m.textContent='寄送中…';
  try{await sendLoginLink(email);m.textContent=`已寄出登入信到 ${email}，請到信箱點連結（可能在垃圾郵件裡）。在同一台裝置上點最順。`;}
  catch(e){const t=String(e&&e.message||e);m.textContent=/rate|seconds|too many/i.test(t)?'寄太多次了，請過幾分鐘再試。':'寄送失敗：'+t;}
}

/* ----- 管理員：從檔案匯入（完整備份 zip、題目包 json／zip） ----- */
function impMsg(t){const el=$('#imp-msg');if(el)el.textContent=t;}
function impLog(t){const el=$('#imp-log');if(el){el.hidden=false;el.textContent+=t+'\n';el.scrollTop=1e9;}}
async function retry(fn){let e;for(let t=0;t<4;t++){try{return await fn();}catch(x){e=x;await sleep(1000*(t+1));}}throw e;}
async function readJSON(zip,name){const f=zip.file(name);if(!f)return null;try{return JSON.parse(await f.async('string'));}catch(e){throw new Error(name+' 不是正確的 JSON');}}
async function importFile(file){
  if(S.importBusy){toast('上一個匯入還在進行中');return;}
  S.importBusy=true;impLog(`開始匯入：${file.name}`);
  try{
    let items,zip=null,notes=null,hist=null,imap={};
    if(/\.zip$/i.test(file.name)){
      impMsg('讀取壓縮檔…');await loadJSZip();zip=await JSZip.loadAsync(file);
      items=(await readJSON(zip,'questions.json'))||(await readJSON(zip,'pack.json'));
      imap=(await readJSON(zip,'image-map.json'))||{};
      notes=await readJSON(zip,'my-notes-and-wrongbook.json');hist=await readJSON(zip,'my-history.json');
    }else items=JSON.parse(await file.text());
    if(!Array.isArray(items))throw new Error('檔案裡找不到題目陣列（questions.json）');
    const sets=items.filter(r=>r&&typeof r.id==='string'&&ID_OK.test(r.id)&&!r.op);
    const ops=items.filter(r=>r&&typeof r.id==='string'&&ID_OK.test(r.id)&&r.op);
    const badN=items.length-sets.length-ops.length;if(badN)impLog(`略過 ${badN} 筆格式不對的資料`);
    for(const r of sets)if(typeof r.pub!=='boolean')r.pub=autoPub((Array.isArray(r.tags)?r.tags:[]).map(normTag));
    impLog(`題目 ${sets.length} 題（公開 ${sets.filter(r=>r.pub).length}、鎖定 ${sets.filter(r=>!r.pub).length}）${ops.length?`，其他操作 ${ops.length} 筆`:''}`);

    /* 1. 圖片：同一張圖只要有一題公開就放 pub/，否則放 lock/ */
    if(zip){
      const use=new Map();
      for(const r of sets)for(const s of (Array.isArray(r.images)?r.images:[]))if(typeof s==='string'&&!s.startsWith('data:'))use.set(s,use.get(s)||r.pub!==false);
      const files=new Map();zip.forEach((p,f)=>{if(!f.dir&&p.startsWith('images/'))files.set(p.slice(7),f);});
      const find=id=>{const m=imap[id];if(m&&m.file){const f=zip.file(m.file);if(f)return f;}
        const flat=id.replace(/\//g,'_');if(files.has(id))return files.get(id);if(files.has(flat))return files.get(flat);
        for(const [n,f] of files){const b=n.replace(/\.[a-z0-9]{2,4}$/i,'');if(b===id||b===flat)return f;}return null;};
      const newPath=new Map(),fail=[],todo=[...use.keys()],total=todo.length;let done=0;
      const work=async()=>{for(let id=todo.shift();id!==undefined;id=todo.shift()){
        const folder=use.get(id)?'pub':'lock';
        try{const f=find(id);
          if(!f){if(/^(pub|lock)\//.test(id))newPath.set(id,id);else fail.push(id);}
          else{const n=f.name.split('/').pop(),ext=((n.match(/\.([a-z0-9]{2,4})$/i)||[])[1]||'bin').toLowerCase();
            const base=id.replace(/^(pub|lock)\//,'').replace(/\.[a-z0-9]{2,4}$/i,'').replace(/[^A-Za-z0-9_\-]/g,'_');
            const path=folder+'/'+base+'.'+ext;
            const blob=new Blob([await f.async('arraybuffer')],{type:IMG_TYPE[ext]||'application/octet-stream'});
            await retry(()=>putImg(path,blob));newPath.set(id,path);}
        }catch(e){fail.push(id);}
        done++;if(done%5===0||done===total)impMsg(`上傳圖片 ${done}／${total}`);}};
      if(total){impLog(`圖片 ${total} 張，上傳中…（已經上傳過的會自動略過）`);await Promise.all([work(),work(),work(),work()]);}
      if(fail.length)impLog(`⚠ ${fail.length} 張圖片沒有上傳成功（可以再匯入一次重試）：${fail.slice(0,15).join(' ')}${fail.length>15?' …':''}`);
      for(const r of sets)if(Array.isArray(r.images))r.images=r.images.map(s=>newPath.get(s)||s);
    }

    /* 2. 題目：一次寫 200 題 */
    const rows=sets.map(r=>{const q=normQ(r.id,r);return{id:r.id,data:qData(q),is_public:q.pub!==false};});
    for(let i=0;i<rows.length;i+=200){const part=rows.slice(i,i+200);
      await retry(async()=>{const {error}=await SB.from('questions').upsert(part);if(error)throw sbErr(error);});
      impMsg(`寫入題目 ${Math.min(i+200,rows.length)}／${rows.length}`);}
    /* 讀回比對 */
    let ok=0;const bad=[];
    for(let i=0;i<rows.length;i+=200){const part=rows.slice(i,i+200);
      const {data,error}=await retry(()=>SB.from('questions').select('id,data,is_public').in('id',part.map(r=>r.id)));if(error)throw sbErr(error);
      const got=new Map(data.map(d=>[d.id,d]));
      for(const r of part){const d=got.get(r.id);if(d&&d.is_public===r.is_public&&canon(d.data)===canon(r.data))ok++;else bad.push(r.id);}
      impMsg(`讀回比對 ${Math.min(i+200,rows.length)}／${rows.length}`);}
    if(rows.length)impLog(`題目寫入並讀回確認 ${ok}／${rows.length} 題${bad.length?`，⚠ 對不上：${bad.slice(0,15).join(' ')}`:''}`);

    /* 3. 其他操作（patch、retag、rename、delete、note） */
    if(ops.length){const r=await runPack(ops,file.name,impMsg);
      impLog(`其他操作：成功 ${r.ok}、目標不存在略過 ${r.skipped}、讀回確認 ${r.verified}／${r.checked}${r.mismatch.length?`，⚠ ${r.mismatch.slice(0,10).join(' ')}`:''}`);}

    /* 4. 自己的筆記、作答紀錄（只補這裡還沒有的） */
    if(S.uid&&notes&&typeof notes==='object'){
      const nr=Object.entries(notes).filter(([k,v])=>ID_OK.test(k)&&v&&typeof v==='object'&&!S.mine.has(k)).map(([k,v])=>({user_id:S.uid,key:k,data:v}));
      for(let i=0;i<nr.length;i+=500){const part=nr.slice(i,i+500);await retry(async()=>{const {error}=await SB.from('user_data').upsert(part);if(error)throw sbErr(error);});impMsg(`寫入筆記 ${Math.min(i+500,nr.length)}／${nr.length}`);}
      impLog(`筆記、收藏、錯題本 ${nr.length} 筆`);}
    if(S.uid&&Array.isArray(hist)){
      const have=new Set(S.history.map(h=>h.id));
      const hr=hist.filter(h=>h&&typeof h.id==='string'&&ID_OK.test(h.id)&&!have.has(h.id)).map(h=>{const {id,...d}=h;return{user_id:S.uid,key:'_h/s/'+id,data:d};});
      for(let i=0;i<hr.length;i+=200){const part=hr.slice(i,i+200);await retry(async()=>{const {error}=await SB.from('user_data').upsert(part);if(error)throw sbErr(error);});impMsg(`寫入作答紀錄 ${Math.min(i+200,hr.length)}／${hr.length}`);}
      impLog(`作答紀錄 ${hr.length} 筆`);}

    impMsg('更新畫面…');
    try{await syncQuestions();}catch(e){}
    if(S.uid)await loadMyData();
    loadDone();impMsg('完成 ✓');impLog('完成。');toast('匯入完成');
  }catch(e){impMsg('匯入失敗');impLog('❌ '+((e&&e.message)||e));}
  finally{S.importBusy=false;}
}

/* ----- 事件 ----- */
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-act]');if(!el)return;
  switch(el.dataset.act){
    case 'acct':e.preventDefault();openAcct();break;
    case 'acct-send':sendLink();break;
    case 'acct-out':if(await ask('要登出嗎？這台裝置上的題目快取也會一起清掉。','登出'))signOut();break;
    case 'hidebanner':S.hideBanner=true;render();break;
    case 'bpub':{const v=el.dataset.v==='1',ids=[...S.bank.sel].filter(id=>{const q=S.questions.get(id);return q&&q.pub!==v;});
      if(!ids.length){toast(v?'選取的題目都已經是公開':'選取的題目都已經是鎖定');break;}
      if(!await ask(`把 ${ids.length} 題設為${v?'公開（所有人都看得到）':'鎖定（只有白名單看得到）'}？`,v?'設為公開':'設為鎖定'))break;
      toast('處理中…');const r=await runPool(ids,id=>saveQuestion({...S.questions.get(id),pub:v}));
      toast(`已更新 ${r.ok} 題`+(r.fail?`，${r.fail} 題失敗`:''));render();break;}
    case 'ed-pub':if(S.ed){syncEd();S.ed.pub=el.dataset.v==='1';renderEditor();}break;
  }
});
