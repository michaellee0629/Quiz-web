"use strict";
/* 頁首與外觀設定、整頁 render、使用說明、做題首頁（範圍／標籤篩選） */

/* ============ render ============ */
const NAV=[['practice','做題'],['history','作答紀錄'],['notes','我的筆記'],['bank','題庫管理'],['help','使用說明']];
function renderNav(){const cur=S.view==='session'?'practice':S.view==='result'?(S.session&&S.session.fromHist?'history':'practice'):S.view;const cur2=cur==='import'?'bank':cur;const wbN=S.loaded?wbQs().length:0;$('#nav').innerHTML=NAV.map(([k,v])=>`<button class="${cur2===k?'on':''}" data-act="go" data-v="${k}" ${cur2===k?'aria-current="page"':''}>${v}${k==='history'&&wbN?`<span class="nav-n" title="錯題本 ${wbN} 題">${wbN}</span>`:''}</button>`).join('');}
/* 頁首右側的小統計（像共筆查閱系統的「共筆 630・考古 107」） */
function renderHStat(){const el=$('#hstat');if(!el)return;if(!S.questions.size){el.innerHTML='';return;}
  let done=0,noted=0;for(const q of allQs()){const r=st(q.id);if(r.right||r.wrong)done++;if((mine(q.id).note||'').trim())noted++;}
  const wbN=S.loaded?wbQs().length:0;
  el.innerHTML=`做過 ${done.toLocaleString()} / ${S.questions.size.toLocaleString()} 題・<a data-act="hwb">錯題本 ${wbN}</a>・<a data-act="go" data-v="notes">筆記 ${noted}</a>`;}
/* ----- 外觀：配色（8 組）＋深淺（淺色／深色／跟隨系統），分開選；記在這台裝置的瀏覽器 ----- */
const PALS=[["paper", "朱紅", "#F4EFE4", "#B23A2B", "#17181A", "#D9A35B"], ["indigo", "藍", "#EEF0F5", "#2F4A8A", "#13151D", "#8FA8F0"], ["wisteria", "紫", "#F2F0F7", "#6246A8", "#15131D", "#B7A2F0"], ["oolong", "琥珀", "#F6F0E6", "#9A5B13", "#18140F", "#E0A54B"], ["scrubs", "藍綠", "#EEF4F5", "#0F6E7A", "#0F1A1C", "#5CC6D3"], ["sheet", "玫瑰粉", "#F3F3F1", "#B8325A", "#131417", "#EB7F98"], ["marker", "螢光黃", "#FFFFFF", "#191B1E", "#121315", "#FFE45C"], ["ink", "黑白", "#F5F5F4", "#1A1A1A", "#111111", "#EDEDED"]];
const MODES=[['light','淺色'],['dark','深色'],['auto','跟隨系統']];
const _dm=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
function curPal(){const p=document.documentElement.getAttribute('data-pal');return PALS.some(x=>x[0]===p)?p:'paper';}
function curMode(){const m=document.documentElement.getAttribute('data-look');return m==='light'||m==='dark'?m:'auto';}
function applyLook(){const d=document.documentElement,m=curMode();d.setAttribute('data-mode',m==='auto'?(_dm&&_dm.matches?'dark':'light'):m);}
function setPal(p){document.documentElement.setAttribute('data-pal',p);try{localStorage.setItem('qb.pal',p);}catch(e){}renderAppear();}
function setMode(m){document.documentElement.setAttribute('data-look',m);try{localStorage.setItem('qb.mode',m);}catch(e){}applyLook();renderAppear();}
function renderAppear(){const el=$('#appear');if(!el||el.hidden)return;const p=curPal(),m=curMode(),dark=document.documentElement.getAttribute('data-mode')==='dark';
  el.innerHTML=`<h5>深淺</h5><div class="seg full lk-mode" role="radiogroup" aria-label="深淺">${MODES.map(([v,n])=>`<button class="${m===v?'on':''}" data-act="amode" data-v="${v}" role="radio" aria-checked="${m===v}">${n}</button>`).join('')}</div>
  <h5>配色</h5><div class="pals" role="radiogroup" aria-label="配色">${PALS.map(([v,w,lb,la,db,da])=>`<button class="pal ${p===v?'on':''}" data-act="apal" data-v="${v}" role="radio" aria-checked="${p===v}" aria-label="${w}"><span class="pal-sw" style="background:${dark?db:lb}"><i style="background:${dark?da:la}"></i></span><span class="pal-w">${w}</span></button>`).join('')}</div>
  <p class="hint">色塊是目前深淺下的底色與主色。「跟隨系統」：電腦或手機是淺色時用淺色、深色時自動換深色。設定記在這台裝置的瀏覽器。</p>`;}
