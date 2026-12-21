"use strict";
/* 選題目做（2026-12 改版）：兩種選法——「依出處選」「依內容選」，一層一層點進去；右邊是「這回練習」。
   依出處：國考 → 年次 → 考卷；教科書・題庫書 → 書 → 章。
   依內容：領域 → 科目 → 單元，可再用「出處」按鈕限定範圍。
   兩種選法各自記住自己的選擇；開始練習時用的是目前打開的那一種。 */

let TAG_EN={};
function enOf(t){if(!t)return '';return TAG_EN[t]||TAG_EN[t.indexOf(':')>0?leaf(t):t]||'';}
const PAPER_EN={'1301':'Medicine (I)','2301':'Medicine (II)','1302':'Medicine (III)','2302':'Medicine (IV)','3302':'Medicine (V)','4302':'Medicine (VI)'};
function srcEn(name){const m=/^(\d+)年第([一二三四])次$/.exec(name);if(m)return `${+m[1]+1911} (ROC ${m[1]}), ${['1st','2nd','3rd','4th'][['一','二','三','四'].indexOf(m[2])]} exam`;return '';}
const PAPER_NAME={'1301':'醫學(一)','2301':'醫學(二)','1302':'醫學(三)','2302':'醫學(四)','3302':'醫學(五)','4302':'醫學(六)'};
const SES_NAME={'1':'第一次','2':'第二次'};
function paperKey(q){const m=/^moex-(\d{3})-([12])-(\d{4})-/.exec(q.id);return m?m[1]+'-'+m[2]+'-'+m[3]:'';}
function paperLabel(k){const p=k.split('-');return `${+p[0]}年${SES_NAME[p[1]]||''} ${PAPER_NAME[p[2]]||p[2]}`;}
function paperCounts(){if(_pc)return _pc;const m=new Map();for(const q of allQs()){const k=paperKey(q);if(k)m.set(k,(m.get(k)||0)+1);}return _pc=m;}

S.pick={tab:'src',path:{src:null,subj:null,srcf:null},sel:{src:new Set(),subj:new Set(),srcf:new Set()},srcOpen:false,st:new Set(),q:'',orig:true,papers:new Set()};
S.filter.count='auto';

