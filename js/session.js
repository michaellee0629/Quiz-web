"use strict";
const IC_STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>';
/* 開始作答、題目卡片 qCard、作答中、結果、作答紀錄、錯題本 */

/* ----- 開始作答 ----- */
function canShuffle(q){return q.type!=='short'&&!q.options.some(o=>/以上|皆是|皆非|皆正確|皆錯|all of the above|none of the above|both|以下皆/i.test(o));}
function sessLabel(opts){const t=[...(opts.tags||[])].map(x=>prettyVal(x));const ex=[...(opts.ex||[])].map(x=>prettyVal(x));const yr=opts.yr&&(opts.yr.from||opts.yr.to)?yrText(opts.yr):'';const st=(STATUSES.find(x=>x[0]===opts.status)||[])[1];return (t.length?t.join('、'):'全部題目')+(ex.length?'・不含 '+ex.join('、'):'')+(yr?'・'+yr:'')+(st&&opts.status!=='all'?'・'+st:'');}
async function startSession(qs,opts,label){
  let list=[...qs];if(opts.order!=='seq')shuffle(list);
  if(opts.prioritize){const un=list.filter(q=>{const r=st(q.id);return !(r.right||r.wrong);});const seen=list.filter(q=>{const r=st(q.id);return r.right||r.wrong;});list=[...un,...seen];}
  if(opts.count&&opts.count!=='all'&&+opts.count<list.length)list=list.slice(0,+opts.count);
  if(!list.length){toast('沒有符合的題目');return;}
  if(list.some(q=>q._stub)){toast('正在載入這些題目…');try{await ensureBodies(list.map(q=>q.id));}catch(e){toast('題目載入失敗，請稍後再試');return;}list=list.map(q=>S.questions.get(q.id)).filter(q=>q&&!q._stub);if(!list.length)return;}
  const lim=opts.mode==='exam'?parseFloat(opts.timeLimit):0;
  S.session={id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),label:label||sessLabel(opts),mode:opts.mode,start:Date.now(),deadline:lim>0?Date.now()+lim*60000:0,limitMin:lim>0?lim:0,idx:0,finished:false,items:list.map(q=>{const base=q.options.map((_,i)=>i);return{qid:q.id,order:opts.shuffleOpts&&canShuffle(q)?shuffle(base):base,chosen:[],text:'',done:false,revealed:false,ok:null,skipped:false};})};
  S.openRes=new Set();go('session');
}