function toggleAppear(force){const el=$('#appear'),b=$('#themebtn');if(!el)return;const open=force===undefined?el.hidden:force;el.hidden=!open;b.classList.toggle('on',open);b.setAttribute('aria-expanded',open?'true':'false');if(open)renderAppear();}
function renderThemeBtn(){renderAcct();}
document.addEventListener('click',e=>{const el=$('#appear');if(el&&!el.hidden&&!e.target.closest('#appear')&&!e.target.closest('#themebtn'))toggleAppear(false);},true);
try{_dm.addEventListener('change',()=>{applyLook();});}catch(e){}
function renderStatus(){
  const m={loading:['', '載入中…'],ok:['ok','已同步'],local:['warn','未連線・資料不會保存'],slow:['warn','連線較慢…'],err:['bad','資料庫連不上']}[S.status]||['',''];
  $('#status').innerHTML=S.importing?`<span class="dot warn"></span>匯入「${esc(S.importing.title)}」${S.importing.done}/${S.importing.total}…`:(S.dl?`<span class="dot warn"></span>題目下載中 ${S.dl.got.toLocaleString()}／${S.dl.total.toLocaleString()}…`:S.status==='ok'&&S.bodies===false?`<span class="dot warn"></span>題目下載中…`:`<span class="dot ${m[0]}"></span>${m[1]}`);
}
/* 重畫時保留各清單的捲動位置（有 data-sk 的區塊） */
function keepSK(fn){const m=new Map();$$('[data-sk]').forEach(e=>m.set(e.dataset.sk,[e.scrollTop,e.scrollLeft]));const v0=S.view,wy=window.scrollY;fn();
  $$('[data-sk]').forEach(e=>{const v=m.get(e.dataset.sk);if(v){e.scrollTop=v[0];e.scrollLeft=v[1];}});if(S.view===v0&&Math.abs(window.scrollY-wy)>1)window.scrollTo(0,wy);}
function render(){keepSK(_render);}
function viewWaitBodies(v){return `<h1>${v==='bank'?'題庫管理':'我的筆記'}</h1><div class="card wait-card"><p><b>題目內容下載中…</b></p><p class="muted">這台裝置第一次開，要先把題目存下來，之後打開就不用再等。做題不受影響，可以先去選題目做。</p></div>`;}
function _render(){
  renderNav();renderStatus();renderThemeBtn();
  const v=S.view;let h='';document.body.dataset.view=v;renderHStat();
  if(v==='practice')h=viewPractice();
  else if(v==='session')h=viewSession();
  else if(v==='result')h=viewResult();
  else if((v==='bank'||v==='notes')&&S.bodies===false)h=viewWaitBodies(v);
  else if(v==='bank')h=viewBank();
  else if(v==='import')h=viewImport();
  else if(v==='notes')h=viewNotes();
  else if(v==='history')h=viewHistory();
  else if(v==='help')h=viewHelp();
  $('#app').innerHTML=(!S.uid&&S.loaded&&!S.hideBanner?`<div class="banner">目前沒有登入：只看得到公開題目，筆記和作答紀錄不會保存。<a data-act="acct" style="cursor:pointer;text-decoration:underline">登入</a>　<a data-act="hidebanner" style="cursor:pointer" aria-label="關閉提示">✕</a></div>`:'')+h;
  if(v==='bank'&&S.bodies!==false)renderBankList();
  if(v==='notes'&&S.bodies!==false)renderNotesList();
  autosize();
  if(v==='help'||v==='notes')setTimeout(spyUpdate,0);
}
function autosize(){$$('textarea[data-note]:not([hidden])').forEach(t=>{t.style.height='auto';t.style.height=Math.max(70,t.scrollHeight+2)+'px';});}
function go(v){S.view=v;render();window.scrollTo(0,0);}

function emptyBank(){
  if(S.status==='local')return `<div class="card empty"><div class="empty-t">登入後才看得到題目</div><p class="muted">題庫存在雲端，要用 Claude 帳號（免費帳號也可以）登入才讀得到。請按右上角的「Sign in」登入，登入後會自動回到這裡。</p></div>`;
  if(!S.loaded)return `<div class="card empty"><div class="empty-t">題目載入中…</div><p class="muted">第一次打開要多等一下。</p></div>`;
  return `<div class="card empty"><div class="empty-t">題庫還是空的</div><p class="muted">先匯入一些題目吧——可以直接貼上考古題文字、上傳 JSON，或一題一題手動新增。</p>
  ${S.canEdit&&S.db?`<button class="btn pri big" data-act="go" data-v="import">前往匯入</button>`:'<p class="muted small">你目前只有檢視權限，請題庫擁有者先加入題目。</p>'}</div>`;
}

