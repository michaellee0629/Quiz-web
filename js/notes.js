"use strict";
/* Markdown 顯示、筆記編輯器與表格工具、「我的筆記」頁 */

/* ===== markdown extensions: math, highlight, sup/sub, footnotes, alerts ===== */
const escA=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const mathTag=(tex,disp,inline)=>disp?`<span class="math math-d${inline?'':' math-b'}" data-tex="${escA(tex.trim())}" data-d="1"></span>`:`<span class="math" data-tex="${escA(tex.trim())}"></span>`;
if(window.marked)try{marked.use({extensions:[
  {name:'blockMath',level:'block',start(src){const i=src.search(/\$\$|\\\[/);return i<0?undefined:i;},
    tokenizer(src){const m=/^ {0,3}\$\$([\s\S]+?)\$\$[ \t]*(?:\n+|$)/.exec(src)||/^ {0,3}\\\[([\s\S]+?)\\\][ \t]*(?:\n+|$)/.exec(src);if(m)return{type:'blockMath',raw:m[0],text:m[1]};},
    renderer(t){return '<p>'+mathTag(t.text,true)+'</p>\n';}},
  {name:'inlineMath',level:'inline',start(src){const i=src.search(/\$|\\\(/);return i<0?undefined:i;},
    tokenizer(src){let m=/^\$\$([\s\S]+?)\$\$/.exec(src);if(m)return{type:'inlineMath',raw:m[0],text:m[1],d:true};
      m=/^\\\[([\s\S]+?)\\\]/.exec(src);if(m)return{type:'inlineMath',raw:m[0],text:m[1],d:true};
      m=/^\\\(([\s\S]+?)\\\)/.exec(src);if(m)return{type:'inlineMath',raw:m[0],text:m[1]};
      m=/^\$(?![\s$])((?:\\.|[^\\$\n])+?)(?<!\s)\$(?!\d)/.exec(src);if(m)return{type:'inlineMath',raw:m[0],text:m[1]};},
    renderer(t){return mathTag(t.text,!!t.d,true);}},
  {name:'hilite',level:'inline',start(src){const i=src.indexOf('==');return i<0?undefined:i;},
    tokenizer(src){const m=/^==(?=\S)([\s\S]*?\S)==/.exec(src);if(m)return{type:'hilite',raw:m[0],tokens:this.lexer.inlineTokens(m[1])};},
    renderer(t){return '<mark>'+this.parser.parseInline(t.tokens)+'</mark>';}},
  {name:'sup',level:'inline',start(src){const i=src.indexOf('^');return i<0?undefined:i;},
    tokenizer(src){const m=/^\^([^\s^]+)\^/.exec(src);if(m)return{type:'sup',raw:m[0],tokens:this.lexer.inlineTokens(m[1])};},
    renderer(t){return '<sup>'+this.parser.parseInline(t.tokens)+'</sup>';}},
  {name:'sub2',level:'inline',start(src){for(let i=src.indexOf('_');i>=0;i=src.indexOf('_',i+1)){if(i>0&&/[\p{L}\p{N})\]]/u.test(src[i-1]))return i;}return undefined;},
    tokenizer(src,tokens){const m=/^_(?:\{([^{}\n]+)\}|([A-Za-z0-9]+))/.exec(src);if(!m)return;const prev=tokens&&tokens.length?String(tokens[tokens.length-1].raw||''):'';if(!/[\p{L}\p{N})\]]$/u.test(prev))return;return{type:'sub',raw:m[0],tokens:this.lexer.inlineTokens(m[1]||m[2])};}},
  {name:'sub',level:'inline',start(src){const i=src.search(/~(?!~)/);return i<0?undefined:i;},
    tokenizer(src){const m=/^~(?!~)([^\s~]+)~(?!~)/.exec(src);if(m)return{type:'sub',raw:m[0],tokens:this.lexer.inlineTokens(m[1])};},
    renderer(t){return '<sub>'+this.parser.parseInline(t.tokens)+'</sub>';}},
],renderer:{checkbox(c){return c?'[x] ':'[ ] ';}}});}catch(e){console.warn(e);}
/* KaTeX lazy loader */
let _kx=null;
function loadKatex(){if(window.katex)return Promise.resolve();if(_kx)return _kx;
  _kx=new Promise((res,rej)=>{const l=document.createElement('link');l.rel='stylesheet';l.href='katex/katex.css';document.head.appendChild(l);
    const s=document.createElement('script');s.src='katex/katex.min.js';s.onload=()=>res();s.onerror=()=>{_kx=null;rej();};document.head.appendChild(s);});return _kx;}