/* ---------- 兩棵樹：節點、每題掛在哪些葉子、每個節點有幾題 ---------- */
const PK_STATS=[['unseen','未作答'],['wrong','答錯過'],['star','收藏'],['right','答對過']];
function pkTrees(){
  if(_pk)return _pk;
  const nodes=new Map(),roots={src:[],subj:[]};
  const mk=(id,name,en,par,tab)=>{let o=nodes.get(id);if(o)return o;o={id,name,en:en||'',par:par?par.id:null,kids:[],n:0,tab};nodes.set(id,o);if(par)par.kids.push(o);else roots[tab].push(o);return o;};
  const fromTag=(o,par,tab)=>{const nd=mk('S:'+o.tag,leaf(o.tag),enOf(o.tag)||(tab==='src'?srcEn(leaf(o.tag)):''),par,tab);o.kids.forEach(k=>fromTag(k,nd,tab));return nd;};
  const cats=tagTree(allQs());const src=cats.find(c=>c.cat==='出處'),subj=cats.find(c=>c.cat==='科目');
  if(src){const books=[];
    for(const p of src.parents){if(/^醫師國考/.test(leaf(p.tag)))fromTag(p,null,'src');else books.push(p);}
    if(books.length){const g=mk('G:books','教科書・題庫書','Textbooks & question books',null,'src');books.forEach(p=>fromTag(p,g,'src'));}}
  if(subj){for(const D of subjDomains(subj.parents)){const d=mk('D:'+D.name,D.name,TAG_EN[D.name],null,'subj');
    for(const g of D.groups){if(g.name&&g.nodes.length>1){const gn=mk('G:'+g.name,g.name,TAG_EN[g.name],d,'subj');g.nodes.forEach(n=>fromTag(n,gn,'subj'));}else g.nodes.forEach(n=>fromTag(n,d,'subj'));}}}
  /* 每題掛到最深的節點；掛在有子層的節點上時，補一個「其他」葉子 */
  const att=new Map(),leafQ=new Map(),selfLeaf=(nd)=>{if(!nd.kids.length||nd._paper)return nd;return mk(nd.id+'#self','（未細分）','Unspecified',nd,nd.tab);};
  for(const q of allQs()){const a={src:[],subj:[]};
    for(const t of q.tags){const c=tagCat(t);if(c!=='出處'&&c!=='科目')continue;const nd=nodes.get('S:'+t);if(!nd)continue;
      if(c==='出處'){const pk=paperKey(q);if(pk&&/^出處:醫師國考/.test(t)){const pn=mk('P:'+pk,PAPER_NAME[pk.split('-')[2]]||pk,PAPER_EN[pk.split('-')[2]]||'',nd,'src');pn._paper=true;a.src.push(pn.id);continue;}a.src.push(selfLeaf(nd).id);}
      else a.subj.push(selfLeaf(nd).id);}
    a.src=uniq(a.src);a.subj=uniq(a.subj);att.set(q.id,a);
    for(const tab of ['src','subj']){const anc=new Set();for(const id of a[tab]){(leafQ.get(id)||leafQ.set(id,[]).get(id)).push(q);let x=nodes.get(id);while(x){anc.add(x.id);x=x.par?nodes.get(x.par):null;}}for(const id of anc)nodes.get(id).n++;}
  }
  /* 「（未細分）」放到兄弟的最後 */
  for(const nd of nodes.values()){const i=nd.kids.findIndex(k=>k.id.endsWith('#self'));if(i>=0&&i<nd.kids.length-1)nd.kids.push(nd.kids.splice(i,1)[0]);}
  /* 國考：新的年份在前 */
  for(const r of roots.src)if(r.id.startsWith('S:出處:醫師國考'))r.kids.reverse();
  for(const tab of ['src','subj'])roots[tab]=roots[tab].filter(o=>o.n>0);
  return _pk={nodes,roots,att,leafQ};
}
/* 「依內容選」裡的出處篩選（srcf）用的是出處那棵樹，但勾選另外存 */
function treeTab(tab){return tab==='srcf'?'src':tab;}
function pkLeaves(o){if(o._lv)return o._lv;return o._lv=o.kids.length?o.kids.flatMap(pkLeaves):[o.id];}
function pkNode(id){return pkTrees().nodes.get(id);}
function pkRoot(id){let x=pkNode(id);while(x&&x.par)x=pkNode(x.par);return x;}
function pkState(tab,o){const s=S.pick.sel[tab];if(!s.size)return '';const L=pkLeaves(o);let k=0;for(const id of L)if(s.has(id))k++;return !k?'':k===L.length?'all':'part';}
function pkToggle(tab,id){const o=pkNode(id);if(!o)return;const s=S.pick.sel[tab],L=pkLeaves(o);const all=L.every(x=>s.has(x));L.forEach(x=>all?s.delete(x):s.add(x));S.filter.count='auto';}
function pkTrail(o){const a=[];let p=o.par?pkNode(o.par):null;while(p){a.unshift(p.name);p=p.par?pkNode(p.par):null;}return a;}
function pkLabelOf(o){if(o.id.startsWith('P:'))return pkTrail(o).slice(-1)[0]+' '+o.name;if(o.id.endsWith('#self'))return pkTrail(o).slice(-1)[0]+'（未細分）';return o.name;}
/* 已選的項目，盡量合併成上層（整層都選了就只列上層） */
function pkBasket(tab){const s=S.pick.sel[tab],out=[];if(!s.size)return out;
  const rec=nodes=>{for(const o of nodes){const st=pkState(tab,o);if(!st)continue;if(st==='all')out.push(o);else rec(o.kids);}};
  rec(pkTrees().roots[treeTab(tab)]);return out;}