/* ----- practice setup ----- */
function ringSVG(pct,size,stroke,cls){const r=(size-stroke)/2,c=2*Math.PI*r,v=Math.max(0,Math.min(100,pct||0));
  return `<svg class="ring ${cls||''}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" class="rg-t" stroke-width="${stroke}"/><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" class="rg-a" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(c*v/100).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${size/2} ${size/2})"/></svg>`;}
function ratioBar(ok,bad,skip){const t=ok+bad+skip||1;return `<span class="rbar"><i class="ok" style="flex:${ok}"></i><i class="bad" style="flex:${bad}"></i><i class="na" style="flex:${skip}"></i>${ok+bad+skip?'':'<i class="na" style="flex:1"></i>'}</span>`;}
const PT_IC={practice:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',history:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',notes:'<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/>',bank:'<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v6c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-6"/><path d="M4.5 11.5v6c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-6"/>',result:'<path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5.5h2.5a2.5 2.5 0 0 1-2.8 3.4M7 5.5H4.5a2.5 2.5 0 0 0 2.8 3.4"/>',import:'<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.5 2.5 0 0 1 4.9.6c0 1.7-2.4 2.1-2.4 3.7"/><path d="M12 17h.01"/>'};
function PT(k,label,extra){return `<h1 class="pt"><span class="pt-ic"><svg viewBox="0 0 24 24">${PT_IC[k]}</svg></span><span>${label}</span>${extra||''}</h1>`;}
function spyUpdate(){const side=$('aside.side[data-spy]');if(!side)return;const links=[...side.querySelectorAll('[data-spyfor]')];let cur=null;
  for(const a of links){const t=document.getElementById(a.dataset.spyfor);if(!t)continue;if(t.getBoundingClientRect().top<=140)cur=a;else break;}
  if(!cur&&links.length)cur=links[0];links.forEach(a=>a.classList.toggle('on',a===cur));
  if(cur){const r=cur.getBoundingClientRect(),sr=side.getBoundingClientRect();if(r.top<sr.top||r.bottom>sr.bottom)cur.scrollIntoView({block:'nearest'});}}