/* ----- question card ----- */
function qCard(q,it,reveal,o={}){
  const m=mine(q.id),r=st(q.id);
  let h=`<div class="qmeta">${o.num?`<b style="color:var(--ink)">${o.num}</b>`:''}<span class="qi-type">${TYPE_NAME[q.type]}${q.type==='multi'?'・可複選':''}</span>
    ${q.src?`<span class="tag src">${esc(q.src)}</span>`:''}${shownTags(q).map(t=>tagHTML(t,true)).join('')}<span class="spacer" style="flex:1"></span>
    ${(r.right||r.wrong)?`<span class="pill">紀錄 <span class="ok">對 ${r.right||0}</span>・<span class="bad">錯 ${r.wrong||0}</span></span>`:''}
    <button class="star ${m.star?'on':''}" data-act="star" data-id="${q.id}" aria-pressed="${!!m.star}" title="收藏">${IC_STAR}<span>收藏</span></button></div>
  <div class="stem">${fmt(q.stem)}</div>`;
  if(q.images.length)h+=`<div class="imgs">${q.images.map(s=>`<img src="${esc(imgSrc(s))}" data-act="zoom" alt="題目圖片" loading="lazy">`).join('')}</div>`;
  if(q.type!=='short'){
    h+='<div class="opts">';
    it.order.forEach((oi,d)=>{const ch=it.chosen.includes(oi),cor=q.answer.includes(oi);let c='opt';if(ch&&!reveal)c+=' chosen';if(reveal){if(cor)c+=' correct';else if(ch)c+=' wrong';}
      h+=`<button class="${c}" data-act="pick" data-o="${oi}" ${reveal||o.static?'disabled':''}><span class="L">${L(d)}</span><span class="t">${fmt(q.options[oi])}</span>${reveal&&cor?'<span class="mk">正確答案</span>':''}${reveal&&ch&&!cor?'<span class="mk">你的答案</span>':''}</button>`;});
    h+='</div>';
    if(reveal&&!o.static){const ok=grade(q,it);const disp=(x,sep)=>x.map(oi=>L(it.order.indexOf(oi))).sort().join(sep||'');
      h+=`<div class="verdict ${ok?'ok':'bad'}"><b>${ok?'答對了':(it.chosen.length?'答錯了':'未作答')}</b><span>正確答案為 ${q.anyOf?(q.answer.length===q.options.length?'一律給分':disp(q.answer,'、')+' 皆給分'):(disp(q.answer)||'（未設定）')}${it.chosen.length&&!ok?'，你選的是 '+disp(it.chosen):''}</span></div>`;}
    if(reveal&&q.answerText)h+=`<div class="box"><div class="lbl">補充答案</div><div class="txt">${fmt(q.answerText)}</div></div>`;
  }else{
    if(!reveal&&!o.static)h+=`<textarea data-ans="1" placeholder="在這裡寫下你的答案（選填，只留在這次作答中）">${esc(it.text)}</textarea>`;
    else if(it.text)h+=`<div class="box"><div class="lbl">你的作答</div><div class="txt">${esc(it.text)}</div></div>`;
    if(reveal)h+=`<div class="box" style="border-color:var(--ok);background:var(--ok-soft)"><div class="lbl" style="color:var(--ok)">參考答案</div><div class="txt">${fmt(q.answerText||'（未設定）')}</div></div>`;
  }
  if(reveal&&q.explanation)h+=`<div class="box"><div class="lbl">解析</div><div class="txt">${fmt(q.explanation)}</div></div>`;
  if(reveal||o.static)h+=noteBox(q);
  else if(!o.hideNote&&(m.note||'').trim())h+=`<details class="peek"><summary>偷看我的筆記</summary>${noteBox(q)}</details>`;
  return h;
}