/* ---------- 範圍與題數 ---------- */
function pkBase(tab){const T=pkTrees(),s=S.pick.sel[tab];if(!s.size)return allQs();const seen=new Set(),out=[];for(const id of s)for(const q of (T.leafQ.get(id)||[]))if(!seen.has(q.id)){seen.add(q.id);out.push(q);}return out;}
function pkSrcOK(q){const F=S.pick.sel.srcf;if(!F.size)return true;const a=pkTrees().att.get(q.id);return !!a&&a.src.some(id=>F.has(id));}
/* 依內容選：先照內容篩出題目，出處那棵樹只算這些題目（每個節點的題數、0 題的不顯示） */
let _scn=null;
function srcfCounts(){const key=[...S.pick.sel.subj].sort().join('|');const T=pkTrees();if(_scn&&_scn.key===key&&_scn.T===T)return _scn.m;
  const m=new Map();for(const q of pkBase('subj')){const a=T.att.get(q.id);if(!a)continue;const anc=new Set();for(const id of a.src){let x=pkNode(id);while(x){anc.add(x.id);x=x.par?pkNode(x.par):null;}}for(const id of anc)m.set(id,(m.get(id)||0)+1);}
  _scn={key,T,m};return m;}
function srcfN(o){return srcfCounts().get(o.id)||0;}
function srcfSummary(){const b=pkBasket('srcf').filter(o=>srcfN(o)>0);return b.length?b.slice(0,3).map(pkLabelOf).join('、')+(b.length>3?` 等 ${b.length} 項`:''):'';}
function pkStatOK(q,k){const r=st(q.id);if(k==='unseen')return !(r.right||r.wrong);if(k==='wrong')return r.wrong>0;if(k==='right')return r.right>0;if(k==='star')return !!mine(q.id).star;return true;}
function pkScope(){const tab=S.pick.tab;let L=pkBase(tab);if(tab==='subj'&&S.pick.sel.srcf.size)L=L.filter(pkSrcOK);return L;}
function pkPool(){const L=pkScope(),ST=S.pick.st;return ST.size?L.filter(q=>[...ST].some(k=>pkStatOK(q,k))):L;}
function pkOnePaper(){if(S.pick.tab!=='src')return null;const s=S.pick.sel.src;if(s.size!==1)return null;const id=[...s][0];return id.startsWith('P:')?id:null;}
function pkOrig(){return !!pkOnePaper()&&S.pick.orig&&!S.pick.st.size;}
function pCount(){const m=pkPool();const un=m.filter(q=>{const r=st(q.id);return !(r.right||r.wrong);}).length;const F=S.filter;
  const n=F.count==='auto'?(pkOrig()?m.length:Math.min(20,m.length)):F.count==='all'?m.length:Math.min(Math.max(0,+F.count||0),m.length);return{m:m.length,un,n,list:m};}
function pickLabel(){const tab=S.pick.tab,b=pkBasket(tab);let s=b.length?b.slice(0,3).map(pkLabelOf).join('、')+(b.length>3?` 等 ${b.length} 項`:''):'全部題目';
  if(tab==='subj'&&S.pick.sel.srcf.size)s+='・'+srcfSummary();
  if(S.pick.st.size)s+='・'+PK_STATS.filter(([k])=>S.pick.st.has(k)).map(x=>x[1]).join('、');return s;}
function pkStart(){const c=pCount();if(!c.n)return;const F=S.filter;
  if(pkOrig()){const one=pkOnePaper();startSession(c.list,{...F,count:'all',order:'seq',shuffleOpts:!!F.shuffleOpts,prioritize:false,timeLimit:F.mode==='exam'?F.timeLimit:''},paperLabel(one.slice(2))+'・原卷順序');return;}
  startSession(c.list,{...F,count:c.n,order:'random',shuffleOpts:!!F.shuffleOpts,prioritize:true,timeLimit:F.mode==='exam'?F.timeLimit:''},pickLabel());}