function renderMath(root){const els=[...(root||document).querySelectorAll('.math:not([data-done])')];if(!els.length)return;
  loadKatex().then(()=>{for(const el of els){if(el.dataset.done)continue;try{katex.render(el.dataset.tex||'',el,{displayMode:!!el.dataset.d,throwOnError:false,strict:'ignore',trust:false});}catch(e){el.textContent=el.dataset.tex;}el.dataset.done='1';}})
  .catch(()=>{for(const el of els){el.textContent=(el.dataset.d?'$$':'$')+el.dataset.tex+(el.dataset.d?'$$':'$');el.classList.add('math-err');}});}
try{new MutationObserver(ms=>{for(const m of ms)if(m.addedNodes.length){renderMath(document);break;}}).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}

/* ===== note editor toolbar & table builder ===== */
const MDBAR=[['h1','H1','一級標題'],['h2','H2','二級標題'],['h3','H3','三級標題'],['|'],['bold','<b>B</b>','粗體'],['italic','<i>I</i>','斜體'],['strike','<s>S</s>','刪除線'],['mark','<span class="mk">螢光</span>','螢光'],['|'],['ul','• 清單','項目清單'],['ol','1. 編號','編號清單'],['quote','❝ 引用','引用'],['|'],['math','∑ 公式','行內公式'],['mathb','∑∑ 區塊','區塊公式'],['table','▦ 表格','插入／編輯表格'],['help','? 語法','Markdown 語法說明']];
function mdBarHTML(id){return `<div class="mdbar">${MDBAR.map(b=>b[0]==='|'?'<span class="mdsep"></span>':`<button type="button" class="mdb" data-md="${b[0]}" data-id="${id}" title="${b[2]}">${b[1]}</button>`).join('')}</div>
  <div class="mdhelp" hidden>
    <div><code># 標題</code> <code>## 標題</code> <code>### 標題</code></div>
    <div><code>**粗體**</code> <code>*斜體*</code> <code>~~刪除線~~</code> <code>==螢光==</code> <code>x^2^</code> 上標 <code>x_i</code>、<code>H_{2}O</code> 下標</div>
    <div><code>- 項目</code> 清單・<code>1. 項目</code> 編號（下一行不加符號就結束清單；開頭空兩格可續寫同一項）</div>
    <div><code>&gt; 文字</code> 引用・<code>---</code> 分隔線・<code>\`程式碼\`</code>・<code>[文字](網址)</code> 連結</div>
    <div><code>$E=mc^2$</code> 行內公式・<code>$$ … $$</code> 獨立公式（LaTeX 語法）</div>
    <div>表格：按工具列「▦ 表格」，或直接從 Excel／Google 試算表複製貼上，會自動轉成表格。</div>
  </div>`;}
function mdSet(t,v,s0,s1){t.value=v;t.focus();t.setSelectionRange(s0,s1);t.dispatchEvent(new Event('input',{bubbles:true}));}
function mdWrap(t,pre,post,ph){const v=t.value,a=t.selectionStart,b=t.selectionEnd;let sel=v.slice(a,b);
  if(sel&&v.slice(a-pre.length,a)===pre&&v.slice(b,b+post.length)===post){return mdSet(t,v.slice(0,a-pre.length)+sel+v.slice(b+post.length),a-pre.length,b-pre.length);}
  sel=sel||ph;mdSet(t,v.slice(0,a)+pre+sel+post+v.slice(b),a+pre.length,a+pre.length+sel.length);}
function mdLines(t,fn){const v=t.value,a=t.selectionStart,b=t.selectionEnd;const ls=v.lastIndexOf('\n',a-1)+1;let le=v.indexOf('\n',b);if(le<0)le=v.length;
  const lines=v.slice(ls,le).split('\n');const out=fn(lines).join('\n');mdSet(t,v.slice(0,ls)+out+v.slice(le),ls,ls+out.length);}
