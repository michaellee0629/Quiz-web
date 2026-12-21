"use strict";
/* 核心：小工具、狀態、標籤、題目資料模型、篩選、個人資料存取、介面基礎 */

/* ============ helpers ============ */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt0=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
const TROW=/^\s*\|.*\|\s*$/,TSEP=/^\s*\|(\s*:?-{2,}:?\s*\|)+\s*$/;
function fmt(s){s=String(s==null?'':s);if(s.indexOf('|')<0)return fmt0(s);
  const L=s.replace(/\r\n?/g,'\n').split('\n'),out=[];let buf=[];
  const flush=()=>{if(buf.length){out.push({t:buf.join('\n')});buf=[];}};
  for(let i=0;i<L.length;i++){if(TROW.test(L[i])&&L[i+1]!==undefined&&TSEP.test(L[i+1])){let j=i+2;while(j<L.length&&TROW.test(L[j]))j++;flush();out.push({tb:L.slice(i,j).join('\n')});i=j-1;}else buf.push(L[i]);}
  flush();if(!out.some(x=>x.tb))return fmt0(s);
  return out.map(x=>{if(x.t!=null)return fmt0(x.t.replace(/^\n+|\n+$/g,''));let h=(typeof md==='function'?md(x.tb):esc(x.tb)).replace(/>\s+</g,'><').trim();if(h.indexOf('<table')>=0){const tp=document.createElement('template');tp.innerHTML=h;tp.content.querySelectorAll('th,td').forEach(c=>{if(c.textContent.trim().length<=8)c.classList.add('nw');});h=tp.innerHTML;}return `<div class="qtbl">${h}</div>`;}).filter(Boolean).join('');}
const plainTbl=s=>String(s||'').split('\n').filter(l=>!TSEP.test(l)).map(l=>TROW.test(l)?l.replace(/^\s*\||\|\s*$/g,'').split('|').map(c=>c.trim()).join('　'):l).join('\n');
const L=i=>String.fromCharCode(65+i);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const newId=()=>'q'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function clip(s,n){s=String(s||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n)+'…':s;}
const TYPE_NAME={single:'單選',multi:'多選',short:'問答'};

/* ============ state ============ */
const S={
  db:null,user:null,assets:null,uid:null,email:'',role:null,canEdit:false,status:'loading',loaded:false,
  questions:new Map(), mine:new Map(),
  view:'practice',
  filter:{tags:new Set(),ex:new Set(),yr:{from:0,to:0},status:'all',count:'auto',order:'random',mode:'practice',shuffleOpts:(()=>{try{return localStorage.getItem('qb.shuffleOpts')==='1';}catch(_){return false;}})(),timeLimit:''},
  autoSubmit:true,
  session:null, openRes:new Set(), history:[], histLoaded:false, hsel:new Set(),
  bank:{search:'',tags:new Set(),ex:new Set(),yr:{from:0,to:0},status:'all',sel:new Set(),page:0},
  imp:{mode:'text',text:'',json:'',tags:'',parsed:null,busy:false,progress:0},
  notesSearch:'',
  ed:null,
};
try{const v=localStorage.getItem('qb.autoSubmit');if(v!==null)S.autoSubmit=v==='1';}catch(e){}