/* ---------- 畫面 ---------- */
const IC_SEARCH='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
const IC_X='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const IC_CHEV='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
function pkBox(st){return `<span class="ckb ${st}" aria-hidden="true">${st==='all'?'<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>':st==='part'?'<svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg>':''}</span>`;}
function pkPath(tab){const P=S.pick.path;if(P[tab])return P[tab].filter(id=>pkNode(id));const r=pkTrees().roots[treeTab(tab)];return P[tab]=r.length?[r[0].id]:[];}
function pkRow(tab,o,cur,d){const st=pkState(tab,o),dt=tab==='srcf'?' data-tab="srcf"':'',n=tab==='srcf'?srcfN(o):o.n,hk=tab==='srcf'?o.kids.some(k=>srcfN(k)>0):o.kids.length>0;
  return `<div class="pk-row ${cur?'cur':''} ${st?'s-'+st:''}"><button class="pk-ck" data-act="pk-tog"${dt} data-id="${esc(o.id)}" role="checkbox" aria-checked="${st==='all'?'true':st==='part'?'mixed':'false'}" aria-label="勾選 ${esc(pkLabelOf(o))}">${pkBox(st)}</button>`+
    `<button class="pk-lab" data-act="${hk?'pk-open':'pk-tog'}"${dt} data-id="${esc(o.id)}" data-d="${d}" ${hk?`aria-expanded="${cur}"`:''}><span class="pk-nm"><span class="zh">${esc(o.name)}</span>${o.en?`<span class="en">${esc(o.en)}</span>`:''}</span><span class="pk-n">${n.toLocaleString()}</span>${hk?`<span class="pk-chev">${IC_CHEV}</span>`:''}</button></div>`;}
function pkColsHTML(tab){tab=tab||S.pick.tab;const T=pkTrees();const q=tab==='srcf'?'':S.pick.q.trim().toLowerCase();
  if(!T.roots[treeTab(tab)].length)return `<div class="pk-empty">${tab==='src'?'題目還沒有「出處」標籤。':'題目還沒有「科目」標籤。'}匯入時加上標籤，就能在這裡一層一層挑。</div>`;
  if(q){const hits=[];for(const o of T.nodes.values()){if(o.tab!==tab||o.id.endsWith('#self'))continue;if(o.name.toLowerCase().includes(q)||o.en.toLowerCase().includes(q))hits.push(o);}
    if(!hits.length)return `<div class="pk-empty">找不到符合「${esc(S.pick.q.trim())}」的項目。試試別的說法，中文或英文都可以。</div>`;
    return `<div class="pk-hits" data-sk="pkhits"><div class="pk-ch">符合「${esc(S.pick.q.trim())}」的 ${hits.length} 個項目${hits.length>80?'（只列前 80 個）':''}</div>${hits.slice(0,80).map(o=>{const stt=pkState(tab,o);return `<div class="pk-row ${stt?'s-'+stt:''}"><button class="pk-ck" data-act="pk-tog" data-id="${esc(o.id)}" role="checkbox" aria-checked="${stt==='all'?'true':stt==='part'?'mixed':'false'}" aria-label="勾選 ${esc(o.name)}">${pkBox(stt)}</button><button class="pk-lab" data-act="pk-tog" data-id="${esc(o.id)}"><span class="pk-nm"><span class="pk-trail">${esc(pkTrail(o).join(' › '))}</span><span class="zh">${esc(o.name)}</span>${o.en?`<span class="en">${esc(o.en)}</span>`:''}</span><span class="pk-n">${o.n.toLocaleString()}</span></button></div>`;}).join('')}</div>`;}
  const vis=tab==='srcf'?(L=>L.filter(o=>srcfN(o)>0)):(L=>L);
  if(tab==='srcf'&&!vis(T.roots.src).length)return `<div class="pk-empty">這些題目都沒有出處標籤。</div>`;
  let path=pkPath(tab);if(tab==='srcf'){const p2=[];for(const id of path){const o=pkNode(id);if(!o||!srcfN(o))break;p2.push(id);}if(!p2.length){const r=vis(T.roots.src)[0];if(r)p2.push(r.id);}path=S.pick.path.srcf=p2;}
  const cols=[{title:tab==='subj'?'領域':'出處',items:vis(T.roots[treeTab(tab)])}];
  path.forEach(id=>{const o=pkNode(id);if(o&&vis(o.kids).length)cols.push({title:o.name,items:vis(o.kids)});});
  return `<div class="pk-cols" id="${tab==='srcf'?'pk-colsbox-srcf':'pk-colsbox'}" data-sk="pkcols-${tab}">${cols.map((c,d)=>`<div class="pk-col" role="group" aria-label="${esc(c.title)}"><div class="pk-ch">${esc(c.title)}</div><div class="pk-list" data-sk="pkc-${tab}-${d}-${esc(d?path[d-1]:'root')}">${c.items.map(o=>pkRow(tab,o,path[d]===o.id,d)).join('')}</div></div>`).join('')}</div>`;}