window.addEventListener('scroll',()=>{if(S.view==='help'||S.view==='notes')requestAnimationFrame(spyUpdate);},{passive:true});
function viewHelp(){
  const sec=(ic,t,body)=>`<section class="card hsec" id="h-${ic}"><h2><span class="hs-ic"><svg viewBox="0 0 24 24">${PT_IC[ic]}</svg></span>${t}</h2>${body}</section>`;
  const toc=[['practice','開始做題'],['result','作答中與結果'],['history','作答紀錄與錯題本'],['notes','寫筆記'],['bank','題庫管理與匯入'],['help','外觀與其他']];
  return `${PT('help','使用說明')}
  <div class="twocol"><aside class="side" data-spy="help"><h4>目錄</h4>${toc.map(([k,t],i)=>`<a data-act="hjump" data-v="h-${k}" data-spyfor="h-${k}"><b>${i+1}</b><span>${t}</span></a>`).join('')}</aside><div class="twocol-main">
  ${sec('practice','開始做題',`<ol class="hl">
    <li><b>先選選法</b>：上方兩張卡片「依出處選」和「依內容選」是兩種各自獨立的選法，各自記住自己的選擇；按「開始練習」時用的是目前打開的那一種。</li>
    <li><b>依出處選</b>：一層一層點進去——醫師國考 → 年次 → 考卷；教科書・題庫書 → 書 → 章。點名稱往下一層，點方框勾選；勾上層等於整層都選。</li>
    <li><b>依內容選</b>：領域 → 科目 → 單元。內容選好後，下面的「再選出處」可以從這些題目的出處裡再挑：只會列出這些題目有的出處，數字是其中的題數；可以一層一層選到哪一年、哪一卷、哪本書的哪一章。不選＝全部出處。</li>
    <li><b>搜尋</b>：搜尋框可以用中文或英文找出處或單元，例如「腎」「cardio」「113」，找到的項目可以直接勾。</li>
    <li><b>這回練習</b>（右邊）：列出已選的範圍，每項都能按 × 移除。「只抽這些題目」可以複選未作答、答錯過、收藏、答對過；不選就是全部。</li>
    <li><b>模式</b>：練習模式每題作答後立刻看到對錯和詳解，可以寫筆記；考試模式全部作答完按「交卷」才公布答案，可以設定限時（分鐘），時間到會自動交卷。</li>
    <li><b>題數</b>：用 −／＋ 調整，或點「10 題」「20 題」「全部」。題目隨機抽出，沒做過的優先；勾「選項隨機排序」會打亂 ABCD 的順序。</li>
    <li><b>整份考卷</b>：在「依出處選」只勾一份考卷時，可以勾「照原卷題號順序、整份作答」，就像真的考那一份。</li>
  </ol>`)}
  ${sec('result','作答中與結果',`<ul class="hl">
    <li><b>上方進度條</b>一格代表一題：綠色答對、胭脂紅答錯、灰色未作答，下面有小圓點的是目前這題。點任一格可以直接跳過去。</li>
    <li><b>我用猜的</b>：練習模式答對後才會出現。按下去，這題即使答對也會收進錯題本。</li>
    <li><b>快捷鍵</b>：<kbd>A</kbd>–<kbd>H</kbd> 或 <kbd>1</kbd>–<kbd>8</kbd> 選答案、<kbd>Enter</kbd> 確認／下一題、<kbd>←</kbd><kbd>→</kbd> 換題。</li>
    <li><b>結果頁</b>：可以「重做錯題與未作答的題目」、「重做此次所有題目」或「回上頁」。下方「逐題檢討」點開任一題，可以看題目、解析並寫筆記。</li>
  </ul>`)}
  ${sec('history','作答紀錄與錯題本',`<ul class="hl">
    <li>每次作答都會自動記錄你的選項、對錯與用時，點一筆可以逐題回顧。</li>
    <li><b>錯題本</b>：答錯的題目會自動收進來；答對但按了「我用猜的」也會收進來。真的會了就按「移出」。</li>
    <li>錯題本可以依科目、出處、章節等標籤分組，每一組都能單獨「練習這組」。錯題本裡的題目不會顯示答案，點題幹打開才看得到。</li>
    <li>上方選單「作答紀錄」旁的紅色數字，是目前錯題本的題數。</li>
    <li>刪除作答紀錄時，只靠那些紀錄收進錯題本的題目會一起移出；刪除全部紀錄會清空錯題本。<b>筆記不會被刪除。</b></li>
  </ul>`)}
  ${sec('notes','寫筆記',`<ul class="hl">
    <li>作答後下方會出現「我的筆記」。按「✎ 編輯筆記」進入編輯，左邊打字、右邊即時預覽；寫完按「✓ 完成編輯」。筆記會自動儲存，只有你自己看得到；不要了可以按「刪除筆記」。</li>
    <li><b>工具列</b>：先選取文字再按，就會套上格式（標題、粗體、斜體、刪除線、螢光、清單、編號、引用、公式）。再按一次可以取消。按「? 語法」可以展開語法速查表。</li>
    <li><b>表格</b>：按「▦ 表格」用格子編輯；游標放在現有表格上再按，可以修改那張表。也可以直接從 Excel／Google 試算表複製貼上，會自動轉成表格。</li>
    <li><b>公式</b>：行內用 <code>$E=mc^2$</code>，獨立一行用 <code>$$ … $$</code>（LaTeX 語法）。</li>
    <li><b>「我的筆記」頁面</b>：所有寫過筆記的題目都整理在這裡，左側目錄依科目分組，點一下就跳到那則筆記。每題會列出選項，但正確答案預設蓋住，按「顯示答案」才會標出綠色。也可以搜尋、匯出，或把這些題目拿來練習。</li>
  </ul>`)}
  ${sec('bank','題庫管理與匯入',`<ul class="hl">
    <li>「題庫管理」<b>左邊</b>是常用檢視（全部、待檢查、沒有科目標籤、有我的筆記、收藏、答錯過）和出處、科目兩棵分類，點一下就只看那一類；<b>上方</b>可以搜尋，或依題型、有沒有圖表篩選、改排序。<b>中間</b>的表格列出題目，點題幹就在<b>右邊</b>看完整題目、答案與筆記，也可以直接加、刪標籤或按「編輯全文」。鍵盤 <kbd>J</kbd>／<kbd>K</kbd> 上下一題、<kbd>E</kbd> 編輯。視窗太窄時，點題幹會改用彈出視窗預覽。勾選多題後可以批次練習、加標籤、移除標籤或刪除。</li>
    <li><b>表格</b>：題目原本有表格時，在編輯題目的「題幹」或「解析」欄按右上角「▦ 表格」，就能用表格編輯器建立或修改，也可以直接從 Excel 貼一整塊進去。做題時會照表格顯示。</li>
    <li><b>待檢查</b>：題庫管理的篩選列會自動列出「疑似表格被壓平」或「提到圖片但沒有附圖」的題目，方便逐題按「編輯」修正。匯入預覽時也會先標出這類題目。這只是自動判斷，可能有誤報。</li>
    <li><b>匯入</b>：按「匯入題目」，可以貼上考古題文字、讀取 .txt／.md／.json 檔，先預覽確認再存進題庫。格式範例在匯入頁的「格式說明與範例」。</li>
    <li><b>標籤格式</b>：用 <code>分類:名稱</code>，例如 <code>科目:解剖學</code>、<code>出處:113 一階</code>。用 <code>/</code> 分子層，例如 <code>科目:解剖學/上肢</code>，做題時就能點開子分類。</li>
    <li><b>題號出處</b>：匯入文字時加一行 <code>題號：113-1醫學（一）第1題</code>，或在新增／編輯題目時填「題號出處」。有填的題目，題目上就不再重複顯示「出處」標籤，但仍可用出處標籤挑範圍。</li>
    <li><b>更正答案</b>：答案寫 <code>B/C</code>（或在編輯時勾「多個答案皆給分」），選其中任一個都算對。</li>
    <li><b>匯出</b>：題庫管理的「匯出」會產生 JSON 文字，按「複製」後自己存成檔案備份；之後在匯入頁的 JSON 分頁貼回即可還原。</li>
  </ul>`)}
  ${sec('help','外觀與其他',`<ul class="hl">
    <li>右上角「外觀」可以分開選<b>深淺</b>（淺色、深色、跟隨系統）和<b>配色</b>（朱紅、藍、紫、琥珀、藍綠、玫瑰粉、螢光黃、黑白，每種都有淺色和深色版本）。「跟隨系統」會跟著電腦或手機的深淺自動切換。設定記在這台裝置的瀏覽器。</li>
    <li>右上角的小圓點顯示連線狀態；「已同步」代表題目、筆記和紀錄都存在雲端。旁邊的「做過 N / 總題數」是整個題庫的進度，點「錯題本」「筆記」可以直接跳過去。</li>
  </ul>`)}</div></div>`;
}
S.tf={p:{cat:'科目',dom:'',q:'',open:new Map(),exmode:false},b:{cat:'科目',dom:'',q:'',open:new Map(),exmode:false}};
function subjDomains(parents){
  // parents: tree nodes of 科目 category -> [{name,n,u,groups:[{name,nodes,tags,n,u}]}]
  const by=new Map(parents.map(p=>[leaf(p.tag),p]));const used=new Set();const out=[];
  for(const d of TAG_GROUPS){const gs=[];
    for(const g of (d.groups||[])){const nodes=(g.subjects||[]).map(x=>by.get(x)).filter(Boolean);nodes.forEach(x=>used.add(x.tag));if(nodes.length)gs.push({name:g.name,nodes});}
    if(gs.length)out.push({name:d.name,groups:gs});}
  const rest=parents.filter(p=>!used.has(p.tag));
  if(rest.length)out.push({name:'其他',groups:[{name:'其他科目',nodes:rest}]});
  return out;
}
function countFor(tags){let n=0,u=0;if(!tags.length)return{n,u};for(const q of allQs()){if(q.tags.some(t=>tags.some(s=>tagMatch(t,s)))){n++;const r=st(q.id);if(!(r.right||r.wrong))u++;}}return{n,u};}
function selBarHTML(sel,scope){const prac=scope==='p';const g=tfCats(prac);
  const subj=g.find(x=>x.cat==='科目');const grpChips=[];const covered=new Set();
  if(subj)for(const d of subjDomains(subj.parents))for(const gr of d.groups){if(!gr.name||gr.nodes.length<2)continue;const tags=gr.nodes.map(n=>n.tag);if(tags.every(t=>sel.has(t))){tags.forEach(t=>covered.add(t));grpChips.push(`<button class="chip on sm" data-act="taggrp" data-scope="${scope}" data-tags="${esc(JSON.stringify(tags))}" title="取消整個群組">${esc(gr.name)}（${tags.length} 科）<span class="x">×</span></button>`);}}
  const X=prac?S.filter:S.bank;const yrOn=X.yr.from||X.yr.to;const tot=sel.size+X.ex.size+(yrOn?1:0);
  return `<div class="tf-sel">${tot?'':'<span class="tiny muted">尚未選擇標籤</span>'}${grpChips.join('')}${[...sel].filter(t=>!covered.has(t)).map(t=>`<button class="chip on sm" data-act="untag" data-scope="${scope}" data-tag="${esc(t)}" title="取消">${esc(tlabel(t))}<span class="x">×</span></button>`).join('')}${[...X.ex].map(t=>`<button class="chip ex sm" data-act="untag" data-scope="${scope}" data-tag="${esc(t)}" title="取消排除">不含 ${esc(tlabel(t))}<span class="x">×</span></button>`).join('')}${yrOn?`<button class="chip on sm" data-act="yrclr" data-scope="${scope}" title="取消年份限制">${esc(yrText(X.yr))}<span class="x">×</span></button>`:''}</div>${tot?`<button class="btn ghost sm tf-clr" data-act="clrtags" data-scope="${scope}">清除（${tot}）</button>`:''}`;
}
function tagFilterHTML(sel,scope){
  const prac=scope==='p';const T=S.tf[scope];
  const g=tfCats(prac);
  if(!g.length)return `<p class="muted small">還沒有任何標籤。匯入時加上「科目:解剖學/上肢」「出處:112期中」這類標籤，就能在這裡篩選；用「/」可以分出子分類。</p>`;
  if(!g.some(x=>x.cat===T.cat))T.cat=g[0].cat;
  const X=prac?S.filter:S.bank;
  const tabs=`<div class="tf-top"><div class="tf-tabs">${g.map(x=>{const k=[...sel,...X.ex].filter(t=>tagCat(t)===x.cat).length;return `<button class="${T.cat===x.cat&&!T.q.trim()?'on':''}" data-act="tftab" data-scope="${scope}" data-v="${esc(x.cat)}">${esc(x.cat)}${k?`<span class="dot">${k}</span>`:''}</button>`;}).join('')}</div>
<div class="seg tf-mode" title="點標籤時要「包含」還是「排除」；也可以直接在標籤上按右鍵排除"><button class="${T.exmode?'':'on'}" data-act="tfexmode" data-scope="${scope}" data-v="0">＋ 包含</button><button class="${T.exmode?'on ex':''}" data-act="tfexmode" data-scope="${scope}" data-v="1">− 排除</button></div>
<input type="search" class="tf-q" id="tfq-${scope}" placeholder="搜尋標籤，例如：腎、心衰竭" value="${esc(T.q)}" autocomplete="off"></div>`;
  return `<div class="tf">${tabs}${quickHTML(sel,scope,g)}<div class="tf-body" id="tfb-${scope}">${tfBody(sel,scope,g)}</div></div>`+(prac?statusHTML()+distHTML(filterQs(sel,S.filter.status,'',fopt('p'))):'')+(prac?`<p class="tiny muted" style="margin:10px 0 0">數字是「未作答／總題數」。點標籤名稱是選取，點右邊的 › 只展開子分類、不改變範圍；切到「− 排除」或在標籤上按右鍵，可以把它排除在範圍外。</p>`:'');
}
function tfCats(prac){const g=tagTree(allQs()).filter(x=>!(prac&&HIDE_IN_PRACTICE.includes(x.cat)));const i=g.findIndex(x=>x.cat==='科目');if(i>0)g.unshift(g.splice(i,1)[0]);return g;}
function tfBody(sel,scope,g){
  const prac=scope==='p';const T=S.tf[scope];const X=prac?S.filter:S.bank;
  g=g||tfCats(prac);
  const cnt=(o)=>prac?`<span class="n ${o.u?'':'zero'}" title="未作答 ${o.u} 題／共 ${o.n} 題">${o.u}/${o.n}</span>`:`<span class="n">${o.n}</span>`;
  const chip=(o,extra='',label)=>{const on=sel.has(o.tag),exd=X.ex.has(o.tag),part=!on&&!exd&&([...sel].some(x=>x!==o.tag&&tagMatch(x,o.tag))||[...X.ex].some(x=>x!==o.tag&&tagMatch(x,o.tag)));const kids=o.kids&&o.kids.length&&!label;
    return `<span class="chipw"><button class="chip ${on?'on':''} ${exd?'ex':''} ${part?'part':''} ${extra}" data-act="tag" data-scope="${scope}" data-tag="${esc(o.tag)}">${esc(label||leaf(o.tag))}${cnt(o)}</button>${kids?`<button class="chip-car ${isOpen(o)?'open':''}" data-act="tfopen" data-scope="${scope}" data-tag="${esc(o.tag)}" title="展開／收合子分類（不改變範圍）" aria-label="展開${esc(leaf(o.tag))}的子分類"><span>›</span></button>`:''}</span>`;};
  const isOpen=o=>T.open.has(o.tag)?T.open.get(o.tag):([...sel].some(x=>tagMatch(x,o.tag))||[...X.ex].some(x=>x!==o.tag&&tagMatch(x,o.tag)));
  const subRows=(nodes,depth,strict)=>{let h='';for(const o of nodes){if(!o.kids.length||!isOpen(o))continue;if(strict&&!T.open.get(o.tag)&&![...sel].some(x=>x!==o.tag&&tagMatch(x,o.tag)))continue;
    h+=`<div class="subchips" style="margin-left:${depth*16}px"><span class="subh">${esc(prettyVal(o.tag))} ›</span>${o.kids.map(k=>chip(k,'sub')).join('')}</div>`+subRows(o.kids,depth+1);}return h;};
  if(T.q.trim()){
    const q=T.q.trim().toLowerCase();const res=[];
    const walk=(nodes)=>{for(const o of nodes){if(tagVal(o.tag).toLowerCase().includes(q)||tagCat(o.tag).toLowerCase()===q)res.push(o);walk(o.kids);}};
    g.forEach(x=>walk(x.parents));
    if(!res.length)return `<p class="muted small" style="margin:6px 0">找不到符合「${esc(T.q)}」的標籤。</p>`;
    return `<p class="tf-hit">找到 ${res.length} 個符合「${esc(T.q.trim())}」的標籤，可以連續點選；清空搜尋框就回到分類瀏覽。</p><div class="chips">${res.slice(0,80).map(o=>chip(o,'',(tagCat(o.tag)==='科目'?'':tagCat(o.tag)+'：')+prettyVal(o.tag))).join('')}</div>${res.length>80?`<p class="tiny muted">只顯示前 80 個，請再縮小關鍵字。</p>`:''}`;
  }
  const x=g.find(y=>y.cat===T.cat)||g[0];
  if(x.cat!=='科目')return `<div class="chips">${x.parents.map(p=>chip(p)).join('')}</div>${subRows(x.parents,0)}`;
  const doms=subjDomains(x.parents);
  if(!doms.some(d=>d.name===T.dom)){const hit=doms.find(d=>d.groups.some(gr=>gr.nodes.some(isOpen)));T.dom=(hit||doms[0]).name;}
  const D=doms.find(d=>d.name===T.dom);
  const domTabs=doms.length>1?`<div class="seg tf-dom">${doms.map(d=>{const c=countFor(d.groups.flatMap(gr=>gr.nodes.map(n=>n.tag)));const k=d.groups.some(gr=>gr.nodes.some(isOpen));return `<button class="${d.name===T.dom?'on':''}" data-act="tfdom" data-scope="${scope}" data-v="${esc(d.name)}">${esc(d.name)} <span class="n">${prac?c.u+'/'+c.n:c.n}</span>${k?'<span class="dot"></span>':''}</button>`;}).join('')}</div>`:'';
  const rows=D.groups.map(gr=>{const tags=gr.nodes.map(n=>n.tag);
    if(!gr.name)return `<div class="grp flat"><div class="grp-b"><div class="chips">${gr.nodes.map(n=>chip(n)).join('')}</div>${subRows(gr.nodes,0)}</div></div>`;
    const c=countFor(tags);const all=tags.every(t=>sel.has(t));
    return `<div class="grp"><button class="grp-h ${all?'on':''}" data-act="taggrp" data-scope="${scope}" data-tags="${esc(JSON.stringify(tags))}" title="選取／取消整個「${esc(gr.name)}」"><b>${esc(gr.name)}</b><span class="n">${prac?c.u+'/'+c.n:c.n}</span></button>
      <div class="grp-b"><div class="chips">${gr.nodes.map(n=>chip(n)).join('')}</div>${subRows(gr.nodes,0,all&&tags.length>1)}</div></div>`;}).join('');
  return domTabs+`<div class="grps">${rows}</div>`;
}