/* ============ tags ============ */
function normTag(t){t=String(t||'').trim().replace(/^#/,'');if(t.indexOf(':')<0)t=t.replace('：',':');const i=t.indexOf(':');if(i>0){const c=t.slice(0,i).trim(),v=t.slice(i+1).trim();return v?c+':'+v:c;}return t;}
function tagCat(t){const i=t.indexOf(':');return i>0?t.slice(0,i):'其他';}
function tagVal(t){const i=t.indexOf(':');return i>0?t.slice(i+1):t;}
function splitTags(s){return String(s||'').replace(/\s+#/g,',').split(/[,，、;；\n]+/).map(normTag).filter(Boolean);}
function uniq(a){return [...new Set(a)];}
const PREF=['出處','科目','章節','單元','年份','老師','類型','難度','備註'];
const KEY_CATS=['出處','科目'];
function tagIndex(qs){
  const idx=new Map();
  for(const q of qs)for(const t of q.tags){const c=tagCat(t);if(!idx.has(c))idx.set(c,new Map());const m=idx.get(c);m.set(t,(m.get(t)||0)+1);}
  const cats=[...idx.keys()].sort((a,b)=>{if(a==='其他')return 1;if(b==='其他')return -1;const ia=PREF.indexOf(a),ib=PREF.indexOf(b);if(ia>=0||ib>=0)return(ia<0?99:ia)-(ib<0?99:ib);return a.localeCompare(b,'zh-Hant');});
  return cats.map(c=>({cat:c,tags:[...idx.get(c).entries()].sort((x,y)=>tagVal(x[0]).localeCompare(tagVal(y[0]),'zh-Hant',{numeric:true}))}));
}
let TAG_ORDER=new Map();
function setTagOrder(arr){_pt=null;_pk=null;TAG_ORDER=new Map();(Array.isArray(arr)?arr:[]).forEach((t,i)=>{if(typeof t==='string')TAG_ORDER.set(normTag(t),i);});}
function tagCmp(x,y){const ix=TAG_ORDER.has(x)?TAG_ORDER.get(x):1e9,iy=TAG_ORDER.has(y)?TAG_ORDER.get(y):1e9;if(ix!==iy)return ix-iy;
  const ox=leaf(x)==='其他',oy=leaf(y)==='其他';if(ox!==oy)return ox?1:-1;return tagVal(x).localeCompare(tagVal(y),'zh-Hant',{numeric:true});}
function tagTree(qs){
  // category -> Map(rootTag -> node{tag,n,u,kids:Map})
  const idx=new Map();
  for(const q of qs){const seen=new Set(),r=st(q.id),un=!(r.right||r.wrong)?1:0;
    for(const t of q.tags){const c=tagCat(t),v=tagVal(t),pre=(c==='其他'&&t.indexOf(':')<0)?'':c+':';const segs=v.split('/').filter(Boolean);if(!segs.length)continue;
      if(!idx.has(c))idx.set(c,new Map());let level=idx.get(c);
      for(let k=0;k<segs.length;k++){const tg=pre+segs.slice(0,k+1).join('/');if(!level.has(tg))level.set(tg,{tag:tg,n:0,u:0,kids:new Map()});const node=level.get(tg);
        if(!seen.has(tg)){node.n++;node.u+=un;seen.add(tg);}level=node.kids;}}}
  const fin=m=>[...m.values()].sort((a,b)=>tagCmp(a.tag,b.tag)).map(nd=>({tag:nd.tag,n:nd.n,u:nd.u,kids:fin(nd.kids)}));
  const cats=[...idx.keys()].sort((a,b)=>{if(a==='其他')return 1;if(b==='其他')return -1;const ia=PREF.indexOf(a),ib=PREF.indexOf(b);if(ia>=0||ib>=0)return(ia<0?99:ia)-(ib<0?99:ib);return a.localeCompare(b,'zh-Hant');});
  return cats.map(c=>({cat:c,parents:fin(idx.get(c))}));
}
function tagMatch(qt,s){return qt===s||qt.startsWith(s+'/');}
function prettyVal(t){return tagVal(t).split('/').join(' › ');}
function leaf(t){const v=tagVal(t);return v.slice(v.lastIndexOf('/')+1);}
function shownTags(q,list){list=list||q.tags;return q.src?list.filter(t=>tagCat(t)!=='出處'):list;}
function keyTags(q){const k=q.tags.filter(t=>KEY_CATS.includes(tagCat(t)));return shownTags(q,k.length?k:q.tags);}
function tagHTML(t,bare){const i=t.indexOf(':');const v=prettyVal(t);const cls=tagCat(t)==='出處'?'tag src':'tag';return i>0&&!bare?`<span class="${cls}"><em>${esc(t.slice(0,i))}·</em>${esc(v)}</span>`:`<span class="${cls}">${esc(v)}</span>`;}

/* ============ question model ============ */
function okImg(s){return typeof s==='string'&&(/^data:image\//.test(s)||/^[A-Za-z0-9_\-.~:@+\/]{1,200}$/.test(s));}
/* imgSrc（圖片網址）在 supa.js */
function normQ(id,d){
  d=d||{};
  const options=Array.isArray(d.options)?d.options.map(x=>String(x??'')):[];
  let type=['single','multi','short'].includes(d.type)?d.type:(options.length?'single':'short');
  const answer=Array.isArray(d.answer)?uniq(d.answer.filter(n=>Number.isInteger(n)&&n>=0&&n<options.length)).sort((a,b)=>a-b):[];
  const anyOf=!!d.anyOf&&type==='single'&&answer.length>1;
  if(type==='single'&&answer.length>1&&!anyOf)type='multi';
  if(type!=='short'&&!options.length)type='short';
  return{id,type,stem:String(d.stem??''),options,answer,answerText:String(d.answerText??''),explanation:String(d.explanation??''),
    tags:Array.isArray(d.tags)?uniq(d.tags.map(normTag).filter(Boolean)):[],images:Array.isArray(d.images)?d.images.filter(okImg):[],createdAt:Number(d.createdAt)||0,pub:typeof d.pub==='boolean'?d.pub:autoPub(Array.isArray(d.tags)?d.tags.map(normTag):[]),anyOf,src:String(d.src??''),check:String(d.check??''),checkOK:!!d.checkOK};
}
function qData(q){return{pub:q.pub!==false,anyOf:!!q.anyOf,src:q.src||'',type:q.type,stem:q.stem,options:q.options,answer:q.answer,answerText:q.answerText||'',explanation:q.explanation||'',tags:q.tags,images:q.images||[],createdAt:q.createdAt||Date.now(),...(q.check?{check:q.check}:{}),...(q.checkOK?{checkOK:true}:{})};}
let _all=null;
const SUBJ_ORD={'1301':1,'2301':2,'1302':3,'2302':4,'3302':5,'4302':6};
// 題目順序：國考題依 年→次→醫學(一)～(六)→題號；自己新增的題目排在最後（依建立順序）
function qKey(q){const m=/^moex-(\d{3})-([12])-(\d{4})-(\d{3})$/.exec(q.id);return m?[0,+m[1],+m[2],SUBJ_ORD[m[3]]||9,+m[4]]:[1,q.createdAt||0,0,0,0];}
function allQs(){if(!_all)_all=[...S.questions.values()].map(q=>[qKey(q),q]).sort((x,y)=>{for(let i=0;i<5;i++){if(x[0][i]!==y[0][i])return x[0][i]-y[0][i];}return x[1].id<y[1].id?-1:1;}).map(x=>x[1]);return _all;}
let _yrs=null,_pc=null,_pt=null,_pk=null;function invalidate(){_all=null;_yrs=null;_pc=null;_pt=null;_pk=null;}
function qYear(q){for(const t of q.tags){const m=/^出處:醫師國考[一二]階\/(\d+)年/.exec(t);if(m)return +m[1];}const m=/^moex-(\d{3})-/.exec(q.id);return m?+m[1]:0;}
function allYears(){if(_yrs)return _yrs;const s=new Set();for(const q of allQs()){const y=qYear(q);if(y)s.add(y);}return _yrs=[...s].sort((a,b)=>a-b);}
function mine(id){return S.mine.get(id)||{};}
let _stats=null;
function stats(){if(_stats)return _stats;const m=new Map();const hs=[...S.history].sort((a,b)=>(a.at||0)-(b.at||0));
  for(const h of hs)for(const it of (Array.isArray(h.items)?h.items:[])){if(!it||it.s||(it.ok!==true&&it.ok!==false))continue;const r=m.get(it.q)||{right:0,wrong:0,last:null};if(it.ok)r.right++;else r.wrong++;r.last=it.ok?'right':'wrong';m.set(it.q,r);}
  return _stats=m;}
function st(id){return stats().get(id)||{};}
function inWB(id){const m=mine(id);if(m.wb===true)return true;if(m.wb===false)return false;return st(id).last==='wrong';}
function wbQs(){return allQs().filter(q=>inWB(q.id));}
function setWB(id,v){const m=mine(id);if(m.wb===v)return;setMine(id,{...m,wb:v,wbAt:Date.now()});}
function wbAfter(it){if(!it)return;if(it.ok===false&&!it.skipped)setWB(it.qid,true);else if(it.guess)setWB(it.qid,true);}
function grade(q,it){if(q.type==='short')return it.ok;if(q.anyOf)return it.chosen.length===1&&q.answer.includes(it.chosen[0]);const a=[...q.answer].sort().join(','),c=[...it.chosen].sort().join(',');return a===c;}
function ansLetters(q){return q.answer.map(L).join(q.anyOf?'/':'');}

/* ============ filtering ============ */
function filterQs(sel,status,search,opt){
  const EX=opt&&opt.ex&&opt.ex.size?[...opt.ex]:null,YR=opt&&opt.yr&&(opt.yr.from||opt.yr.to)?opt.yr:null;
  const PP=opt&&opt.papers&&opt.papers.size?opt.papers:null;
  const groups={};for(const t of sel)(groups[tagCat(t)]||(groups[tagCat(t)]=new Set())).add(t);
  if(PP&&!groups['出處'])groups['出處']=new Set();
  const s=(search||'').trim().toLowerCase();
  return allQs().filter(q=>{
    for(const c in groups){if(c==='出處'&&PP&&PP.has(paperKey(q)))continue;if(!q.tags.some(t=>[...groups[c]].some(s=>tagMatch(t,s))))return false;}
    if(EX&&q.tags.some(t=>EX.some(x=>tagMatch(t,x))))return false;
    if(YR){const y=qYear(q);if(!y||(YR.from&&y<YR.from)||(YR.to&&y>YR.to))return false;}
    if(status&&status!=='all'){const m=mine(q.id),r=st(q.id);
      if(status==='unseen'&&(r.right||r.wrong))return false;
      if(status==='wrong'&&!(r.wrong>0))return false;
      if(status==='lastwrong'&&r.last!=='wrong')return false;
      if(status==='star'&&!m.star)return false;
      if(status==='check'&&!qIssuesC(q).length)return false;
      if(status==='noted'&&!(m.note||'').trim())return false;}
    if(s&&!(q.stem+' '+q.options.join(' ')+' '+q.explanation+' '+q.answerText+' '+q.tags.join(' ')+' '+(mine(q.id).note||'')).toLowerCase().includes(s))return false;
    return true;});
}
const STATUSES=[['all','全部'],['unseen','沒做過'],['wrong','做錯過'],['lastwrong','上次答錯'],['star','★ 收藏'],['noted','有筆記']];

/* ============ persistence ============ */
const wq=new Map();
function saveDoc(path,data){if(!S.db)return;let e=wq.get(path);if(!e){e={data:null,running:false};wq.set(path,e);}e.data=data;if(!e.running)runQ(path,e);}
async function runQ(path,e){e.running=true;while(e.data){const d=e.data;e.data=null;let tries=0;for(;;){try{await S.db.doc(path).set(d);break;}catch(err){if(err&&err.code==='unavailable'&&tries++<1){await sleep(400+Math.random()*700);continue;}dbErr(err);break;}}}e.running=false;}
function setMine(qid,m){S.mine.set(qid,m);if(S.db&&S.uid){m.at=Date.now();saveDoc('data/users/'+S.uid+'/'+qid,m);}}
const histPath=id=>'data/users/'+S.uid+'/_h/s/'+id;
function histDoc(s){return{at:s.start,end:s.end||Date.now(),finished:!!s.finished,mode:s.mode,label:s.label||'',total:s.items.length,
  ok:s.items.filter(x=>x.ok===true).length,wrong:s.items.filter(x=>x.ok===false&&!x.skipped).length,skipped:s.items.filter(x=>x.skipped).length,pending:s.items.filter(x=>x.done&&x.ok===null).length,answered:s.items.filter(x=>x.done&&!x.skipped).length,
  items:s.items.map(x=>({q:x.qid,o:x.order,c:x.chosen,t:x.text||'',ok:x.ok===undefined?null:x.ok,s:!!x.skipped,d:!!x.done,g:!!x.guess}))};}
function saveHistory(){const s=S.session;if(!s||!s.id)return;if(!s.finished&&!s.items.some(x=>x.done))return;
  const d=histDoc(s);const i=S.history.findIndex(h=>h.id===s.id);if(i>=0)S.history[i]={id:s.id,...d};else S.history.unshift({id:s.id,...d});_stats=null;
  if(S.db&&S.uid)saveDoc(histPath(s.id),d);}
async function saveQuestion(q){
  q.createdAt=q.createdAt||Date.now();
  if(typeof q.pub!=='boolean')q.pub=autoPub(q.tags);
  if(S.db)await fixImgFolders(q);
  const data=qData(q);
  if(JSON.stringify(data).length>240000)throw{code:'too_big',message:'這一題（多半是圖片）太大，請改用較小的圖片。'};
  setBody(q.id,normQ(q.id,data));QL.build=dataBuild();idbSave([q.id]);invalidate();
  if(S.db){let tries=0;for(;;){try{await S.db.doc('questions/'+q.id).set(data);break;}catch(err){if(err&&err.code==='unavailable'&&tries++<1){await sleep(500+Math.random()*700);continue;}throw err;}}scheduleIndex();}
}
async function deleteQuestion(id){dropQ(id);QL.build=dataBuild();idbSave([],[id]);invalidate();if(S.db){await S.db.doc('questions/'+id).delete();scheduleIndex();}}
async function runPool(items,fn,onStep){let i=0,ok=0,fail=0,stop=false;const w=async()=>{while(i<items.length&&!stop){const it=items[i++];try{await fn(it);ok++;}catch(e){fail++;dbErr(e);if(e&&(e.code==='quota_exceeded'||e.code==='revoked'||e.code==='invalid_argument'))stop=true;}onStep&&onStep(ok,fail);}};await Promise.all([w(),w(),w()]);return{ok,fail};}
let lastErr={m:'',t:0};
function dbErr(e){
  const c=e&&e.code;let m='儲存失敗，請稍後再試。';
  if(c==='quota_exceeded')m='資料庫容量已滿：'+(e.message||'請刪除一些題目後再試。');
  else if(c==='invalid_argument')m='無法寫入：你可能沒有編輯權限，或資料格式有誤。';
  else if(c==='resource_exhausted')m='操作太頻繁了，請稍等一下再試。';
  else if(c==='revoked')m='連線權限已變更，目前無法儲存。';
  else if(c==='too_big')m=e.message;
  const now=Date.now();if(m===lastErr.m&&now-lastErr.t<4000)return;lastErr={m,t:now};toast(m);
}

/* ============ UI infra ============ */
function toast(m){const d=document.createElement('div');d.textContent=m;$('#toast').appendChild(d);setTimeout(()=>d.remove(),3200);}
let renderPending=false;
function typing(){const a=document.activeElement;return a&&$('#app').contains(a)&&(a.tagName==='TEXTAREA'||(a.tagName==='INPUT'&&/^(text|search|number)$/.test(a.type)));}
let _rt=null;function scheduleRender(){if(typing()){renderPending=true;return;}clearTimeout(_rt);_rt=setTimeout(()=>{if(typing()){renderPending=true;return;}render();},120);}
document.addEventListener('focusin',e=>{const t=e.target;if(t&&t.matches&&t.matches('textarea[data-note]')){const box=t.closest('[data-nbox]');if(box&&!box.classList.contains('editing')){box.classList.add('editing');const v=box.querySelector('.md');if(v){v.innerHTML=md(t.value);}const b=box.querySelector('[data-act="note-edit"].btn');if(b)b.hidden=true;}}});
document.addEventListener('focusout',e=>{const t=e.target;if(t&&t.matches&&t.matches('textarea[data-note]')){flushNote(t);const box=t.closest('[data-nbox]');}
  setTimeout(()=>{if(renderPending&&!typing()){renderPending=false;render();}},60);});
function openModal(html,cls=''){const m=$('#modal');m.innerHTML=`<div class="mbox ${cls}">${html}</div>`;m.classList.add('open');S.modal=true;}
function openModal2(html,cls='',onCancel=null){const m=$('#modal2');m.innerHTML=`<div class="mbox ${cls}">${html}</div>`;m.classList.add('open');S.modal2=true;S.m2cancel=onCancel;}
function closeModal2(){if(S.tbl){const T=S.tbl;S.tbl=null;S.noteHold=false;setTimeout(()=>{const t=document.body.contains(T.t)?T.t:$(`textarea[data-note="${T.id}"]`);if(t)t.focus();},0);}const m=$('#modal2');m.classList.remove('open');m.innerHTML='';S.modal2=false;S.m2cancel=null;}
function cancelModal2(){const f=S.m2cancel;closeModal2();if(f)f();}
function closeModal(){const m=$('#modal');m.classList.remove('open');m.innerHTML='';S.modal=false;S.ed=null;}
$('#modal').addEventListener('mousedown',e=>{if(e.target.id==='modal')closeModal();});
$('#modal2').addEventListener('mousedown',e=>{if(e.target.id==='modal2')cancelModal2();});
function ask(msg,okLabel='確定',danger=false){return new Promise(res=>{openModal2(`<h2>${esc(msg)}</h2><div class="row-btns" style="justify-content:flex-end;margin-top:18px"><button class="btn" id="ask-no">取消</button><button class="btn ${danger?'danger':'pri'}" id="ask-ok">${esc(okLabel)}</button></div>`,'sm',()=>res(false));$('#ask-no').onclick=()=>{closeModal2();res(false);};$('#ask-ok').onclick=()=>{closeModal2();res(true);};});}
function prompt2(title,label,ph=''){return new Promise(res=>{openModal(`<h2>${esc(title)}</h2><div class="field" style="margin-top:12px"><label>${esc(label)}</label><input type="text" id="p2" placeholder="${esc(ph)}"></div><div class="row-btns" style="justify-content:flex-end"><button class="btn" id="p2-no">取消</button><button class="btn pri" id="p2-ok">確定</button></div>`,'sm',()=>res(null));const i=$('#p2');i.focus();const ok=()=>{const v=i.value;closeModal2();res(v);};$('#p2-ok').onclick=ok;i.onkeydown=e=>{if(e.key==='Enter')ok();};$('#p2-no').onclick=()=>{closeModal2();res(null);};});}


/* ----- 標籤設定（由 tags.json 載入，見 sync.js 的 loadTagConfig） ----- */
const HIDE_IN_PRACTICE=['備註'];
let TAG_GROUPS=[];
function setTagGroups(d){_pk=null;TAG_GROUPS=d&&Array.isArray(d.domains)?d.domains:[];}
function setTagNames(o){_pk=null;TAG_EN=(o&&o.names&&typeof o.names==='object')?o.names:{};}