function mdPrefix(t,re,make){mdLines(t,lines=>{const all=lines.filter(l=>l.trim()).every(l=>re.test(l));let n=0;return lines.map(l=>{if(!l.trim())return l;const base=l.replace(/^\s*(#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s?)/,'');return all?l.replace(re,''):make(base,++n);});});}
function mdApply(t,k){
  if(k==='h1'||k==='h2'||k==='h3'){const h='#'.repeat(+k[1])+' ';return mdPrefix(t,new RegExp('^'+h.replace(/ $/,'\\s+')),b=>h+b);}
  if(k==='bold')return mdWrap(t,'**','**','粗體文字');
  if(k==='italic')return mdWrap(t,'*','*','斜體文字');
  if(k==='strike')return mdWrap(t,'~~','~~','文字');
  if(k==='mark')return mdWrap(t,'==','==','重點');
  if(k==='math')return mdWrap(t,'$','$','x^2');
  if(k==='mathb'){const v=t.value,a=t.selectionStart,b=t.selectionEnd,sel=v.slice(a,b)||'\\frac{a}{b}';const pre=(a&&v[a-1]!=='\n'?'\n':'')+'$$\n',post='\n$$'+(v[b]&&v[b]!=='\n'?'\n':'');return mdSet(t,v.slice(0,a)+pre+sel+post+v.slice(b),a+pre.length,a+pre.length+sel.length);}
  if(k==='ul')return mdPrefix(t,/^\s*[-*+]\s+/,b=>'- '+b);
  if(k==='ol')return mdPrefix(t,/^\s*\d+[.)]\s+/,(b,n)=>n+'. '+b);
  if(k==='quote')return mdPrefix(t,/^\s*>\s?/,b=>'> '+b);
}
document.addEventListener('mousedown',e=>{const b=e.target.closest('.mdb');if(!b)return;e.preventDefault();
  const box=b.closest('[data-nbox]');const t=box&&box.querySelector('textarea[data-note]');if(!t)return;const k=b.dataset.md;
  if(k==='help'){const h=box.querySelector('.mdhelp');h.hidden=!h.hidden;b.classList.toggle('on',!h.hidden);return;}
  if(k==='table'){openTable(t);return;}
  mdApply(t,k);});
/* table builder */
function tblParseRow(l){l=l.trim().replace(/^\|/,'').replace(/\|$/,'');const out=[];let cur='';for(let i=0;i<l.length;i++){if(l[i]==='\\'&&l[i+1]==='|'){cur+='|';i++;}else if(l[i]==='|'){out.push(cur.trim());cur='';}else cur+=l[i];}out.push(cur.trim());return out;}
function tblFind(v,pos){const lines=v.split('\n');let off=0,idx=-1;for(let i=0;i<lines.length;i++){if(pos<=off+lines[i].length){idx=i;break;}off+=lines[i].length+1;}
  if(idx<0||!/^\s*\|/.test(lines[idx]))return null;let s=idx,e=idx;while(s>0&&/^\s*\|/.test(lines[s-1]))s--;while(e<lines.length-1&&/^\s*\|/.test(lines[e+1]))e++;
  if(e-s<1||!/^\s*\|?\s*:?-{2,}/.test(lines[s+1]))return null;
  const head=tblParseRow(lines[s]),seps=tblParseRow(lines[s+1]),body=lines.slice(s+2,e+1).map(tblParseRow);const nc=head.length;
  const fix=r=>{r=r.slice(0,nc);while(r.length<nc)r.push('');return r;};
  const align=fix(seps).map(x=>/^:-+:$/.test(x)?'c':/-+:$/.test(x)?'r':'l');
  let start=0;for(let i=0;i<s;i++)start+=lines[i].length+1;let end=start;for(let i=s;i<=e;i++)end+=lines[i].length+1;end--;
  const hr=head.some(c=>c!==''),rows=hr?[fix(head),...body.map(fix)]:body.map(fix);
  const hc=body.length>0&&body.every(r=>/^\*\*[\s\S]+\*\*$/.test(r[0]||''));
  if(hc)rows.forEach((r,i)=>{if(i===0&&hr)return;r[0]=String(r[0]).replace(/^\*\*([\s\S]+)\*\*$/,'$1');});
  if(!rows.length)rows.push(Array(nc).fill(''));
  return{rows,align,hr,hc,range:[start,end]};}
function tblMD(T0){const nc0=T0.rows[0].length;const hr=T0.hr!==false;let rows=T0.rows.map(r=>r.slice());
  if(T0.hc)rows=rows.map((r,i)=>{if(i===0&&hr)return r;const c=String(r[0]||'').trim();r[0]=c?'**'+c+'**':c;return r;});
  if(!hr)rows=[Array(nc0).fill(''),...rows];const T={rows,align:T0.align};
  const esc=c=>String(c||'').replace(/\|/g,'\\|').replace(/\n/g,' ');const nc=T.rows[0].length;
  const w=[...Array(nc).keys()].map(j=>Math.max(3,...T.rows.map(r=>esc(r[j]).length)));
  const line=r=>'| '+r.map((c,j)=>esc(c)).join(' | ')+' |';
  const sep='| '+T.align.map((a,j)=>a==='c'?':'+'-'.repeat(Math.max(1,w[j]-2))+':':a==='r'?'-'.repeat(Math.max(2,w[j]-1))+':':'-'.repeat(w[j])).join(' | ')+' |';
  return [line(T.rows[0]),sep,...T.rows.slice(1).map(line)].join('\n');}
function openTable(t){const f=tblFind(t.value,t.selectionStart);
  S.noteHold=true;S.tbl=f?{t,id:t.dataset.note,rows:f.rows,align:f.align,hr:f.hr,hc:f.hc,range:f.range,edit:true}:{t,id:t.dataset.note,rows:[['','',''],['','',''],['','','']],align:['l','l','l'],hr:true,hc:false,range:null,edit:false,pos:[t.selectionStart,t.selectionEnd]};
  renderTable();}
const AL_ICON={l:'<svg viewBox="0 0 16 16"><path d="M2 3h12M2 6.5h8M2 10h12M2 13.5h8"/></svg>',c:'<svg viewBox="0 0 16 16"><path d="M2 3h12M4 6.5h8M2 10h12M4 13.5h8"/></svg>',r:'<svg viewBox="0 0 16 16"><path d="M2 3h12M6 6.5h8M2 10h12M6 13.5h8"/></svg>'};
const AL_NAME={l:'靠左對齊',c:'置中',r:'靠右對齊'};
function renderTable(){const T=S.tbl;if(!T)return;const nc=T.rows[0].length;
  openModal2(`<div class="mhead"><h2>${T.edit?'編輯表格':'插入表格'}</h2><button class="btn ghost sm" data-act="close2">✕</button></div>
  <div class="tbl-opts"><label class="check" style="margin:0"><input type="checkbox" data-act="tbl-hr" ${T.hr?'checked':''}>第一列是標題列</label><label class="check" style="margin:0"><input type="checkbox" data-act="tbl-hc" ${T.hc?'checked':''}>第一欄是標題欄</label><span class="small muted" style="margin-left:auto">可從 Excel／Google 試算表複製一整塊貼到任一格</span></div>
  <div class="tbled-wrap"><table class="tbled"><thead><tr><th class="tbl-c"></th>${T.align.map((a,j)=>`<th><div class="tbl-colh"><span class="alseg">${['l','c','r'].map(k=>`<button class="${a===k?'on':''}" data-act="tbl-al" data-j="${j}" data-v="${k}" title="${AL_NAME[k]}" aria-label="${AL_NAME[k]}">${AL_ICON[k]}</button>`).join('')}</span>${nc>1?`<button class="btn sm ghost tbl-x" data-act="tbl-dc" data-j="${j}" title="刪除此欄">✕</button>`:''}</div></th>`).join('')}<th class="tbl-c"></th></tr></thead>
  <tbody>${T.rows.map((r,i)=>`<tr><td class="tbl-c tiny muted">${i+1}</td>${r.map((c,j)=>{const h=(T.hr&&i===0)||(T.hc&&j===0);return `<td><input type="text" class="${h?'th':''}" data-tc="${i},${j}" value="${esc(c)}" style="text-align:${T.align[j]==='c'?'center':T.align[j]==='r'?'right':'left'}"></td>`;}).join('')}<td class="tbl-c">${T.rows.length>1?`<button class="btn sm ghost tbl-x" data-act="tbl-dr" data-i="${i}" title="刪除此列">✕</button>`:''}</td></tr>`).join('')}</tbody></table></div>
  <div class="row-btns" style="margin-top:10px"><button class="btn sm" data-act="tbl-ar">＋ 新增一列</button><button class="btn sm" data-act="tbl-ac">＋ 新增一欄</button><span class="spacer"></span><button class="btn" data-act="close2">取消</button><button class="btn pri" data-act="tbl-ok">${T.edit?'更新表格':'插入表格'}</button></div>`,'tblbox');
  const first=$('#modal2 input[data-tc]');if(first&&!T._focused){first.focus();T._focused=true;}}
function tblSync(){const T=S.tbl;if(!T)return;$$('#modal2 input[data-tc]').forEach(inp=>{const[i,j]=inp.dataset.tc.split(',').map(Number);if(T.rows[i])T.rows[i][j]=inp.value;});}
function tblDone(){const T=S.tbl;if(!T)return;tblSync();{const keep=T.rows.filter((r,i)=>(T.hr&&i===0)||r.some(c=>String(c).trim()));T.rows=keep.length?keep:[T.rows[0]];}const md=tblMD(T);let t=T.t;if(!document.body.contains(t))t=$(`textarea[data-note="${T.id}"]`);
  S.tbl=null;closeModal2();S.noteHold=false;if(!t)return;
  const box=t.closest('[data-nbox]');if(box&&!box.classList.contains('editing')){box.classList.add('editing');t.hidden=false;}
  const v=t.value;let a,b;if(T.range){[a,b]=T.range;}else{[a,b]=T.pos;}
  const pre=T.range?'':(a&&v[a-1]!=='\n'?'\n\n':(a>1&&v[a-2]!=='\n'&&a?'\n':'')),post=T.range?'':(v[b]&&v[b]!=='\n'?'\n\n':'');
  mdSet(t,v.slice(0,a)+pre+md+post+v.slice(b),a+pre.length+md.length,a+pre.length+md.length);}
function tsvToMD(txt){const rows=txt.replace(/\r/g,'').replace(/\n+$/,'').split('\n').map(l=>l.split('\t'));const nc=Math.max(...rows.map(r=>r.length));
  rows.forEach(r=>{while(r.length<nc)r.push('');});return tblMD({rows,align:Array(nc).fill('l')});}
document.addEventListener('paste',e=>{const t=e.target;const txt=(e.clipboardData&&e.clipboardData.getData('text/plain'))||'';
  if(t.matches&&t.matches('#modal2 input[data-tc]')&&S.tbl&&/\t|\n/.test(txt.trim())){e.preventDefault();tblSync();const[i0,j0]=t.dataset.tc.split(',').map(Number);
    const rows=txt.replace(/\r/g,'').replace(/\n+$/,'').split('\n').map(l=>l.split('\t'));const T=S.tbl;
    rows.forEach((r,di)=>{const i=i0+di;while(T.rows.length<=i)T.rows.push(Array(T.rows[0].length).fill(''));r.forEach((c,dj)=>{const j=j0+dj;if(j>=T.rows[0].length){T.rows.forEach(x=>x.push(''));T.align.push('l');}T.rows[i][j]=c.trim();});});
    renderTable();return;}
  if(t.matches&&t.matches('textarea[data-note]')&&txt.includes('\t')&&txt.trim().includes('\n')){e.preventDefault();const md=tsvToMD(txt);const v=t.value,a=t.selectionStart,b=t.selectionEnd;
    const pre=a&&v[a-1]!=='\n'?'\n\n':'',post=v[b]&&v[b]!=='\n'?'\n\n':'';mdSet(t,v.slice(0,a)+pre+md+post+v.slice(b),a+pre.length+md.length,a+pre.length+md.length);toast('已把試算表內容轉成表格');}
});

function mdTables(html){if(html.indexOf('<table')<0)return html;const tp=document.createElement('template');tp.innerHTML=html;
  tp.content.querySelectorAll('table').forEach(tb=>{const th=tb.querySelector('thead');if(th&&[...th.querySelectorAll('th')].every(x=>!x.textContent.trim()))th.remove();
    const rows=[...tb.querySelectorAll('tbody tr')];if(rows.length&&rows.every(r=>{const c=r.cells[0];return c&&c.childNodes.length===1&&c.firstChild.nodeName==='STRONG';})){rows.forEach(r=>{const c=r.cells[0],h=document.createElement('th');h.className='rowh';h.innerHTML=c.firstChild.innerHTML;if(c.getAttribute('align'))h.setAttribute('align',c.getAttribute('align'));c.replaceWith(h);});}
    const hh=tb.querySelector('thead tr');if(hh&&rows.length&&tb.querySelector('th.rowh'))hh.cells[0]&&hh.cells[0].classList.add('rowh');});
  return tp.innerHTML;}
function mdPre(src){const out=[];let mode='',fence=null;
  for(const ln of src.replace(/\r\n?/g,'\n').split('\n')){
    const f=ln.match(/^\s{0,3}(`{3,}|~{3,})/);if(fence==='$$'){out.push(ln);if(/\$\$\s*$/.test(ln))fence=null;continue;}if(fence){out.push(ln);if(f&&f[1][0]===fence[0]&&f[1].length>=fence.length)fence=null;continue;}if(f){fence=f[1];mode='';out.push(ln);continue;}
    if(/^\s{0,3}\$\$/.test(ln)&&!/\$\$.*\$\$/.test(ln.trim())){fence='$$';mode='';out.push(ln);continue;}
    if(!ln.trim()){mode='';out.push(ln);continue;}
    const isList=/^\s*([-*+]|\d{1,9}[.)])\s+/.test(ln),isQuote=/^\s{0,3}>/.test(ln),indented=/^\s/.test(ln);
    if(mode==='list'&&!isList&&!indented)out.push('');
    else if(mode==='quote'&&!isQuote)out.push('');
    out.push(ln);mode=isList?'list':isQuote?'quote':(mode==='list'&&indented?'list':'');}
  return out.join('\n');}
function md(src){src=mdPre(String(src||''));try{if(window.marked&&window.DOMPurify){return mdTables(DOMPurify.sanitize(marked.parse(src,{breaks:true,gfm:true}),{FORBID_TAGS:['details','summary','kbd']}));}}catch(e){console.warn(e);}return '<p style="white-space:pre-wrap">'+esc(src)+'</p>';}
if(window.DOMPurify)try{DOMPurify.addHook('afterSanitizeAttributes',n=>{if(n.tagName==='A'){n.setAttribute('target','_blank');n.setAttribute('rel','noopener noreferrer');}});}catch(e){}
function noteBox(q){const m=mine(q.id),has=!!(m.note||'').trim();
  return `<div class="note" data-nbox="${q.id}"><div class="note-h"><span>我的筆記 <span class="mdtag">Markdown・LaTeX</span></span><span><span class="saved" data-saved="${q.id}"></span><button class="btn sm ghost danger nb-del" data-act="note-del" data-id="${q.id}" ${has?'':'hidden'}>刪除筆記</button><button class="btn sm nb-edit" data-act="note-edit" data-id="${q.id}">✎ 編輯筆記</button><button class="btn sm nb-done" data-act="note-done" data-id="${q.id}">✓ 完成編輯</button></span></div>
  ${mdBarHTML(q.id)}
  <div class="md" data-act="note-edit" data-id="${q.id}" ${has?'':'hidden'}>${has?md(m.note):''}</div>
  <textarea data-note="${q.id}" hidden>${esc(m.note||'')}</textarea></div>`;}
function flushNote(t){const id=t.dataset.note;if(noteTimers[id]){clearTimeout(noteTimers[id]);noteTimers[id]=null;setMine(id,{...mine(id),note:t.value});$$(`[data-saved="${id}"]`).forEach(x=>x.textContent=S.uid?'已儲存':'未登入，不會保存');}}
function showNoteView(box){box.classList.remove('editing');const t=box.querySelector('textarea[data-note]'),v=box.querySelector('.md');if(!t||!v)return;const val=t.value;
  {const d=box.querySelector('.nb-del');if(d)d.hidden=!val.trim();}
  if(val.trim()){v.innerHTML=md(val);v.hidden=false;t.hidden=true;let b=box.querySelector('[data-act="note-edit"].btn');if(!b){box.querySelector('.note-h > span:last-child').insertAdjacentHTML('beforeend',` <button class="btn sm" data-act="note-edit" data-id="${t.dataset.note}">✎ 編輯筆記</button>`);}else b.hidden=false;}
  else{v.hidden=true;v.innerHTML='';t.hidden=true;const b=box.querySelector('[data-act="note-edit"].btn');if(b)b.hidden=false;}}

/* ----- session ----- */
function curItem(){const s=S.session;return s&&s.items[s.idx];}
function fmtLeft(ms){ms=Math.max(0,ms);const t=Math.ceil(ms/1000),h=Math.floor(t/3600),m=Math.floor(t%3600/60),sec=t%60;const p=n=>String(n).padStart(2,'0');return (h?h+':'+p(m):p(m))+':'+p(sec);}
setInterval(()=>{const s=S.session;if(!s||!s.deadline||s.finished)return;const left=s.deadline-Date.now();const el=$('#timer');
  if(el){el.textContent=fmtLeft(left);el.classList.toggle('warn',left<5*60000);el.classList.toggle('crit',left<60000);}
  if(left<=0){s.finished=true;closeModal();toast('時間到，已自動交卷');s.finished=false;finishSession();}},500);

/* ----- notes ----- */
function viewNotes(){
  const n=allQs().filter(q=>(mine(q.id).note||'').trim()).length;
  return `${PT('notes','我的筆記',`<span class="hcount">${n} 題有筆記</span>`)}
  <div class="toolbar"><div class="sbox"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="nsearch" placeholder="搜尋筆記或題目…" value="${esc(S.notesSearch)}"></div><button class="btn pri" data-act="npractice" ${n?'':'disabled'}>練習這些題目</button>${n?`<button class="btn" data-act="nexport">匯出筆記</button>`:''}</div>
  <div class="twocol"><aside class="side" id="notes-side" data-spy="notes"></aside><div class="twocol-main" id="notes-list"></div></div>`;
}
function notedQs(){const s=S.notesSearch.trim().toLowerCase();return allQs().filter(q=>{const nt=(mine(q.id).note||'').trim();if(!nt)return false;return !s||(nt+' '+q.stem+' '+q.tags.join(' ')).toLowerCase().includes(s);});}
function renderNotesList(){
  const el=$('#notes-list');if(!el)return;const list=notedQs();const side=$('#notes-side');
  if(side){const grp=new Map();for(const q of list){const t=q.tags.find(t=>tagCat(t)==='科目');const g=t?tagVal(t).split('/')[0]:'未分類';if(!grp.has(g))grp.set(g,[]);grp.get(g).push(q);}
    const keys=[...grp.keys()].sort((a,b)=>a==='未分類'?1:b==='未分類'?-1:a.localeCompare(b,'zh-Hant'));let k=0;
    side.innerHTML=list.length?keys.map(g=>`<h4>${esc(g)}<span>${grp.get(g).length}</span></h4>${grp.get(g).map(q=>{k++;return `<a data-act="ncjump" data-v="nc-${q.id}" data-spyfor="nc-${q.id}" class="nodot"><span>${esc(clip(q.stem,34))}</span></a>`;}).join('')}`).join(''):'<p class="tiny muted">沒有筆記</p>';
    const order=keys.flatMap(g=>grp.get(g));list.splice(0,list.length,...order);}
  if(!list.length){el.innerHTML=`<div class="card empty"><div class="empty-t">${S.notesSearch?'找不到符合的筆記':'還沒有筆記'}</div><p class="muted">作答後在題目下方的「我的筆記」寫下重點，就會出現在這裡。</p></div>`;return;}
  el.innerHTML=list.map((q,i)=>`<article class="card nc note-card" id="nc-${q.id}">${qMetaHTML(q,{noAns:true})}${qStemHTML(q)}${q.images.length?`<div class="nc-imgs">${q.images.map(x=>`<img src="${esc(imgSrc(x))}" data-act="zoom" alt="題目圖片" loading="lazy">`).join('')}</div>`:''}${q.options.length?`<ol class="nc-opts">${q.options.map((o,k)=>{const c=q.answer.includes(k);return `<li class="${c?'ok':''}"><b>${L(k)}</b><span>${esc(o)}</span>${c?'<i>✓</i>':''}</li>`;}).join('')}</ol>`:(q.answerText?`<div class="nc-ans"><b>參考答案</b>${esc(clip(q.answerText,200))}</div>`:'')}${(q.options.length&&q.answer.length)||(!q.options.length&&q.answerText)?`<button class="nc-reveal" data-act="ncans">顯示答案</button>`:''}${noteBox(q)}</article>`).join('');
  autosize();
}