function fopt(sc){const X=sc==='p'?S.filter:S.bank;return{ex:X.ex,yr:X.yr,papers:sc==='p'?S.pick.papers:null};}
function tlabel(t){return tagCat(t)==='科目'?prettyVal(t):tagCat(t)+'：'+prettyVal(t);}
function yrText(y){return y.from&&y.to?(y.from===y.to?y.from+' 年':y.from+'–'+y.to+' 年'):y.from?y.from+' 年以後':y.to+' 年以前';}
function toggleTag(sc,t,forceEx){const X=sc==='p'?S.filter:S.bank,set=X.tags,T=S.tf[sc];const exm=forceEx||T.exmode;
  if(X.ex.has(t))X.ex.delete(t);
  else if(exm){set.delete(t);for(const x of [...X.ex])if(tagMatch(x,t)||tagMatch(t,x))X.ex.delete(x);X.ex.add(t);}
  else if(set.has(t))set.delete(t);
  else{for(const x of [...set]){if(tagMatch(x,t)||tagMatch(t,x))set.delete(x);}set.add(t);T.open.delete(t);}
  if(sc==='p')S.filter.count='auto';S.bank.page=0;render();}
function quickHTML(sel,scope,g){const X=scope==='p'?S.filter:S.bank;const src=g.find(x=>x.cat==='出處');const ys=allYears();
  const roots=src?src.parents:[];const r1=roots.find(p=>leaf(p.tag)==='醫師國考一階'),r2=roots.find(p=>leaf(p.tag)==='醫師國考二階'),bk=roots.filter(p=>!/^醫師國考/.test(leaf(p.tag)));
  const q=(label,tags)=>{if(!tags.length)return '';const on=tags.every(t=>sel.has(t));const c=countFor(tags);return `<button class="chip sm ${on?'on':''}" data-act="taggrp" data-scope="${scope}" data-tags="${esc(JSON.stringify(tags))}">${esc(label)}<span class="n">${scope==='p'?c.u+'/'+c.n:c.n}</span></button>`;};
  const parts=[r1?q('國考一階',[r1.tag]):'',r2?q('國考二階',[r2.tag]):'',bk.length?q('教科書',bk.map(p=>p.tag)):''].join('');
  let yh='';if(ys.length){const mx=ys[ys.length-1];const opt=k=>`<select data-yr="${k}" data-scope="${scope}" aria-label="${k==='from'?'起始年份':'結束年份'}"><option value="0">不限</option>${ys.map(y=>`<option value="${y}" ${X.yr[k]===y?'selected':''}>${y}</option>`).join('')}</select>`;
    yh=`<span class="tfq-sep"></span><span class="tfq-l">年份</span>${opt('from')}<span class="muted small">至</span>${opt('to')}${[3,5,10].filter(n=>n<ys.length).map(n=>{const f=mx-n+1;return `<button class="chip sm ${X.yr.from===f&&!X.yr.to?'on':''}" data-act="yrq" data-scope="${scope}" data-v="${n}">近 ${n} 年</button>`;}).join('')}${X.yr.from||X.yr.to?'<span class="tiny muted">（只含國考題）</span>':''}`;}
  if(!parts&&!yh)return '';
  return `<div class="tf-quick"><span class="tfq-l">出處</span>${parts}${yh}</div>`;}