function viewSession(){
  const s=S.session;if(!s)return viewPractice();
  const it=curItem(),q=S.questions.get(it.qid),tot=s.items.length;
  const prac=s.mode==='practice';
  const reveal=prac&&(it.done||(q&&q.type==='short'&&it.revealed));
  const doneN=s.items.filter(x=>prac?x.done:(x.chosen.length||x.text)).length;
  let h=`<div class="sbar"><b style="font-variant-numeric:tabular-nums">${s.idx+1} / ${tot}</b><div class="segbar">${s.items.map((x,i)=>{let c='';if(prac){if(x.done)c=x.ok?'ok':'bad';}else if(x.chosen.length||x.text)c='ans';return `<button class="${c} ${i===s.idx?'cur':''}" data-act="jump" data-i="${i}" title="第 ${i+1} 題" aria-label="第 ${i+1} 題"></button>`;}).join('')}</div><span class="small muted">${prac?'練習模式':'考試模式'}</span>${s.deadline?`<span class="timer" id="timer">${fmtLeft(s.deadline-Date.now())}</span>`:''}<button class="btn sm" data-act="quit">結束</button></div>`;
  if(!q){h+=`<div class="qcard"><p class="muted">這一題已經從題庫刪除了。</p></div>`;}
  else h+=`<div class="qcard">${qCard(q,it,reveal,{hideNote:!prac})}
    ${prac&&q.type==='short'&&it.revealed&&!it.done?`<div class="sfoot"><span class="small muted">對照參考答案，自己評分：</span><button class="btn" style="color:var(--ok)" data-act="self" data-v="1">✓ 我答對了</button><button class="btn" style="color:var(--bad)" data-act="self" data-v="0">✗ 我答錯了</button></div>`:''}
  </div>`;
  const last=s.idx===tot-1;
  let main='';
  if(prac){
    if(!q)main=`<button class="btn pri" data-act="next">${last?'查看結果':'下一題 →'}</button>`;
    else if(!it.done){main=q.type==='short'?(!it.revealed?`<button class="btn pri" data-act="submit">顯示參考答案</button>`:''):`<button class="btn pri" data-act="submit">確認答案</button>`;}
    else main=`<button class="btn pri" data-act="next">${last?'查看結果':'下一題 →'}</button>`;
  }else{
    main=last?`<button class="btn pri" data-act="finish">交卷</button>`:`<button class="btn pri" data-act="next">下一題 →</button>`;
  }
  h+=`<div class="sfoot sdock"><button class="btn" data-act="prev" ${s.idx?'':'disabled'}>← 上一題</button>${prac&&!it.done&&q&&!last?'<button class="btn ghost" data-act="skip">跳過</button>':''}<span class="spacer"></span>${q&&q.type!=='short'&&(!prac||(it.done&&it.ok))?`<button class="btn guess ${it.guess?'on':''}" data-act="guess" title="猜對的題目也會收進錯題本">${it.guess?'✓ ':''}我用猜的</button>`:''}${!prac&&!last?`<button class="btn" data-act="finish">交卷</button>`:''}${main}</div>`;
  h+=`<div class="qnav">${s.items.map((x,i)=>{let c='';if(prac){if(x.done)c=x.ok?'ok':'bad';}else if(x.chosen.length||x.text)c='ans';return `<button class="${c} ${i===s.idx?'cur':''}" data-act="jump" data-i="${i}">${i+1}</button>`;}).join('')}</div>`;
  h+=`<p class="kbd" style="margin-top:14px">快捷鍵：<b>A</b>–<b>H</b> 或 <b>1</b>–<b>8</b> 選答案・<b>Enter</b> 確認／下一題・<b>←</b><b>→</b> 換題</p>`;
  return h;
}
function pickOpt(o){
  const s=S.session,it=curItem(),q=S.questions.get(it.qid);if(!q||s.finished)return;
  if(s.mode==='practice'&&it.done)return;
  if(!q.options[o]&&q.options[o]!=='')return;
  if(q.type==='multi')it.chosen=it.chosen.includes(o)?it.chosen.filter(x=>x!==o):[...it.chosen,o];else it.chosen=[o];
  if(s.mode==='practice'&&q.type==='single'&&S.autoSubmit)return submitCur();
  render();
}
function submitCur(){
  const s=S.session,it=curItem(),q=S.questions.get(it.qid);if(!q)return;
  if(q.type==='short'){syncAns();it.revealed=true;render();return;}
  if(!it.chosen.length){toast('先選一個答案');return;}
  it.done=true;it.ok=grade(q,it);wbAfter(it);saveHistory();render();
}
function syncAns(){const t=$('textarea[data-ans]');const it=curItem();if(t&&it)it.text=t.value;}
function moveTo(i){syncAns();const s=S.session;if(i<0||i>=s.items.length)return;s.idx=i;render();window.scrollTo(0,0);}
function nextQ(){const s=S.session;if(s.idx<s.items.length-1)moveTo(s.idx+1);else if(s.mode==='practice')finishSession();}
function finishSession(){
  syncAns();const s=S.session;
  for(const it of s.items){const q=S.questions.get(it.qid);
    if(s.mode==='practice'){if(!it.done){it.skipped=true;it.ok=false;}}
    else if(!it.done){it.done=true;
      if(!q){it.skipped=true;it.ok=false;continue;}
      if(q.type==='short'){it.ok=null;it.revealed=true;}
      else if(!it.chosen.length){it.skipped=true;it.ok=false;}
      else{it.ok=grade(q,it);}}
  }
  for(const it of s.items)if(s.mode==='exam'||it.guess)wbAfter(it);
  s.finished=true;s.end=Date.now();saveHistory();go('result');
}

