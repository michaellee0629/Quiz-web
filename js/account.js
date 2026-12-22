"use strict";
/* ============ 帳號：登入、登出、身分；管理員從檔案匯入 ============ */

const ROLE_NAME={admin:'管理員',reader:'成員'};
/* 頭像：Google 等帳號的大頭照 → Gravatar（用 email 設定的頭像）→ 名字第一個字 */
const AV={url:'',bad:false};
async function initAvatar(){
  if(!S.uid)return;const md=(ME.user&&ME.user.user_metadata)||{};
  if(md.avatar_url||md.picture){AV.url=md.avatar_url||md.picture;}
  else if(S.email&&crypto.subtle){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(S.email.trim().toLowerCase()));
    AV.url='https://gravatar.com/avatar/'+[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')+'?s=160&d=404';}
  renderAcct();
}
function avName(){const md=(ME.user&&ME.user.user_metadata)||{};return md.full_name||md.name||(S.email||'').split('@')[0];}
function avHTML(){const n=avName(),ch=(Array.from(n)[0]||'?').toUpperCase();
  return `<span class="av" aria-hidden="true">${esc(ch)}${AV.url&&!AV.bad?`<img alt="" src="${esc(AV.url)}" referrerpolicy="no-referrer" data-av>`:''}</span>`;}
function wireAv(root){(root||document).querySelectorAll('img[data-av]').forEach(im=>{im.removeAttribute('data-av');
  const bad=()=>{AV.bad=true;im.remove();};if(im.complete&&!im.naturalWidth)bad();else im.addEventListener('error',bad,{once:true});});}
function renderAcct(){const b=$('#acctbtn');if(!b)return;
  if(!S.uid){b.textContent='登入';b.title='登入';b.classList.remove('on','has-av');return;}
  b.innerHTML=avHTML()+`<span>${esc(avName())}</span>`;b.title=S.email;b.classList.add('on','has-av');wireAv(b);}

function openAcct(){
  if(!S.uid){
    openModal(`<div class="mhead"><h2>登入</h2><button class="btn sm ghost" data-act="close">✕</button></div>
    <button class="btn pri" data-act="acct-google" style="width:100%;justify-content:center;gap:10px;margin-top:4px"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>用 Google 帳號登入</button>
    <p class="small muted" style="text-align:center;margin:14px 0 4px">或用 email 收登入信</p>
    <p class="small muted">輸入你的 email，會收到一封登入信。點信裡的連結就會回到這裡並完成登入，不用設密碼。</p>
    <div class="field" style="margin-top:12px"><label>Email</label><input type="email" id="acct-email" autocomplete="email" placeholder="you@example.com"></div>
    <div class="row-btns" style="justify-content:flex-end"><button class="btn pri" data-act="acct-send">寄登入連結</button></div>
    <p id="acct-msg" class="small" style="margin-top:10px"></p>
    <p class="small muted" style="margin-top:14px">沒登入也可以做公開題目。登入後才能保存筆記、收藏和作答紀錄；鎖定的題目只有成員看得到。</p>`,'sm');
    const i=$('#acct-email');if(i){i.focus();i.onkeydown=e=>{if(e.key==='Enter')sendLink();};}
    return;
  }
  const role=S.role?`<span class="acct-role">${esc(ROLE_NAME[S.role]||S.role)}</span>`:'';
  openModal(`<div class="mhead"><h2>帳號</h2><button class="btn sm ghost" data-act="close">✕</button></div>
  <div class="acct-head">${avHTML()}<div><b>${esc(avName())}</b>${role}<div class="small muted">${esc(S.email)}</div></div></div>
  <p class="small muted">頭像來自 <a href="https://gravatar.com" target="_blank" rel="noopener">Gravatar</a>：用這個 email 到 Gravatar 設定大頭照，這裡就會顯示；沒設定就顯示名字的第一個字。</p>
  <p class="small muted">${S.role?'你看得到所有題目，包括鎖定題。':'你看得到公開題目。若需要看鎖定題，請題庫管理者把這個 email 加為成員，之後重新整理即可。'}</p>
  <div class="row-btns" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-act="acct-out">登出</button></div>
  ${S.canEdit?`<hr style="margin:18px 0;border:0;border-top:1px solid var(--line)">
  <h3 style="margin:0 0 6px">成員</h3>
  <p class="small muted">成員登入後看得到鎖定題；管理員還可以改題目、管理成員。對方要用這裡填的 email 登入，加入後重新整理網頁就生效。</p>
  <div class="row-btns" style="flex-wrap:wrap;gap:6px;margin-top:8px"><input type="email" id="mem-email" placeholder="email" style="flex:1;min-width:12em"><select id="mem-role"><option value="reader">成員</option><option value="admin">管理員</option></select><button class="btn pri" data-act="mem-add">加入</button></div>
  <div id="mem-list" class="small" style="margin-top:10px">載入中…</div>
  <hr style="margin:18px 0;border:0;border-top:1px solid var(--line)">
  <h3 style="margin:0 0 6px">給 Claude 的題庫資料</h3>
  <p class="small muted">Claude 匯入新題目或重新分類前需要這個檔案（全部題目的文字與標籤，不含圖片與筆記）。檔案裡有鎖定題，只交給 Claude，不要放到 GitHub。</p>
  <div class="row-btns"><button class="btn" data-act="qb-export">下載題庫資料</button></div>
  <hr style="margin:18px 0;border:0;border-top:1px solid var(--line)">
  <h3 style="margin:0 0 6px">從檔案匯入</h3>
  <p class="small muted">選「完整備份」的 zip，或題目包（.json，或含 questions.json 與 images/ 的 .zip）。題目沒寫公開或鎖定的，依出處自動決定。重複匯入同一個檔案是安全的。匯入時請保持頁面開著。</p>
  <div class="row-btns"><label class="btn pri" style="cursor:pointer">選擇檔案<input type="file" id="imp-file" accept=".zip,.json,application/zip,application/json" hidden></label></div>
  <p id="imp-msg" class="small" style="margin-top:10px"></p><div id="imp-log" class="imp-log" hidden></div>
`:''}`,'sm');
  wireAv($('#modal'));
  if(S.canEdit)loadMembers();
  const f=$('#imp-file');if(f)f.onchange=()=>{if(f.files[0])importFile(f.files[0]);f.value='';};
}
async function sendLink(){
  const i=$('#acct-email'),m=$('#acct-msg');if(!i)return;const email=i.value.trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){m.textContent='請輸入正確的 email。';return;}
  m.textContent='寄送中…';
  try{await sendLoginLink(email);m.textContent=`已寄出登入信到 ${email}，請到信箱點連結（可能在垃圾郵件裡）。在同一台裝置上點最順。`;}
  catch(e){const t=String(e&&e.message||e);m.textContent=/rate|seconds|too many/i.test(t)?'寄太多次了，請過幾分鐘再試。':'寄送失敗：'+t;}
}