function pkBasketHTML(){const tab=S.pick.tab,b=pkBasket(tab);
  const items=b.map(o=>`<li class="bk"><span class="bk-t"><span class="bk-trail">${esc(pkTrail(o).join(' › '))}</span><span class="bk-nm">${esc(o.id.endsWith('#self')?'（未細分）':o.name)}</span></span><span class="bk-n">${o.n.toLocaleString()}</span><button class="bk-x" data-act="pk-rm" data-id="${esc(o.id)}" aria-label="移除 ${esc(pkLabelOf(o))}">${IC_X}</button></li>`).join('');
  return `<div class="bk-h"><span>${tab==='src'?'依出處':'依內容'}</span>${b.length?`<button class="lnk2" data-act="pk-clear">全部清除</button>`:''}</div>${b.length?`<ul class="bk-list" data-sk="pkbasket-${tab}">${items}</ul>`:`<p class="bk-none">還沒選，會從全部題目裡抽。</p>`}${tab==='subj'?`<div class="bk-src"><span>出處</span>${S.pick.sel.srcf.size?esc(srcfSummary()):'全部出處'}</div>`:''}`;}
function viewPractice(){
  if(!S.questions.size)return PT('practice','做題')+emptyBank();
  const P=S.pick,F=S.filter,tab=P.tab,T=pkTrees();
  const c=pCount(),scope=pkScope();
  const card=(k,t,d)=>{const b=pkBasket(k);const sum=b.length?'選了：'+b.slice(0,3).map(pkLabelOf).join('、')+(b.length>3?` 等 ${b.length} 項`:''):'還沒選';
    return `<button class="pk-tab ${tab===k?'on':''}" data-act="pk-tab" data-v="${k}" role="tab" aria-selected="${tab===k}"><b>${t}</b><span class="d">${d}</span><span class="s">${esc(sum)}</span></button>`;};
  const sum=srcfSummary();
  const nBase=tab==='subj'?pkBase('subj').length:0;
  const srcBox=tab==='subj'&&T.roots.src.length?`<div class="pk-srcf ${P.srcOpen?'open':''}">
      <button class="pk-srcf-h" data-act="pk-srcopen" aria-expanded="${P.srcOpen}"><span class="lbl">再選出處</span><span class="v">${sum?esc(sum):'全部出處'}<span class="sub">・從上面選出的 ${nBase.toLocaleString()} 題裡挑</span></span><span class="act">${P.srcOpen?'收起':sum?'修改':'限定出處'}</span></button>
      ${P.srcOpen?`<div class="pk-srcf-p"><div id="pk-srcf-cols">${pkColsHTML('srcf')}</div><div class="pk-srcf-f"><span class="hint">只列出上面選的內容裡有的出處，數字是其中的題數。不選＝全部出處。</span>${P.sel.srcf.size?'<button class="lnk2" data-act="pk-srcclr">清除出處</button>':''}<button class="btn sm" data-act="pk-srcopen">完成</button></div></div>`:''}
    </div>`:'';
  const stChips=PK_STATS.map(([k,v])=>{const on=P.st.has(k);const n=scope.reduce((a,q)=>a+(pkStatOK(q,k)?1:0),0);return `<button class="chip ${on?'on':''}" data-act="pk-st" data-v="${k}" aria-pressed="${on}">${v}<span class="n">${n.toLocaleString()}</span></button>`;}).join('');
  const one=pkOnePaper();
  return `${PT('practice','做題')}
  <div class="pkv">
  <div class="pk-main">
    <div class="pk-tabs" role="tablist" aria-label="選題方式">${card('src','依出處選','整份考卷、某幾年、某本書的某章')}${card('subj','依內容選','今天想練的科目、單元，可再限定出處')}</div>
    <label class="sbox pk-q">${IC_SEARCH}<input type="search" id="pkq" placeholder="${tab==='src'?'找出處：113、醫學(三)、Guyton…':'找單元：腎、cardio、Pharmacology…'}" value="${esc(P.q)}" autocomplete="off" aria-label="搜尋${tab==='src'?'出處':'單元'}"></label>
    <div id="pk-colwrap">${pkColsHTML()}</div>
    <p class="hint">點名稱往下一層，點方框勾選；勾上層等於整層都選。</p>
    ${srcBox}
  </div>
  <aside class="pk-side" aria-label="這回練習">
    <h2>這回練習</h2>
    <div class="pk-basket">${pkBasketHTML()}</div>
    <div class="pk-sec"><div class="lbl">只抽這些題目 <span class="hint">可複選；不選＝全部</span></div><div class="chips">${stChips}</div></div>
    <div class="pk-sec"><div class="lbl">模式</div>
      <div class="pk-modes"><button class="pk-mode ${F.mode==='practice'?'on':''}" data-act="pmode" data-v="practice" aria-pressed="${F.mode==='practice'}"><b>練習模式</b><span>每題作答後看詳解</span></button><button class="pk-mode ${F.mode==='exam'?'on':''}" data-act="pmode" data-v="exam" aria-pressed="${F.mode==='exam'}"><b>考試模式</b><span>交卷後才對答案</span></button></div>
      ${F.mode==='practice'?`<label class="check"><input type="checkbox" data-act="pauto" ${S.autoSubmit?'checked':''}>單選題點一下就直接作答</label>`:`<label class="pk-time">限時 <input type="number" min="1" id="ptime" value="${esc(F.timeLimit||'')}" placeholder="不限" aria-label="作答時間（分鐘）"> 分鐘 <button class="lnk2" data-act="ptimeauto">照題數估（每題 1.2 分鐘）</button></label>`}
      <label class="check"><input type="checkbox" data-act="pshuf" ${F.shuffleOpts?'checked':''}>選項隨機排序</label>
      ${one?`<label class="check pk-orig"><input type="checkbox" data-act="porig" ${P.orig?'checked':''} ${P.st.size?'disabled':''}>只選了一份考卷：照原卷題號順序、整份作答${P.st.size?'（有勾「只抽」時不適用）':''}</label>`:''}
    </div>
    <div class="pk-count"><div class="pk-m"><span class="pk-mm">符合 <b>${c.m.toLocaleString()}</b> 題</span><span>其中未作答 ${c.un.toLocaleString()} 題</span></div>
      <div class="stepper"><button data-act="pstep" data-v="-1" aria-label="少一題" ${c.n>0?'':'disabled'}>−</button><input type="number" min="0" max="${c.m}" id="pcount" value="${c.n}" inputmode="numeric" aria-label="題數"><button data-act="pstep" data-v="1" aria-label="多一題" ${c.n<c.m?'':'disabled'}>＋</button></div></div>
    <div class="chips pk-quick">${[10,20,40].filter(x=>x<c.m).map(x=>`<button class="chip sm ${c.n===x?'on':''}" data-act="pset" data-v="${x}">${x} 題</button>`).join('')}<button class="chip sm ${c.n===c.m&&c.m?'on':''}" data-act="pset" data-v="all">全部</button></div>
    <button class="btn pri big pk-go" data-act="start" ${c.n?'':'disabled'}>開始${F.mode==='exam'?'考試':'練習'}・<span id="pn">${c.n}</span> 題</button>
    <p class="hint">${pkOrig()?'照原卷題號順序出題。':'隨機抽題，沒做過的優先。'}</p>
  </aside>
  </div>`;
}
function pkRefreshCols(tab){if(tab==='srcf'){const w=$('#pk-srcf-cols');if(w)keepSK(()=>{w.innerHTML=pkColsHTML('srcf');});return;}const w=$('#pk-colwrap');if(w)keepSK(()=>{w.innerHTML=pkColsHTML();});}