/* ----- result ----- */
function viewResult(){
  const s=S.session;if(!s)return viewPractice();
  const tot=s.items.length,ok=s.items.filter(x=>x.ok===true).length,skip=s.items.filter(x=>x.skipped).length,pend=s.items.filter(x=>x.ok===null).length;
  const wrong=s.items.filter(x=>x.ok===false).length;
  const mins=Math.max(1,Math.round((s.end-s.start)/60000));
  let h=`${s.fromHist?PT('history','作答紀錄'):PT('result','結果')}<p class="sub">${esc(fmtDate(s.start))}・${s.mode==='exam'?'考試模式':'練習模式'}・${esc(s.label||'')}${s.finished===false?'・<b>未完成</b>':''}</p><div class="card"><div class="score"><span class="hring res">${ringSVG(Math.round(ok/tot*100),96,9)}<b>${Math.round(ok/tot*100)}<small>%</small></b></span>
    <div><div><b>答對 ${ok}</b> / 共 ${tot} 題</div><div style="margin:6px 0 4px">${ratioBar(ok,wrong-skip,skip)}</div><div class="small muted">${skip?`未作答 ${skip} 題・`:''}${pend?`待自評 ${pend} 題・`:''}約 ${mins} 分鐘${s.limitMin?`（限時 ${s.limitMin} 分鐘）`:''}</div></div></div>
    <div class="actrow">
      <button class="actbtn" data-act="retrywrong" ${wrong?'':'disabled'}><span class="ai"><svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 8v5"/><path d="M12 16.5v.01"/></svg></span><span class="at"><b>重做錯題與未作答的題目</b><small>${wrong?wrong+' 題':'沒有需要重做的題目'}</small></span></button>
      <button class="actbtn" data-act="retryall"><span class="ai"><svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg></span><span class="at"><b>重做此次所有題目</b><small>${tot} 題</small></span></button>
      <button class="actbtn" data-act="go" data-v="${s.fromHist?'history':'practice'}"><span class="ai"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></span><span class="at"><b>回上頁</b><small>${s.fromHist?'作答紀錄':'做題設定'}</small></span></button>
    </div></div>
  <div class="card rlist"><h2>逐題檢討</h2><p class="small muted" style="margin-top:-6px">點開可以看題目、寫筆記。</p>`;
  s.items.forEach((it,i)=>{const q=S.questions.get(it.qid);const mk=it.ok===true?'<span class="mk ok">✓</span>':it.ok===false?(it.skipped?'<span class="mk na">–</span>':'<span class="mk bad">✗</span>'):'<span class="mk na">?</span>';
    h+=`<details data-ri="${i}" ${S.openRes.has(i)?'open':''}><summary>${mk}<span class="small muted" style="width:26px">${i+1}</span><span class="s">${q?esc(clip(plainTbl(q.stem),90)):'（已刪除）'}</span>${it.ok===null?'<span class="pill">待自評</span>':''}</summary><div class="inner">${q?qCard(q,it,true,{})+(it.ok===null?`<div class="sfoot"><span class="small muted">自己評分：</span><button class="btn" style="color:var(--ok)" data-act="rself" data-i="${i}" data-v="1">✓ 答對</button><button class="btn" style="color:var(--bad)" data-act="rself" data-i="${i}" data-v="0">✗ 答錯</button></div>`:''):''}</div></details>`;});
  return h+'</div>';
}
document.addEventListener('toggle',e=>{const d=e.target;if(d.matches&&d.matches('details[data-wbg]')){if(!S.wbOpen)S.wbOpen=new Set();if(d.open)S.wbOpen.add(d.dataset.wbg);else S.wbOpen.delete(d.dataset.wbg);}if(d.matches&&d.matches('details[data-ri]')){const i=+d.dataset.ri;if(d.open)S.openRes.add(i);else S.openRes.delete(i);autosize();}},true);