/* ----- 管理員：成員 ----- */
async function loadMembers(){const el=$('#mem-list');if(!el)return;
  const {data,error}=await SB.from('members').select('email,role').order('email');
  if(error){el.textContent='讀取失敗：'+error.message;return;}
  el.innerHTML=data.length?data.map(m=>`<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--line)"><span style="flex:1;overflow:hidden;text-overflow:ellipsis">${esc(m.email)}</span><span class="acct-role" style="margin:0">${esc(ROLE_NAME[m.role]||m.role)}</span>${m.email===S.email?'<span class="muted">（你）</span>':`<button class="btn sm ghost" data-act="mem-del" data-email="${esc(m.email)}">移除</button>`}</div>`).join(''):'<span class="muted">還沒有成員</span>';}
async function addMember(){const i=$('#mem-email'),email=(i&&i.value||'').trim().toLowerCase(),role=($('#mem-role')||{}).value||'reader';
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){toast('請輸入正確的 email');return;}
  const {error}=await SB.from('members').upsert({email,role});
  if(error){toast('加入失敗：'+error.message);return;}
  i.value='';toast(`已把 ${email} 設為${ROLE_NAME[role]}`);loadMembers();}
async function removeMember(email){
  if(!await ask(`把 ${email} 移出成員？對方之後就看不到鎖定題了。`,'移除'))return;
  const {error}=await SB.from('members').delete().eq('email',email);
  if(error){toast('移除失敗：'+error.message);return;}toast('已移除');loadMembers();}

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
            const buf=await f.async('arraybuffer'),blob=new Blob([buf],{type:IMG_TYPE[ext]||'application/octet-stream'});
            const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(b=>b.toString(16).padStart(2,'0')).join('');
            const path=folder+'/'+h.slice(0,24)+'.'+ext;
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
    case 'acct-google':{const {error}=await SB.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});
      if(error){const m=$('#acct-msg');if(m)m.textContent=/not enabled|provider/i.test(error.message)?'Google 登入還沒啟用，請先用 email 登入。':'Google 登入失敗：'+error.message;}break;}
    case 'acct-out':if(await ask('要登出嗎？這台裝置上的題目快取也會一起清掉。','登出'))signOut();break;
    case 'qb-export':{if(!S.bodies){toast('題目還在下載，請稍候');break;}
      const out=[...S.questions.values()].sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)||a.id.localeCompare(b.id)).map(q=>({id:q.id,...qData(q)}));
      const d=new Date(),ds=`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
      saveBlob(`qbank-export-${ds}.json`,new Blob([JSON.stringify({exportedAt:d.toISOString(),count:out.length,questions:out})],{type:'application/json'}));
      toast(`已下載 ${out.length} 題`);break;}
    case 'mem-add':addMember();break;
    case 'mem-del':removeMember(el.dataset.email);break;
    case 'hidebanner':S.hideBanner=true;render();break;
    case 'bpub':{const v=el.dataset.v==='1',ids=[...S.bank.sel].filter(id=>{const q=S.questions.get(id);return q&&q.pub!==v;});
      if(!ids.length){toast(v?'選取的題目都已經是公開':'選取的題目都已經是鎖定');break;}
      if(!await ask(`把 ${ids.length} 題設為${v?'公開（所有人都看得到）':'鎖定（只有成員看得到）'}？`,v?'設為公開':'設為鎖定'))break;
      toast('處理中…');const r=await runPool(ids,id=>saveQuestion({...S.questions.get(id),pub:v}));
      toast(`已更新 ${r.ok} 題`+(r.fail?`，${r.fail} 題失敗`:''));render();break;}
    case 'ed-pub':if(S.ed){syncEd();S.ed.pub=el.dataset.v==='1';renderEditor();}break;
  }
});
