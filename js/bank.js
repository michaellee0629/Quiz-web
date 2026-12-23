"use strict";
/* 題庫管理、題目編輯器、手動匯入（貼文字／JSON）、匯出、完整備份 */

/* ----- 題庫管理（2026-12 改版）：左邊常用檢視＋出處／科目，中間表格，右邊預覽 ----- */
Object.assign(S.bank,{view:'all',node:'',type:'',media:'',sort:'def',cur:null,open:new Set(),shut:new Set()});
const BANK_VIEWS=[['all','全部題目'],['check','待檢查'],['nosubj','沒有科目標籤'],['noted','有我的筆記'],['star','收藏'],['wrong','答錯過']];
function bankViewOK(q,v){if(v==='check')return qIssuesC(q).length>0;if(v==='nosubj')return !q.tags.some(t=>tagCat(t)==='科目');if(v==='noted')return !!(mine(q.id).note||'').trim();if(v==='star')return !!mine(q.id).star;if(v==='wrong')return st(q.id).wrong>0;return true;}
const hasTbl=q=>/\|\s*:?-{2,}/.test(q.stem+'\n'+q.explanation);
function bankList(){const B=S.bank,T=pkTrees();let L=allQs();
  if(B.node){const nd=pkNode(B.node);if(nd){const lv=new Set(pkLeaves(nd));L=L.filter(q=>{const a=T.att.get(q.id);return a&&a[nd.tab].some(id=>lv.has(id));});}}
  if(B.view!=='all')L=L.filter(q=>bankViewOK(q,B.view));
  if(B.type)L=L.filter(q=>q.type===B.type);
  if(B.media==='img')L=L.filter(q=>q.images.length);else if(B.media==='tbl')L=L.filter(hasTbl);else if(B.media==='none')L=L.filter(q=>!q.images.length&&!hasTbl(q));
  const s=B.search.trim().toLowerCase();if(s)L=L.filter(q=>(q.id+' '+q.src+' '+q.stem+' '+q.options.join(' ')+' '+q.explanation+' '+q.answerText+' '+q.tags.join(' ')+' '+(mine(q.id).note||'')).toLowerCase().includes(s));
  if(B.sort==='new')L=[...L].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  return L;}
function bankSrcText(q){const k=paperKey(q);if(k){const m=/-(\d{3})$/.exec(q.id);return paperLabel(k)+(m?` 第 ${+m[1]} 題`:'');}if(q.src)return q.src;const t=q.tags.find(t=>tagCat(t)==='出處');return t?prettyVal(t):'—';}
function bankSubjText(q){const t=q.tags.filter(t=>tagCat(t)==='科目');return t.length?t.map(x=>prettyVal(x)).join('、'):'';}
function bankNavTree(tab){const T=pkTrees(),B=S.bank;
  const under=(anc,id)=>{let x=pkNode(id);x=x&&x.par?pkNode(x.par):null;while(x){if(x.id===anc)return true;x=x.par?pkNode(x.par):null;}return false;};
  const row=(o,d)=>{const hk=o.kids.length>0,open=B.open.has(o.id)||(!!B.node&&under(o.id,B.node)&&!B.shut.has(o.id));
    return `<div class="bn-row ${B.node===o.id?'on':''}" style="--d:${d}">${hk?`<button class="bn-car ${open?'open':''}" data-act="bnopen" data-id="${esc(o.id)}" aria-expanded="${open}" aria-label="展開 ${esc(o.name)}">${IC_CHEV}</button>`:'<span class="bn-car"></span>'}<button class="bn-lab" data-act="bnode" data-id="${esc(o.id)}" ${B.node===o.id?'aria-current="true"':''}><span class="bn-nm"><span class="zh">${esc(o.name)}</span>${o.en?`<span class="en">${esc(o.en)}</span>`:''}</span><span class="bn-n">${o.n.toLocaleString()}</span></button></div>`+(hk&&open?o.kids.map(k=>row(k,d+1)).join(''):'');};
  return T.roots[tab].map(o=>row(o,0)).join('');}
function viewBank(){
  if(!S.questions.size)return PT('bank','題庫管理')+emptyBank();
  const B=S.bank,all=allQs();
  const cnt=v=>v==='all'?all.length:all.reduce((a,q)=>a+(bankViewOK(q,v)?1:0),0);
  const sel=(id,label,cur,opts)=>`<label class="bsel-l"><span class="vh">${label}</span><select id="${id}" aria-label="${label}">${opts.map(([v,t])=>`<option value="${v}" ${cur===v?'selected':''}>${t}</option>`).join('')}</select></label>`;
  return `${PT('bank','題庫管理')}
  <div class="bk-tool">
    <label class="sbox bk-search">${IC_SEARCH}<input type="search" id="bsearch" placeholder="搜尋題幹、選項、解析、筆記、題號…" value="${esc(B.search)}" aria-label="搜尋題目"></label>
    ${sel('btype','題型',B.type,[['','所有題型'],['single','單選'],['multi','多選'],['short','問答']])}
    ${sel('bmedia','圖表',B.media,[['','有沒有圖表都列'],['img','有圖片'],['tbl','有表格'],['none','沒有圖表']])}
    ${sel('bsort','排序',B.sort,[['def','依出處與題號'],['new','最新匯入的在前']])}
    <span class="spacer"></span>
    <button class="btn" data-act="export">匯出</button>${S.canEdit?`<button class="btn" data-act="backup" title="題目、圖片、標籤設定與你的筆記打包成一個 zip">完整備份</button><button class="btn" data-act="newq">新增題目</button><button class="btn pri" data-act="go" data-v="import">匯入題目</button>`:''}
  </div>
  <div class="bk-grid">
    <nav class="bk-nav" aria-label="題目分類" data-sk="bknav">
      <div class="bn-h">常用檢視</div>
      ${BANK_VIEWS.map(([v,t])=>{const n=cnt(v);if(v!=='all'&&!n&&B.view!==v)return '';return `<button class="bn-view ${B.view===v?'on':''} ${v==='check'&&n?'warn':''}" data-act="bview" data-v="${v}" ${B.view===v?'aria-current="true"':''}><span>${t}</span><span class="bn-n">${n.toLocaleString()}</span></button>`;}).join('')}
      <div class="bn-h">出處</div>${bankNavTree('src')}
      <div class="bn-h">科目</div>${bankNavTree('subj')}
    </nav>
    <div class="bk-main" id="bank-list"></div>
    <aside class="bk-pane" id="bank-pane" aria-label="題目預覽"></aside>
  </div>`;
}
function bankChips(){const B=S.bank,out=[];const chip=(act,main,attrs='')=>`<button class="chip sm on" data-act="${act}" ${attrs}>${main}<span class="x" aria-hidden="true">${IC_X}</span><span class="vh">取消</span></button>`;
  if(B.view!=='all')out.push(chip('bview',esc((BANK_VIEWS.find(x=>x[0]===B.view)||[])[1]||''),'data-v="all"'));
  if(B.node){const nd=pkNode(B.node);if(nd)out.push(chip('bnode',esc([...pkTrail(nd),nd.name].join(' › ')),`data-id="${esc(B.node)}"`));}
  if(B.search.trim())out.push(chip('bsrchclr','搜尋：'+esc(B.search.trim())));
  if(B.type)out.push(chip('bfclr',({single:'單選',multi:'多選',short:'問答'})[B.type],'data-k="type"'));
  if(B.media)out.push(chip('bfclr',({img:'有圖片',tbl:'有表格',none:'沒有圖表'})[B.media],'data-k="media"'));
  return out;}