function statusHTML(){const F=S.filter,o=fopt('p');return `<div class="tf-status"><span class="tfq-l">作答狀態</span><div class="seg">${STATUSES.map(([k,v])=>`<button class="${F.status===k?'on':''}" data-act="pstatus" data-v="${k}">${v}<span class="n">${filterQs(F.tags,k,'',o).length}</span></button>`).join('')}</div></div>`;}
function distHTML(list){if(!list.length)return '';
  const path=q=>{const t=q.tags.find(t=>tagCat(t)==='科目');return t?tagVal(t).split('/'):['未分類'];};
  const P=list.map(path);let d=0;
  while(d<3){const ks=new Set(P.map(p=>p.slice(0,d+1).join('/')));if(ks.size>1)break;if(!P.some(p=>p.length>d+1))break;d++;}
  const m=new Map();for(const p of P){const k=p.length>d?p.slice(0,d+1).join('/'):p.join('/')+'/（未細分）';m.set(k,(m.get(k)||0)+1);}
  let it=[...m.entries()].map(([k,n])=>({k,n,label:k.split('/').pop()})).sort((a,b)=>b.n-a.n);
  if(it.length>7){const rest=it.slice(6);it=it.slice(0,6);it.push({k:'__o',n:rest.reduce((s,x)=>s+x.n,0),label:'其他 '+rest.length+' 項',o:true});}
  const tot=list.length,pc=n=>Math.round(n/tot*100),col=(x,i)=>x.o?'var(--s0)':'var(--s'+(i+1)+')';
  const parent=d?P[0].slice(0,d).join(' › '):'';
  return `<div class="dist"><div class="dist-h">目前範圍 <b>${tot}</b> 題・${d?esc(parent)+' 的子分類':'科目'}分佈</div><div class="dist-bar" role="img" aria-label="${esc(it.map(x=>x.label+' '+x.n+' 題').join('，'))}">${it.map((x,i)=>`<i style="flex:${x.n};background:${col(x,i)}" title="${esc(x.label)}：${x.n} 題（${pc(x.n)}%）"></i>`).join('')}</div><div class="dist-lg">${it.map((x,i)=>`<span><i style="background:${col(x,i)}"></i>${esc(x.label)} <b>${x.n}</b><em>${pc(x.n)}%</em></span>`).join('')}</div></div>`;}