/* ----- history ----- */
function fmtDate(t){if(!t)return '';const d=new Date(t);const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}/${p(d.getMonth()+1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;}
function viewHistory(){
  const H=S.history;
  if(S.db&&S.uid&&!S.histLoaded)return PT('history','作答紀錄')+`<p class="muted">載入中…</p>`;
  for(const id of [...S.hsel])if(!H.some(h=>h.id===id))S.hsel.delete(id);
  const doneN=allQs().filter(q=>{const r=st(q.id);return r.right||r.wrong;}).length;
  const wbN=wbQs().length;
  let h=`${PT('history','作答紀錄',`<span class="hcount">做過 ${doneN} 題</span>`)}
  <div class="tf-tabs htabs"><button class="${S.histTab!=='wb'?'on':''}" data-act="htab" data-v="log">作答紀錄</button><button class="${S.histTab==='wb'?'on':''}" data-act="htab" data-v="wb">錯題本<span class="n2">${wbN}</span></button></div>`;
  if(S.histTab==='wb')return h+viewWB();
  if(!H.length)return h+`<div class="card empty"><div class="empty-t">還沒有作答紀錄</div><p class="muted">到「練習」開始作答，完成後就會出現在這裡。</p><button class="btn pri" data-act="go" data-v="practice">開始練習</button></div>`;
    h+=`<div class="toolbar"><label class="check" style="margin:0"><input type="checkbox" data-act="hselall" ${H.every(x=>S.hsel.has(x.id))?'checked':''}>全選</label><span class="spacer"></span>
    <button class="btn danger" data-act="hdelsel" ${S.hsel.size?'':'disabled'}>刪除選取${S.hsel.size?'（'+S.hsel.size+'）':''}</button><button class="btn danger" data-act="hdelall">全部刪除</button></div>
  <div class="card" style="padding:6px 16px">`;
  for(const x of H){const pct=x.answered?Math.round((x.ok||0)/x.total*100):0;const mins=Math.max(1,Math.round(((x.end||x.at)-x.at)/60000));
    h+=`<div class="qrow"><input type="checkbox" data-act="hsel" data-id="${esc(x.id)}" ${S.hsel.has(x.id)?'checked':''}>
    <div class="main" data-act="hopen" data-id="${esc(x.id)}"><div><b>${esc(fmtDate(x.at))}</b>　<span class="badge">${x.mode==='exam'?'考試':'練習'}</span>${x.finished===false?' <span class="badge multi">未完成</span>':''}</div>
    <div class="small muted" style="margin-top:2px">${x.label?esc(x.label)+'・':''}共 ${x.total} 題・約 ${mins} 分鐘</div></div>
    <div class="side hside"><span class="hpct">${ringSVG(pct,40,4)}<b>${pct}</b></span><span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">${ratioBar(x.ok||0,x.wrong||0,x.skipped||0)}<span class="pill"><span class="ok">✓${x.ok||0}</span> <span class="bad">✗${x.wrong||0}</span>${x.skipped?` <span class="muted">未答${x.skipped}</span>`:''}</span></span></div></div>`;}
  return h+'</div>';
}
function wbGroupCats(list){const cs=new Set();for(const q of list)for(const t of q.tags)cs.add(tagCat(t));return [...cs].sort((a,b)=>{const ia=PREF.indexOf(a),ib=PREF.indexOf(b);return(ia<0?99:ia)-(ib<0?99:ib)||a.localeCompare(b,'zh-Hant');});}
function wbRoot(t){const c=tagCat(t),v=tagVal(t),pre=(t.indexOf(':')>0)?c+':':'';return pre+v.split('/')[0];}
function wbGroups(list,cat){const g=new Map(),none=[];
  for(const q of list){const roots=uniq(q.tags.filter(t=>tagCat(t)===cat).map(wbRoot));if(!roots.length){none.push(q);continue;}for(const r of roots){if(!g.has(r))g.set(r,[]);g.get(r).push(q);}}
  const out=[...g.entries()].sort((x,y)=>tagCmp(x[0],y[0])).map(([t,qs])=>({key:t,label:leaf(t),qs}));
  if(none.length)out.push({key:'__none',label:'未分類',qs:none});return out;}
function wbRow(q){const r=st(q.id),m=mine(q.id);const why=r.last==='wrong'?'<span class="qi-why bad">上次答錯</span>':(m.wb===true&&r.last==='right'?'<span class="qi-why">猜對</span>':'');
  return `<div class="qi"><div class="qi-body">${qMetaHTML(q,{extra:why,noAns:true})}${qStemHTML(q)}</div><button class="btn sm ghost qi-act" data-act="wbrm" data-id="${esc(q.id)}">移出</button></div>`;}
function viewWB(){
  const list=wbQs().sort((a,b)=>(mine(b.id).wbAt||0)-(mine(a.id).wbAt||0));
  let h='';
  if(!list.length)return h+`<div class="card empty"><div class="empty-t">錯題本是空的</div><p class="muted">答錯的題目會自動出現在這裡。</p></div>`;
  const cats=wbGroupCats(list);
  if(!S.wbCat||(S.wbCat!=='__all'&&!cats.includes(S.wbCat)))S.wbCat=cats.find(c=>c==='科目')||cats.find(c=>c!=='出處')||cats[0]||'__all';
  if(!S.wbOpen)S.wbOpen=new Set();
  h+=`<div class="toolbar"><span class="muted small">共 ${list.length} 題</span>${cats.length?`<span class="small muted" style="margin-left:6px">分類依</span><div class="seg">${cats.map(c=>`<button class="${S.wbCat===c?'on':''}" data-act="wbcat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}<button class="${S.wbCat==='__all'?'on':''}" data-act="wbcat" data-v="__all">不分類</button></div>`:''}<span class="spacer"></span><button class="btn pri" data-act="wbpractice">練習全部錯題 →</button></div>`;
  if(S.wbCat==='__all')return h+`<div class="card" style="padding:6px 16px">${list.map(wbRow).join('')}</div>`;
  const gs=wbGroups(list,S.wbCat);S._wbGroups=gs;
  h+='<div class="wbgs">';
  gs.forEach((g,i)=>{const open=S.wbOpen.has(S.wbCat+'|'+g.key);
    h+=`<details class="card wbg" data-wbg="${esc(S.wbCat+'|'+g.key)}" ${open?'open':''}><summary><span class="wbg-t">${esc(g.label)}</span><span class="hcount" style="margin-left:0">${g.qs.length} 題</span><span class="spacer"></span><button class="btn sm" data-act="wbgprac" data-i="${i}">練習這組 →</button></summary><div class="wbg-b">${g.qs.map(wbRow).join('')}</div></details>`;});
  return h+'</div>';
}
async function openHistory(id){
  const x=S.history.find(h=>h.id===id);if(!x)return;
  try{await ensureBodies((Array.isArray(x.items)?x.items:[]).map(it=>it.q));}catch(e){toast('題目載入失敗，請稍後再試');return;}
  const items=(Array.isArray(x.items)?x.items:[]).map(it=>{const q=S.questions.get(it.q);const n=q?q.options.length:0;
    let order=Array.isArray(it.o)&&it.o.length===n?it.o:[...Array(n).keys()];
    const done=it.d!==false;return{qid:it.q,order,chosen:Array.isArray(it.c)?it.c:[],text:String(it.t||''),ok:it.ok===true||it.ok===false?it.ok:null,skipped:!!it.s||(!done&&!x.finished),done:true,revealed:true};});
  items.forEach(it=>{if(it.skipped&&it.ok===null)it.ok=false;});
  S.session={id:x.id,fromHist:true,label:x.label,mode:x.mode,start:x.at,end:x.end,finished:x.finished!==false,idx:0,items};S.openRes=new Set();go('result');
}
async function deleteHistory(ids){
  ids=[...ids];if(!ids.length)return;
  const gone=new Set();for(const h of S.history)if(ids.includes(h.id))for(const it of (Array.isArray(h.items)?h.items:[]))if(it&&it.q)gone.add(it.q);
  S.history=S.history.filter(h=>!ids.includes(h.id));_stats=null;S.hsel.clear();
  // 錯題本：只保留仍有其他作答紀錄支撐的題目（上次答錯或標記猜對）；筆記不動
  const guessed=new Set();for(const h of S.history)for(const it of (Array.isArray(h.items)?h.items:[]))if(it&&it.g&&it.ok===true)guessed.add(it.q);
  if(!S.history.length){for(const [qid,m] of [...S.mine])if(m&&m.wb===true)setWB(qid,false);}
  else for(const qid of gone){if(mine(qid).wb!==true)continue;if(st(qid).last==='wrong'||guessed.has(qid))continue;setWB(qid,false);}
  if(S.session&&ids.includes(S.session.id))S.session.id=null;
  render();
  if(S.db&&S.uid){const r=await runPool(ids,id=>S.db.doc(histPath(id)).delete());toast(`已刪除 ${r.ok} 筆紀錄`+(r.fail?`，${r.fail} 筆失敗`:''));}else toast(`已刪除 ${ids.length} 筆紀錄`);
}