function renderBankList(){keepSK(_renderBankList);}
function _renderBankList(){
  const el=$('#bank-list');if(!el)return;const B=S.bank;
  const list=bankList();const per=50,pages=Math.max(1,Math.ceil(list.length/per));if(B.page>=pages)B.page=pages-1;if(B.page<0)B.page=0;
  for(const id of [...B.sel])if(!S.questions.has(id))B.sel.delete(id);
  const items=list.slice(B.page*per,B.page*per+per);S.bankIds=list.map(q=>q.id);
  if(B.cur&&!S.bankIds.includes(B.cur))B.cur=null;
  const ch=bankChips();
  let h=`<div class="bk-head"><h2><b>${list.length.toLocaleString()}</b> 題</h2>${ch.length?`<div class="chips">${ch.join('')}<button class="lnk2" data-act="bclearall">全部清除</button></div>`:`<span class="hint">題庫共 ${S.questions.size.toLocaleString()} 題</span>`}</div>`;
  if(B.sel.size)h+=`<div class="batch" role="region" aria-label="批次操作"><b>已選 ${B.sel.size} 題</b><button class="btn sm" data-act="bpractice">練習這些</button>${S.canEdit?`<button class="btn sm" data-act="baddtag">加標籤</button><button class="btn sm" data-act="brmtag">移除標籤</button><button class="btn sm" data-act="bpub" data-v="1">設為公開</button><button class="btn sm" data-act="bpub" data-v="0">🔒 設為鎖定</button><button class="btn sm danger" data-act="bdel">刪除</button>`:''}<span class="spacer"></span><button class="btn sm ghost" data-act="bclr">取消選取</button></div>`;
  if(!list.length){h+=`<div class="bk-empty"><b>沒有符合的題目</b><p>換個檢視或清除篩選看看。</p>${ch.length?'<button class="btn" data-act="bclearall">清除所有篩選</button>':''}</div>`;el.innerHTML=h;renderBankPane();return;}
  h+=`<div class="tbl-wrap" data-sk="bktbl"><table class="qt"><thead><tr><th scope="col" class="c-ck"><input type="checkbox" data-act="bselall" aria-label="本頁全選" ${items.every(q=>B.sel.has(q.id))?'checked':''}></th><th scope="col" class="c-src">出處</th><th scope="col">題幹</th><th scope="col" class="c-subj">科目</th><th scope="col" class="c-ans">答案</th><th scope="col" class="c-st">狀態</th></tr></thead><tbody>`;
  for(const q of items){const iss=qIssuesC(q),m=mine(q.id),r=st(q.id);
    const stx=[iss.length?`<span class="flag warn" title="${esc(iss.join('、'))}">${esc(iss[0])}${iss.length>1?` 等 ${iss.length} 項`:''}</span>`:'',m.star?'<span class="flag">收藏</span>':'',(m.note||'').trim()?'<span class="flag">筆記</span>':'',(r.right||r.wrong)?`<span class="rec"><span class="ok">對 ${r.right||0}</span> <span class="bad">錯 ${r.wrong||0}</span></span>`:''].filter(Boolean).join('');
    h+=`<tr class="${B.cur===q.id?'cur':''} ${B.sel.has(q.id)?'sel':''}"><td class="c-ck"><input type="checkbox" data-act="bsel" data-id="${q.id}" ${B.sel.has(q.id)?'checked':''} aria-label="選取這題"></td><td class="c-src">${q.pub===false?'<span title="鎖定題">🔒 </span>':''}${esc(bankSrcText(q))}</td><td><button class="bq" data-act="bcur" data-id="${q.id}">${q.images.length?'<span class="tg-img">圖</span>':''}${esc(clip(plainTbl(q.stem),110))||'<span class="muted">（無題幹）</span>'}</button></td><td class="c-subj">${esc(bankSubjText(q))||'<span class="muted">（無）</span>'}</td><td class="c-ans">${q.type==='short'?'問答':esc(ansLetters(q)||'?')}</td><td class="c-st">${stx}</td></tr>`;}
  h+=`</tbody></table></div><div class="bk-foot"><span class="hint">J／K 上下一題・E 編輯</span><span class="spacer"></span>${pages>1?`<button class="btn sm" data-act="bpage" data-v="-1" ${B.page?'':'disabled'}>上一頁</button><span class="hint">${B.page+1} / ${pages}</span><button class="btn sm" data-act="bpage" data-v="1" ${B.page<pages-1?'':'disabled'}>下一頁</button>`:''}<a href="#" data-act="bselfilter" class="lnk2">選取全部 ${list.length.toLocaleString()} 題</a></div>`;
  el.innerHTML=h;renderBankPane();
}
function renderBankPane(){const el=$('#bank-pane');if(!el)return;const B=S.bank,q=B.cur&&S.questions.get(B.cur);
  if(!q){el.innerHTML=`<div class="pane-empty"><b>點一題來預覽</b><p>在這裡看完整題目、答案與筆記，也可以直接改標籤。</p></div>`;return;}
  const L0=S.bankIds||[],i=L0.indexOf(q.id),iss=qIssuesC(q);
  const it={order:q.options.map((_,i)=>i),chosen:[],text:''};
  el.innerHTML=`<div class="pane-h"><b>${q.pub===false?'🔒 ':''}${esc(bankSrcText(q))}</b><button class="btn sm" data-act="bmove" data-v="-1" ${i>0?'':'disabled'} aria-label="上一題">${IC_CHEV.replace('M9 6l6 6-6 6','M15 6l-6 6 6 6')}</button><span class="hint">${i+1} / ${L0.length}</span><button class="btn sm" data-act="bmove" data-v="1" ${i<L0.length-1?'':'disabled'} aria-label="下一題">${IC_CHEV}</button></div>
  ${iss.length?`<div class="pane-warn"><b>待檢查</b>${esc(iss.join('、'))}${S.canEdit?`<button class="btn sm" data-act="chk-ok" data-id="${q.id}">沒問題，移出待檢查</button>`:''}</div>`:''}
  <div class="pane-q">${qCard(q,it,true,{static:true})}</div>
  <div class="pane-tags"><div class="lbl">標籤</div><div class="chips">${q.tags.map(t=>`<span class="chip sm tagc">${esc(tlabel(t))}${S.canEdit?`<button class="tx" data-act="btagrm" data-id="${q.id}" data-tag="${esc(t)}" aria-label="移除標籤 ${esc(tlabel(t))}">${IC_X}</button>`:''}</span>`).join('')||'<span class="hint">沒有標籤</span>'}</div>
    ${S.canEdit?`<input type="text" id="btagadd" data-id="${q.id}" list="btagdl" placeholder="加標籤：輸入後按 Enter，例如 科目:生理學/腎臟生理學" aria-label="加標籤"><datalist id="btagdl">${[...TAG_ORDER.keys()].map(t=>`<option value="${esc(t)}">`).join('')}</datalist>`:''}</div>
  ${S.canEdit?`<div class="pane-acts"><button class="btn danger" data-act="del" data-id="${q.id}">刪除</button><span class="spacer"></span><button class="btn pri" data-act="edit" data-id="${q.id}">編輯全文</button></div>`:''}`;
  $$('#bank-pane textarea[data-note]').forEach(t=>{t.style.height=Math.max(70,t.scrollHeight+2)+'px';});}
function bankWide(){return window.matchMedia('(min-width: 1360px)').matches;}
function bankOpen(id){const B=S.bank;if(!bankWide()){preview(id);return;}B.cur=id;const i=(S.bankIds||[]).indexOf(id);if(i>=0)B.page=Math.floor(i/50);renderBankList();
  const tr=$(`#bank-list tr.cur`);if(tr){const r=tr.getBoundingClientRect();if(r.top<80||r.bottom>innerHeight)tr.scrollIntoView({block:'nearest'});}}
function bankMove(d){const L0=S.bankIds||[];if(!L0.length)return;const i=L0.indexOf(S.bank.cur);const j=i<0?0:Math.max(0,Math.min(L0.length-1,i+d));bankOpen(L0[j]);}
async function bankTag(id,t,add){const q=S.questions.get(id);if(!q)return;const tags=add?uniq([...q.tags,...splitTags(t)]):q.tags.filter(x=>x!==t);if(tags.join('\u0001')===q.tags.join('\u0001'))return;try{await saveQuestion({...q,tags});toast(add?'已加上標籤':'已移除標籤');}catch(e){dbErr(e);}render();}
const IC_NOTE='<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
function qMetaHTML(q,o={}){const m=mine(q.id),r=st(q.id);
  const stat=[m.star?'<span class="qi-star" title="已收藏">★</span>':'',o.noteIcon&&(m.note||'').trim()?`<span class="qi-ic" title="有筆記">${IC_NOTE}</span>`:'',(r.right||r.wrong)?`<span class="qi-rec" title="作答紀錄"><span class="ok">✓${r.right||0}</span><span class="bad">✗${r.wrong||0}</span></span>`:''].join('');
  return `<div class="qi-meta">${o.num?`<span class="qi-no">${o.num}</span>`:''}<span class="qi-type">${TYPE_NAME[q.type]}${q.type!=='short'&&!o.noAns?`<b>${ansLetters(q)||'?'}</b>`:''}</span>${q.pub===false?'<span class="tag lock" title="鎖定題：只有成員看得到">🔒 鎖定</span>':''}${q.src?`<span class="tag src">${esc(q.src)}</span>`:''}${shownTags(q).map(t=>tagHTML(t,true)).join('')}${(stat||o.extra)?`<span class="qi-stat">${o.extra||''}${stat}</span>`:''}</div>`;}
function qStemHTML(q){return `<div class="qi-stem" data-act="preview" data-id="${q.id}">${q.images.length?'<span class="qi-img">圖</span>':''}${esc(clip(plainTbl(q.stem),220))||'<span class="muted">（無題幹）</span>'}</div>`;}
function preview(id){
  const q=S.questions.get(id);if(!q)return;
  const it={order:q.options.map((_,i)=>i),chosen:[],text:''};
  const L0=S.view==='bank'&&Array.isArray(S.bankIds)?S.bankIds:null;const pi=L0?L0.indexOf(id):-1;S.pvId=pi>=0?id:null;
  const nav=pi>=0&&L0.length>1?`<div class="pvnav"><button class="btn" data-act="pvnav" data-v="-1" ${pi>0?'':'disabled'}>‹ 上一題</button><span>篩選結果 <b>${pi+1}</b> / ${L0.length}</span><button class="btn" data-act="pvnav" data-v="1" ${pi<L0.length-1?'':'disabled'}>下一題 ›</button></div>`:'';
  openModal(`<div class="mhead"><h2>題目預覽</h2>${S.canEdit?`<button class="btn sm" data-act="edit" data-id="${id}">編輯</button>&nbsp;<button class="btn sm danger" data-act="del" data-id="${id}">刪除</button>&nbsp;`:''}<button class="btn sm ghost" data-act="close">關閉</button></div>
  ${qCard(q,it,true,{static:true})}${nav}`,nav?'haspv':'');
  $$('#modal textarea[data-note]').forEach(t=>{t.style.height=Math.max(70,t.scrollHeight+2)+'px';});
}

/* ----- editor ----- */
function pvNav(d){const L0=S.bankIds||[];const i=L0.indexOf(S.pvId);const j=i+d;if(i<0||j<0||j>=L0.length)return;const t=$('#modal textarea[data-note]');if(t)flushNote(t);preview(L0[j]);const m=$('#modal');if(m)m.scrollTop=0;}
function openEditor(q,onSave){
  q=q||{id:null,type:'single',stem:'',options:['','','',''],answer:[],answerText:'',explanation:'',tags:[],images:[],createdAt:0};
  S.ed={id:q.id,type:q.type,stem:q.stem,options:q.options.map((t,i)=>({t,c:q.answer.includes(i)})),answerText:q.answerText,explanation:q.explanation,anyOf:!!q.anyOf,src:q.src||'',tags:q.tags.join(', '),images:[...q.images],createdAt:q.createdAt,pub:(q.id&&typeof q.pub==='boolean')?q.pub:null,onSave,uploading:0};
  if(S.ed.type!=='short'&&S.ed.options.length<2)S.ed.options.push({t:'',c:false},{t:'',c:false});
  renderEditor();
}
function renderEditor(){
  const E=S.ed;if(!E)return;
  const sug=tagIndex(allQs()).flatMap(g=>g.tags.map(x=>x[0])).slice(0,40);
  openModal(`<div class="mhead"><h2>${E.id&&!E.onSave?'編輯題目':'新增題目'}</h2><button class="btn sm ghost" data-act="close">✕</button></div>
  <div class="field"><label>題型</label><div class="seg">${['single','multi','short'].map(t=>`<button class="${E.type===t?'on':''}" data-act="ed-type" data-v="${t}">${TYPE_NAME[t]}</button>`).join('')}</div></div>
  <div class="field"><div class="flab"><label>題幹</label><button type="button" class="mdb" data-act="ed-tbl" data-t="ed-stem" title="插入／編輯表格">▦ 表格</button></div><textarea id="ed-stem" rows="4" placeholder="例：下列哪一條神經支配三角肌？">${esc(E.stem)}</textarea></div>
  <div class="field"><label>圖片（切片、圖譜題）</label>
    <div class="thumbs">${E.images.map((s,i)=>`<div class="thumb"><img src="${esc(imgSrc(s))}"><button data-act="ed-img-del" data-i="${i}">✕</button></div>`).join('')}</div>
    <div class="drop" style="margin-top:${E.images.length?8:0}px">${E.uploading?'上傳中…':'把圖片拖進來、直接貼上（Ctrl/⌘+V），或'} <label style="color:var(--accent);cursor:pointer;text-decoration:underline">選擇檔案<input type="file" accept="image/*" multiple id="ed-file" hidden></label></div></div>
  ${E.type!=='short'?`<div class="field"><label>選項（勾選正確答案${E.type==='multi'?'，可多個':''}）</label>
    ${E.options.map((o,i)=>`<div class="optedit"><span class="L">${L(i)}</span><textarea class="ed-opt" data-i="${i}" rows="1">${esc(o.t)}</textarea><label><input type="${E.type==='multi'||E.anyOf?'checkbox':'radio'}" name="edc" class="ed-c" data-i="${i}" ${o.c?'checked':''}>正解</label><button class="btn sm ghost" data-act="ed-del-opt" data-i="${i}" title="刪除選項">✕</button></div>`).join('')}
    ${E.options.length<8?`<button class="btn sm" data-act="ed-add-opt">＋ 新增選項</button>`:''}
    ${E.type==='single'?`<label class="check"><input type="checkbox" data-act="ed-anyof" ${E.anyOf?'checked':''}>多個答案皆給分（例如國考更正答案）</label>`:''}</div>`:''}
  <div class="field"><label>${E.type==='short'?'參考答案':'補充答案（選填）'}</label><textarea id="ed-ans" rows="${E.type==='short'?3:2}">${esc(E.answerText)}</textarea></div>
  <div class="field"><div class="flab"><label>解析（選填）</label><button type="button" class="mdb" data-act="ed-tbl" data-t="ed-exp" title="插入／編輯表格">▦ 表格</button></div><textarea id="ed-exp" rows="3">${esc(E.explanation)}</textarea></div>
  <div class="field"><label>題號出處（選填）</label><input type="text" id="ed-src" value="${esc(E.src||'')}" placeholder="例：113-1醫學（一）第1題"></div>
  <div class="field"><label>標籤（用逗號分隔；「分類:名稱」會自動分組，用 / 分子層）</label><input type="text" id="ed-tags" value="${esc(E.tags)}" placeholder="科目:解剖學/上肢, 出處:醫師國考一階/113年第一次">
    ${sug.length?`<div class="chips" style="margin-top:8px">${sug.map(t=>`<button class="chip" data-act="ed-addtag" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div>`:''}</div>
  <div class="field"><label>誰看得到這題</label><div class="seg"><button class="${E.pub===true?'on':''}" data-act="ed-pub" data-v="1">公開</button><button class="${E.pub===false?'on':''}" data-act="ed-pub" data-v="0">🔒 鎖定</button></div>
    <p class="small muted" style="margin-top:6px">${E.pub===null?'還沒選：儲存時依出處自動決定（醫師國考或沒有出處 → 公開；其他出處 → 鎖定）。':E.pub?'所有人都看得到這題，包括沒登入的人。':'只有成員登入後看得到這題（題目和圖片都是）。'}</p></div>
  <div class="row-btns" style="justify-content:flex-end;margin-top:6px"><button class="btn" data-act="close">取消</button><button class="btn pri" data-act="ed-save" ${E.uploading?'disabled':''}>儲存</button></div>`);
  const f=$('#ed-file');if(f)f.onchange=()=>{addImages([...f.files]);};
  const box=$('#modal .mbox');
  box.addEventListener('dragover',e=>{e.preventDefault();});
  box.addEventListener('drop',e=>{e.preventDefault();const fs=[...(e.dataTransfer?.files||[])].filter(x=>x.type.startsWith('image/'));if(fs.length)addImages(fs);});
  box.addEventListener('paste',e=>{const fs=[...(e.clipboardData?.files||[])].filter(x=>x.type.startsWith('image/'));if(fs.length){e.preventDefault();addImages(fs);}});
}
function syncEd(){
  const E=S.ed;if(!E||!$('#ed-stem'))return;
  E.stem=$('#ed-stem').value;E.answerText=$('#ed-ans').value;if($('#ed-src'))E.src=$('#ed-src').value.trim();E.explanation=$('#ed-exp').value;E.tags=$('#ed-tags').value;
  $$('.ed-opt').forEach(t=>{const o=E.options[+t.dataset.i];if(o)o.t=t.value;});
  $$('.ed-c').forEach(c=>{const o=E.options[+c.dataset.i];if(o)o.c=c.checked;});
}
async function shrink(file,max=1100,q=.78){
  const url=URL.createObjectURL(file);
  try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url;});
    const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q);}
  finally{URL.revokeObjectURL(url);}
}
async function addImages(files){
  syncEd();const E=S.ed;if(!E)return;
  for(const f of files){E.uploading++;renderEditor();
    try{
      if(S.assets){const r=await S.assets.upload(f);if(S.ed===E&&r&&r.id)E.images.push(r.id);}
      else{let d=await shrink(f);if(d.length>150000)d=await shrink(f,800,.65);if(S.ed===E)E.images.push(d);}
    }catch(e){toast('圖片上傳失敗'+(e&&e.message?'：'+e.message:''));}
    E.uploading--;if(S.ed===E)renderEditor();}
}
async function saveEditor(){
  syncEd();const E=S.ed;
  if(!E.stem.trim()&&!E.images.length){toast('題幹不能是空的');return;}
  let options=[],answer=[];
  if(E.type!=='short'){const kept=E.options.filter(o=>o.t.trim());if(kept.length<2){toast('至少要有兩個選項');return;}
    options=kept.map(o=>o.t.trim());answer=kept.map((o,i)=>o.c?i:-1).filter(i=>i>=0);
    if(!answer.length){toast('請勾選正確答案');return;}
    if(E.type==='single'&&answer.length>1&&!E.anyOf)answer=[answer[0]];}
  const q={anyOf:E.type==='single'&&E.anyOf&&answer.length>1,src:E.src,id:E.id||newId(),type:E.type,stem:E.stem.trim(),options,answer,answerText:E.answerText.trim(),explanation:E.explanation.trim(),tags:uniq(splitTags(E.tags)),images:E.images,createdAt:E.createdAt||Date.now(),pub:E.pub===null?autoPub(uniq(splitTags(E.tags))):E.pub,checkOK:!!(E.id&&S.questions.get(E.id)&&S.questions.get(E.id).checkOK)};
  const cb=E.onSave;closeModal();
  if(cb){cb(q);return;}
  try{await saveQuestion(q);toast('已儲存');}catch(e){dbErr(e);}
  render();
}

/* ----- import ----- */
function viewImport(){
  if(!S.canEdit)return `<h1>匯入</h1><div class="card"><p class="muted">只有題庫的擁有者或編輯者可以匯入題目。</p></div>`;
  const I=S.imp;
  let h=`<button class="btn ghost sm backlink" data-act="go" data-v="bank">← 回題庫管理</button>${PT('import','匯入題目')}
  <div class="card"><div class="seg" style="margin-bottom:14px"><button class="${I.mode==='text'?'on':''}" data-act="imode" data-v="text">貼上文字</button><button class="${I.mode==='json'?'on':''}" data-act="imode" data-v="json">JSON</button><button data-act="newq">＋ 手動新增一題</button></div>
  <div class="field"><label>這批題目共同的標籤（會加到每一題）</label><input type="text" id="itags" value="${esc(I.tags)}" placeholder="例：科目:解剖學, 出處:醫師國考一階/113年第一次"></div>
  <div class="field"><label>${I.mode==='text'?'題目文字':'JSON 內容'}</label><textarea id="itext" rows="12" placeholder="${I.mode==='text'?'把題目貼在這裡，格式見下方說明':'[{"stem":"…","options":["…","…"],"answer":"B","tags":["科目:上肢"]}]'}">${esc(I.mode==='text'?I.text:I.json)}</textarea></div>
  <div class="row-btns"><button class="btn pri" data-act="iparse">解析預覽</button><label class="btn" style="cursor:pointer">讀取檔案（.txt / .md / .json）<input type="file" id="ifile" accept=".txt,.md,.json,text/plain,application/json" hidden></label></div>
  <details class="help" style="margin-top:16px"><summary>格式說明與範例</summary>${I.mode==='text'?TEXT_HELP:JSON_HELP}</details></div>`;
  if(I.parsed){
    const warn=I.parsed.filter(q=>q._warn).length;
    h+=`<div class="card"><div class="row-btns" style="margin-bottom:12px"><h2 style="margin:0">預覽：${I.parsed.length} 題</h2>${warn?`<span class="w">　${warn} 題需要檢查</span>`:''}<span class="spacer"></span>
    ${I.busy?`<span class="small muted">匯入中 ${I.progress} / ${I.parsed.length}…</span>`:`<button class="btn" data-act="iclear">清除</button><button class="btn pri" data-act="isave" ${I.parsed.length?'':'disabled'}>匯入 ${I.parsed.length} 題</button>`}</div>
    ${I.parsed.length?'':'<p class="muted">沒有解析出任何題目，請檢查格式。</p>'}
    ${I.parsed.map((q,i)=>`<div class="pv ${q._warn?'warn':''}"><span class="num">${i+1}</span><div class="b"><div class="st">${esc(plainTbl(q.stem))}</div>
      ${q.options.length?`<div class="os">${q.options.map((o,k)=>`<span style="${q.answer.includes(k)?'color:var(--ok);font-weight:700':''}">${L(k)}. ${esc(clip(o,40))}</span>`).join('　')}</div>`:''}
      <div style="margin-top:4px"><span class="badge" style="margin-right:6px">${TYPE_NAME[q.type]}${q.type!=='short'?' '+(ansLetters(q)||'?'):''}</span>${q.src?`<span class="tag src">${esc(q.src)}</span>`:''}${uniq([...q.tags,...splitTags(I.tags)]).map(tagHTML).join('')}${q.explanation?'<span class="pill">有解析</span>':''}</div>
      ${q._warn?`<div class="w">⚠ ${esc(q._warn)}</div>`:''}</div>
      <button class="btn sm ghost" data-act="iedit" data-i="${i}">修改</button><button class="btn sm ghost" data-act="idrop" data-i="${i}">✕</button></div>`).join('')}</div>`;
  }
  return h;
}
const TEXT_HELP=`<p class="small">每題用一行 <code>---</code> 分隔最穩定；沒有分隔線時，會用「1.」「2.」這類題號自動切題。選項用 <code>A.</code>、<code>(A)</code>、<code>A)</code> 開頭都可以，也能寫在同一行。</p>
<pre class="ex">1. 下列哪一條神經支配三角肌？
(A) 肌皮神經
(B) 腋神經
(C) 橈神經
(D) 正中神經
答案：B
解析：腋神經（C5–C6）支配三角肌與小圓肌。
題號：113-1醫學（一）第1題
標籤：科目:解剖學/上肢, 出處:醫師國考一階/113年第一次
---
(AC) 2. 下列哪些肌肉屬於旋轉肌袖？ (A)棘上肌 (B)大圓肌 (C)小圓肌 (D)闊背肌
---
3. 支配肱二頭肌的神經為何？ (A)正中神經 (B)肌皮神經 (C)橈神經 (D)尺神經
答案：B/C
---
4. 簡述腕隧道內通過的構造。
答案：正中神經、屈指淺肌與屈指深肌腱、屈拇長肌腱
---
5. 股神經來自腰神經叢 L2–L4。
答案：O</pre>
<p class="small muted">・可用的欄位：<code>答案：</code>、<code>解析：</code>、<code>題號：</code>（也可寫「來源：」）、<code>標籤：</code>、<code>題型：</code>（單選／多選／問答）。<br>
・答案寫多個字母（如 AC）會變成多選題；寫成 <code>B/C</code> 或 <code>B或C</code> 代表「多個答案皆給分」（例如國考更正答案）。<br>
・沒有選項時是問答題；答案是 O/X、對/錯會變成是非題。題號前的「(B)」會被當作答案（很多考古題這樣排版）。<br>
・標籤用 <code>分類:名稱</code>，用 <code>/</code> 分子層（如 <code>科目:解剖學/上肢</code>），做題時可以逐層挑選。<br>
・有填「題號」的題目，題目上就不再重複顯示「出處」標籤，但仍可用出處標籤挑範圍。<br>
・圖片、筆記請匯入後在題目上補，或改用 JSON 匯入。</p>`;
const JSON_HELP=`<p class="small">一個陣列，每個物件一題。可用的欄位：</p>
<ul class="small" style="margin:4px 0 8px;padding-left:1.3em;line-height:1.8">
<li><code>stem</code>（或 question）：題幹</li>
<li><code>options</code>（或 choices）：選項陣列</li>
<li><code>answer</code>：字母，如 "B" 或 "AC"</li>
<li><code>anyOf</code>：true 代表 answer 裡的多個答案「皆給分」</li>
<li><code>type</code>：single／multi／short</li>
<li><code>answerText</code>：補充答案或問答題參考答案</li>
<li><code>explanation</code>：解析</li>
<li><code>src</code>：題號出處，如 "113-1醫學（一）第1題"</li>
<li><code>tags</code>：陣列或逗號字串，如 "科目:解剖學/上肢"</li>
<li><code>images</code>：圖片（data URI）陣列</li>
<li><code>note</code>、<code>star</code>：你的筆記與收藏</li>
</ul>
<p class="small">從本站「匯出」的內容可以原封不動貼回來還原（含題號、圖片、筆記與收藏）。</p>
<pre class="ex">[
  {
    "stem": "下列哪一條神經支配三角肌？",
    "options": ["肌皮神經", "腋神經", "橈神經", "正中神經"],
    "answer": "B",
    "explanation": "腋神經支配三角肌與小圓肌。",
    "src": "113-1醫學（一）第1題",
    "tags": ["科目:解剖學/上肢", "出處:醫師國考一階/113年第一次"]
  }
]</pre>`;

/* ----- parsers ----- */
function buildQ({stem,options,ans,explanation,tags,type,src}){
  ans=String(ans??'').trim();
  const anyOf=/^[A-Ha-h](?:\s*(?:\/|／|或|or)\s*[A-Ha-h])+(?:\s*皆可|\s*皆給分)?$/i.test(ans);
  const q={id:null,type:'single',stem:String(stem||'').trim(),options:(options||[]).map(o=>String(o).trim()).filter(o=>o!==''),answer:[],answerText:'',explanation:String(explanation||'').trim(),tags:uniq((tags||[]).map(normTag).filter(Boolean)),images:[],createdAt:0};
  const tf=/^(O|X|○|〇|×|✕|╳|T|F|True|False|是|否|對|錯|正確|錯誤)$/i;
  if(!q.options.length&&tf.test(ans)){q.options=['○ 正確','✕ 錯誤'];q.answer=[/^(O|○|〇|T|True|是|對|正確)$/i.test(ans)?0:1];}
  else if(q.options.length){const lt=ans.toUpperCase().replace(/[\s,，、\/和及與]/g,'');
    if(/^[A-H]+$/.test(lt))q.answer=uniq([...lt].map(c=>c.charCodeAt(0)-65)).filter(i=>i<q.options.length).sort((a,b)=>a-b);
    else if(ans)q.answerText=ans;}
  else{q.type='short';q.answerText=ans;}
  const t=String(type||'').toLowerCase();
  if(/short|簡答|問答|申論|填充/.test(t))q.type='short';
  else if(q.options.length&&(/multi|多選|複選/.test(t)||q.answer.length>1))q.type='multi';
  if(q.type==='short'&&!q.options.length)q.answer=[];
  if(src)q.src=String(src).trim();
  if(anyOf&&q.answer.length>1&&q.type!=='short'){q.anyOf=true;q.type='single';}
  if(!q.stem)q._warn='沒有題幹';
  else if(q.type!=='short'&&!q.answer.length)q._warn='找不到正確答案（請按「修改」補上）';
  else if(q.type==='short'&&!q.answerText)q._warn='問答題沒有參考答案';
  else{const iss=qIssues(q);if(iss.length)q._warn=iss.join('、')+'（請按「修改」確認）';}
  return q;
}
/* 檢查疑似表格被壓平、缺圖的題目 */
const CJK='㐀-鿿（）';
function qIssues(q){const out=[],st=String(q.stem||''),all=st+'\n'+(q.options||[]).join('\n');
  if(!TROW.test(st.split('\n').find(l=>TROW.test(l))||'')){
    const sp=(st.match(new RegExp('['+CJK+'] +['+CJK+']','g'))||[]).length;
    const glue=(st.match(new RegExp('[a-z\\)）]['+'一-鿿'+']|['+'一-鿿'+'][A-Z][a-z]{3,}','g'))||[]).length;
    const sets=['甲乙丙丁','ⅠⅡⅢⅣ','①②③④'].filter(k=>{const r=new RegExp('['+k+']生?\\s*[A-Za-z'+CJK+']');return [...k].filter(c=>st.indexOf(c)>=0).length>=3&&r.test(st);}).length;
    const head=/(?:^|[？?：:。\n])\s*\S{1,6} \S{1,8} \S{1,8}(?: \S{1,8})*/.test(st)&&sp>=2;
    let sc=0;if(sp>=3)sc+=2;else if(sp>=2)sc+=1;if(glue>=2)sc+=2;else if(glue)sc+=1;if(sets&&sp>=1)sc+=1;if(head)sc+=1;
    if(sc>=3)out.push('疑似表格被壓平');}
  if(!(q.images||[]).length&&/如圖|下圖|附圖|圖中|圖示|圖[一二三四1-4ABab]|箭頭|影像如|照片|顯微鏡下所見|心電圖如|X光如|下列圖/.test(all))out.push('提到圖片但沒有附圖');
  const im=(q.images||[]).length,op=q.options||[];if(im&&op.length>=3&&op.filter(o=>/^（?見圖\s*[A-Ea-e]）?$/.test(String(o).trim())).length>im)out.push('選項是圖但附圖數量不足，請確認圖片完整');
  if(op.length&&!(q.answer||[]).length)out.push('正確答案是空的');
  return out;}
const _issC=new Map();function qIssuesC(q){const k=(q.checkOK?'1':'0')+(q.check||'')+'\u0001'+q.stem+'\u0001'+(q.options||[]).join('\u0001')+'\u0001'+(q.images||[]).length+'\u0001'+(q.answer||[]).length;const c=_issC.get(q.id);if(c&&c.k===k)return c.v;const v=q.checkOK?[]:uniq([...(q.check?q.check.split('、'):[]),...qIssues(q)]);_issC.set(q.id,{k,v});return v;}
window.qScanReport=()=>allQs().map(q=>{const v=qIssuesC(q);return v.length?[q.id,q.src||'',v.join('、'),clip(q.stem,70)]:null;}).filter(Boolean);
const RE_ANS=/^\s*(?:答案|正確答案|正解|解答|Ans(?:wer)?)\s*[:：]\s*(.*)$/i;
const RE_EXP=/^\s*(?:解析|詳解|說明|解說|Explanation|Exp)\s*[:：]\s*(.*)$/i;
const RE_TAG=/^\s*(?:標籤|Tags?)\s*[:：]\s*(.*)$/i;
const RE_TYPE=/^\s*(?:題型|Type)\s*[:：]\s*(.*)$/i;
const RE_SRC=/^\s*(?:題號出處|題號|來源)\s*[:：]\s*(.*)$/;
const RE_OPT=/^\s*[\(（]?\s*([A-Ha-h])\s*[\)）\.．、]\s*(.*)$/;
const RE_NUM=/^\s*(?:[\(（]\s*[A-Ha-hOoXx○×]{0,8}\s*[\)）]\s*)?(?:Q\s*)?\d{1,4}\s*[\.、．\)）]\s*\S/;
const RE_Q=/^\s*(?:Q|題目)\s*[:：]/i;
function parseText(txt){
  txt=String(txt||'').replace(/\r\n?/g,'\n');
  let blocks;
  if(/^\s*-{3,}\s*$/m.test(txt))blocks=txt.split(/^\s*-{3,}\s*$/m);
  else{blocks=[];let cur=[],hasBody=false,inExp=false;
    for(const line of txt.split('\n')){
      if(!line.trim())inExp=false;
      const isStart=RE_NUM.test(line)||RE_Q.test(line);
      if(isStart&&hasBody&&!inExp){blocks.push(cur.join('\n'));cur=[];hasBody=false;}
      if(RE_EXP.test(line))inExp=true;
      if(RE_ANS.test(line)||RE_OPT.test(line)||/[\(（]\s*[A-H]\s*[\)）]/.test(line))hasBody=true;
      cur.push(line);}
    blocks.push(cur.join('\n'));}
  return blocks.map(parseBlock).filter(Boolean);
}
function parseBlock(b){
  const lines=b.split('\n');let stem=[],opts=[],ans='',exp=[],tags=[],type='',src='',field='stem';
  for(const raw of lines){
    const line=raw.replace(/\s+$/,'');
    if(!line.trim()){if(field==='exp')exp.push('');else if(field==='stem'&&stem.length)stem.push('');continue;}
    let m;
    if((m=line.match(RE_ANS))){ans=m[1].trim();field='after';continue;}
    if((m=line.match(RE_EXP))){exp.push(m[1]);field='exp';continue;}
    if((m=line.match(RE_TAG))){tags.push(...splitTags(m[1]));field='after';continue;}
    if((m=line.match(RE_TYPE))){type=m[1].trim();continue;}
    if((m=line.match(RE_SRC))){src=m[1].trim();field='after';continue;}
    if(field==='exp'){exp.push(line);continue;}
    // inline options "(A)xx (B)yy"
    const inl=[...line.matchAll(/[\(（]\s*([A-Ha-h])\s*[\)）]/g)];
    if(inl.length>=2){let seq=true;inl.forEach((mm,k)=>{if(mm[1].toUpperCase()!==L(opts.length+k))seq=false;});
      if(seq){const before=line.slice(0,inl[0].index).trim();if(before){if(field==='opts'&&opts.length)opts[opts.length-1]+=' '+before;else stem.push(before);}
        inl.forEach((mm,k)=>{const end=k+1<inl.length?inl[k+1].index:line.length;opts.push(line.slice(mm.index+mm[0].length,end).trim());});field='opts';continue;}}
    if((m=line.match(RE_OPT))&&m[1].toUpperCase()===L(opts.length)&&(field==='opts'||stem.length||opts.length===0)){
      if(!(opts.length===0&&!stem.length&&m[1].toUpperCase()==='A'&&!/^\s*[\(（]/.test(line)&&!/[\.．、\)）]/.test(line.slice(0,4)))){opts.push(m[2]);field='opts';continue;}}
    if(field==='opts'&&opts.length){opts[opts.length-1]+='\n'+line.trim();continue;}
    if(field==='after'){exp.push(line);field='exp';continue;}
    stem.push(line);
  }
  let s=stem.join('\n').trim();
  let m2=s.match(/^[\(（]\s*([A-Ha-h]{1,8}|[OoXx○〇×✕])\s*[\)）]\s*/);
  if(m2){if(!ans)ans=m2[1];s=s.slice(m2[0].length);}
  else s=s.replace(/^[\(（]\s*[\)）]\s*/,'');
  s=s.replace(/^(?:Q\s*)?\d{1,4}\s*[\.、．\)）]\s*/,'').replace(/^(?:Q|題目)\s*[:：]\s*/i,'').trim();
  if(!s&&!opts.length&&!ans)return null;
  return buildQ({stem:s,options:opts,ans,explanation:exp.join('\n').trim(),tags,type,src});
}
function parseJSON(txt){
  let d=JSON.parse(txt);if(!Array.isArray(d))d=d&&(d.questions||d.items||d.data)||[d];
  return d.filter(r=>r&&typeof r==='object').map(r=>{
    let options=r.options??r.choices??r.選項??[];if(!Array.isArray(options)&&typeof options==='object')options=Object.values(options);if(!Array.isArray(options))options=[];
    options=options.map(o=>String(o??'').replace(/^\s*[\(（]?[A-Ha-h][\)）\.．、]\s*/,''));
    let ans=r.answer??r.ans??r.答案??'';
    if(Array.isArray(ans))ans=ans.map(a=>typeof a==='number'?L(a):String(a)).join('');else if(typeof ans==='number')ans=L(ans);
    let tags=r.tags??r.標籤??[];if(typeof tags==='string')tags=splitTags(tags);if(!Array.isArray(tags))tags=[];
    const q=buildQ({stem:r.stem??r.question??r.q??r.題目??'',options,ans,explanation:r.explanation??r.解析??'',tags:tags.map(String),type:r.type??''});
    if(r.answerText&&!q.answerText)q.answerText=String(r.answerText);
    if(q.type==='short'&&q.answerText&&q._warn==='問答題沒有參考答案')delete q._warn;
    if(Array.isArray(r.images))q.images=r.images.filter(okImg);
    if(Array.isArray(r.images)&&q._warn&&q._warn.endsWith('（請按「修改」確認）')){delete q._warn;const iss=qIssues(q);if(iss.length)q._warn=iss.join('、')+'（請按「修改」確認）';}
    if(r.anyOf&&q.answer.length>1){q.anyOf=true;q.type='single';}
    if(r.src)q.src=String(r.src);
    if(typeof r.note==='string'&&r.note.trim())q._note=r.note;
    if(r.star)q._star=true;
    return q;});
}
async function doImport(){
  const I=S.imp;if(!I.parsed||!I.parsed.length||I.busy)return;
  const extra=splitTags($('#itags')?.value??I.tags);
  const base=Date.now();
  const qs=I.parsed.map((q,k)=>{const o={...q,id:newId(),tags:uniq([...q.tags,...extra]),createdAt:base+k};return o;});
  I.busy=true;I.progress=0;render();
  const r=await runPool(qs,async q=>{await saveQuestion(q);if((q._note||q._star)&&S.uid)setMine(q.id,{...mine(q.id),...(q._note?{note:q._note}:{}),...(q._star?{star:true}:{})});},(ok)=>{I.progress=ok;const el=$('.card .small.muted');if(el&&I.busy)el.textContent=`匯入中 ${ok} / ${qs.length}…`;});
  I.busy=false;
  if(r.ok){toast(`已匯入 ${r.ok} 題`+(r.fail?`，${r.fail} 題失敗`:''));I.parsed=null;I.text='';I.json='';}
  render();
}


/* ----- 匯出：選範圍（目前篩選／勾選／全部／有筆記）、可含筆記、可連圖片打包 -----
 * 檔案格式和「帳號 → 從檔案匯入」相同：每題含 id，匯回時同一題會覆蓋，不會重複。
 * .json：{exportedAt, filter, count, questions:[{id, ...題目欄位, note?, star?}]}
 * .zip ：questions.json（同上的 questions 陣列）、images/、image-map.json */
const EXP={scope:'filter',notes:false,imgs:false,busy:false};
function expFilterText(){const B=S.bank,p=[];
  if(B.view!=='all')p.push((BANK_VIEWS.find(x=>x[0]===B.view)||[])[1]||'');
  if(B.node){const nd=pkNode(B.node);if(nd)p.push([...pkTrail(nd),nd.name].join(' › '));}
  if(B.type)p.push(({single:'單選',multi:'多選',short:'問答'})[B.type]);
  if(B.media)p.push(({img:'有圖片',tbl:'有表格',none:'沒有圖表'})[B.media]);
  if(B.search.trim())p.push('搜尋「'+B.search.trim()+'」');
  return p.filter(Boolean).join('、');}
function expSets(){const all=allQs(),B=S.bank;
  return {filter:bankList(),sel:all.filter(q=>B.sel.has(q.id)),all,noted:all.filter(q=>(mine(q.id).note||'').trim())};}
function openExport(scope){
  if(!S.bodies){toast('題目還在下載，請稍候');return;}
  const sets=expSets(),ft=expFilterText();
  EXP.scope=scope||(S.bank.sel.size?'sel':ft?'filter':'all');EXP.notes=EXP.scope==='noted';EXP.imgs=false;EXP.busy=false;
  const opt=(v,label,n,sub)=>`<label class="check exp-opt"><input type="radio" name="exp-scope" value="${v}" ${EXP.scope===v?'checked':''} ${n?'':'disabled'}><span><b>${label}</b>　<span class="muted">${n.toLocaleString()} 題</span>${sub?`<br><span class="small muted">${esc(sub)}</span>`:''}</span></label>`;
  openModal(`<div class="mhead"><h2>匯出題目</h2><button class="btn sm ghost" data-act="close">✕</button></div>
  <div class="field"><label>要匯出哪些題目</label><div class="exp-opts">
    ${opt('filter','目前篩選的題目',sets.filter.length,ft?'條件：'+ft:'沒有設定篩選條件（等於全部）。先在左邊點科目或出處，或用上方的搜尋與篩選。')}
    ${S.bank.sel.size?opt('sel','已勾選的題目',sets.sel.length,''):''}
    ${scope==='noted'?opt('noted','有我的筆記的題目',sets.noted.length,''):''}
    ${opt('all','全部題目',sets.all.length,'')}
  </div></div>
  <div class="field"><label>內容</label><div class="exp-opts">
    <label class="check"><input type="checkbox" id="exp-notes" ${EXP.notes?'checked':''}><span>含我的筆記和收藏</span></label>
    <label class="check"><input type="checkbox" id="exp-imgs"><span>連同圖片一起下載（存成 .zip，檔案比較大）</span></label>
  </div></div>
  <p class="small muted">${S.canEdit?'檔案可以在「帳號 → 從檔案匯入」匯回：同一題會覆蓋，不會重複。':'檔案是 JSON 格式，可以用文字編輯器或程式打開。'}</p>
  <p id="exp-msg" class="small" style="min-height:1.4em"></p>
  <div class="row-btns" style="justify-content:flex-end"><button class="btn" data-act="close">取消</button><button class="btn pri" id="exp-go" data-act="exp-go"></button></div>`,'sm');
  const upd=()=>{const n=(expSets()[EXP.scope]||[]).length,b=$('#exp-go');if(b){b.textContent=`下載 ${n.toLocaleString()} 題`+(EXP.imgs?'（zip）':'');b.disabled=!n||EXP.busy;}};
  $$('input[name="exp-scope"]').forEach(r=>r.addEventListener('change',()=>{EXP.scope=r.value;upd();}));
  $('#exp-notes').addEventListener('change',e=>{EXP.notes=e.target.checked;});
  $('#exp-imgs').addEventListener('change',e=>{EXP.imgs=e.target.checked;upd();});
  upd();
}
function expName(){const d=new Date(),ds=`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
  const what=EXP.scope==='all'?'全部':EXP.scope==='sel'?'勾選':EXP.scope==='noted'?'有筆記':(expFilterText()||'全部');
  const n=(expSets()[EXP.scope]||[]).length;
  return `題庫匯出-${what.replace(/[\\/:*?"<>|›「」\s]+/g,'_').replace(/_+/g,'_').replace(/^_|_$/g,'').slice(0,60)}-${n}題-${ds}`;}
async function doExport(){
  if(EXP.busy)return;const L=expSets()[EXP.scope]||[];if(!L.length)return;
  const msg=t=>{const el=$('#exp-msg');if(el)el.textContent=t;},b=$('#exp-go');
  const items=L.map(q=>{const o={id:q.id,...qData(q)};if(EXP.notes){const m=mine(q.id);if((m.note||'').trim())o.note=m.note;if(m.star)o.star=true;}return o;});
  const name=expName();
  if(!EXP.imgs){
    saveBlob(name+'.json',new Blob([JSON.stringify({exportedAt:new Date().toISOString(),filter:EXP.scope==='filter'?expFilterText():EXP.scope,count:items.length,questions:items},null,1)],{type:'application/json'}));
    toast(`已下載 ${items.length} 題`);closeModal();return;}
  EXP.busy=true;if(b)b.disabled=true;
  try{
    msg('準備壓縮程式…');await loadJSZip();const zip=new JSZip();
    zip.file('questions.json',JSON.stringify(items,null,1));
    const ids=uniq(items.flatMap(q=>q.images||[])).filter(x=>typeof x==='string'&&!x.startsWith('data:'));
    const map={},fail=[];let done=0;const todo=[...ids];
    const work=async()=>{for(let id=todo.shift();id!==undefined;id=todo.shift()){
      try{const u=await imgUrl(id);if(!u)throw 0;const r=await fetch(u);if(!r.ok)throw 0;const blob=await r.blob();const ct=(blob.type||'').split(';')[0];
        const f='images/'+id.replace(/\//g,'_')+(/\.[a-z0-9]{2,4}$/i.test(id)?'':'.'+(EXT[ct]||'bin'));zip.file(f,blob);map[id]={file:f};}
      catch(e){fail.push(id);}
      done++;if(done%5===0||done===ids.length)msg(`下載圖片 ${done}／${ids.length}`);}};
    if(ids.length)await Promise.all([work(),work(),work(),work()]);
    zip.file('image-map.json',JSON.stringify(map));
    msg('壓縮中…');const out=await zip.generateAsync({type:'blob'});
    saveBlob(name+'.zip',out);
    toast(`已下載 ${items.length} 題、${ids.length-fail.length} 張圖片`+(fail.length?`（${fail.length} 張失敗）`:''));closeModal();
  }catch(e){msg('匯出失敗：'+((e&&e.message)||e));}
  finally{EXP.busy=false;if(b)b.disabled=false;}
}
function exportJSON(withNotes,onlyNoted){openExport(onlyNoted?'noted':undefined);}

/* ----- 完整備份（擁有者／編輯者）：題目、圖片、標籤設定、自己的筆記打包成 zip -----
 * questions.json 是題目包格式（每題含 id），交給 Claude 當題目包登記就能整批寫回。
 * 圖片存成 images/<圖片代號>.<副檔名>；題目的 images 欄位存的就是這個代號。
 * 搬到別的 artifact 時代號會變：重新上傳後，依 image-map.json 的 sha256 對回新代號即可。 */
const JSZIP_URL='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
let _jz=null;
function loadJSZip(){if(window.JSZip)return Promise.resolve();if(_jz)return _jz;
  _jz=new Promise((res,rej)=>{const s=document.createElement('script');s.src=JSZIP_URL;s.onload=()=>res();s.onerror=()=>{_jz=null;rej(new Error('壓縮程式載入失敗'));};document.head.appendChild(s);});return _jz;}
const EXT={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp','image/svg+xml':'svg'};
async function sha256hex(buf){const h=await crypto.subtle.digest('SHA-256',buf);return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');}
function backupMsg(t){const el=$('#bk-msg');if(el)el.textContent=t;}
async function runBackup(){
  if(S.backingUp)return;
  const dl={save:async({filename,data})=>saveBlob(filename,data)};
  S.backingUp=true;
  openModal(`<div class="mhead"><h2>完整備份</h2></div><p class="small muted" style="margin-top:-6px">正在打包題目和圖片，請保持頁面開著。圖片約 200 MB，建議用電腦。</p><p id="bk-msg">準備中…</p>`);
  try{
    await loadJSZip();
    const zip=new JSZip(),day=fmtDate(Date.now()).slice(0,10).replace(/\//g,'-');
    const qs=allQs().map(q=>({id:q.id,...qData(q)})).sort((a,b)=>a.id<b.id?-1:1);
    zip.file('questions.json',JSON.stringify(qs));
    const mine={};for(const [k,v] of S.mine)mine[k]=v;zip.file('my-notes-and-wrongbook.json',JSON.stringify(mine,null,1));zip.file('my-history.json',JSON.stringify(S.history));
    try{const r=await fetch('tags.json?t='+Date.now(),{cache:'no-store'});if(r.ok)zip.file('tags.json',await r.text());}catch(e){}
    const ids=uniq(qs.flatMap(q=>q.images).filter(s=>!s.startsWith('data:')));
    const map={},failed=[];let done=0,bytes=0;
    const work=ids.slice();
    async function worker(){for(let id=work.shift();id;id=work.shift()){
      try{const u=await imgUrl(id);if(!u)throw 0;const r=await fetch(u);if(!r.ok)throw 0;const ct=(r.headers.get('content-type')||'').split(';')[0];const buf=await r.arrayBuffer();
        const name='images/'+id.replace(/\//g,'_')+(/\.[a-z0-9]{2,4}$/i.test(id)?'':'.'+(EXT[ct]||'bin'));zip.file(name,buf,{compression:'STORE'});map[id]={file:name,sha256:await sha256hex(buf),bytes:buf.byteLength};bytes+=buf.byteLength;}
      catch(e){failed.push(id);}
      done++;backupMsg(`下載圖片 ${done}／${ids.length}（${(bytes/1048576).toFixed(0)} MB）`);}}
    await Promise.all([worker(),worker(),worker(),worker()]);
    zip.file('image-map.json',JSON.stringify(map,null,1));
    zip.file('README.txt',['做題系統完整備份（'+day+'）','',
      `questions.json                 ${qs.length} 題，題目包格式（含 id）。還原：管理員在「帳號 → 從檔案匯入」選這個 zip。`,
      `images/                        ${Object.keys(map).length} 張題目圖片，檔名是圖片代號（題目 images 欄位的值）。`,
      'image-map.json                 圖片代號 → 檔名、sha256、大小。搬到新的 artifact 時，重新上傳圖片後依 sha256 對回新代號。',
      'tags.json                      標籤設定（科目頁籤、標籤順序、英文名稱）。',
      'my-notes-and-wrongbook.json    你自己的筆記、收藏、錯題本（以題目 id 為鍵）。',
      `my-history.json                你自己的作答紀錄（${S.history.length} 筆）。`,
      ...(failed.length?['','下載失敗的圖片代號：'+failed.join(' ')]:[])].join('\n'));
    backupMsg('壓縮中…');
    const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}},m=>backupMsg(`壓縮中… ${Math.round(m.percent)}%`));
    backupMsg(`完成：${qs.length} 題、${Object.keys(map).length} 張圖片${failed.length?`（${failed.length} 張失敗）`:''}，${(blob.size/1048576).toFixed(0)} MB。請在跳出的視窗確認下載。`);
    try{await dl.save({filename:`做題系統備份-${day}.zip`,data:blob});closeModal();toast('已下載備份');}
    catch(e){backupMsg(e&&e.code==='declined'?'已取消下載。':'下載失敗：'+((e&&e.message)||e));}
  }catch(e){backupMsg('備份失敗：'+((e&&e.message)||e));}
  finally{S.backingUp=false;}
}

