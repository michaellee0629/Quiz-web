"use strict";
/* 全頁事件處理（點擊、輸入、鍵盤） */

/* ============ events ============ */
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-act]');if(!el)return;
  const a=el.dataset.act;
  if(el.tagName==='A')e.preventDefault();
  const F=S.filter,B=S.bank;
  switch(a){
    case 'go':if(el.dataset.v==='practice'&&S.view==='session'&&S.session&&!S.session.finished){if(!await ask('要放棄這次作答嗎？','放棄',true))return;}closeModal();go(el.dataset.v);break;
    case 'close':closeModal();break;
    case 'close2':cancelModal2();break;
    case 'appear':toggleAppear();break;
    case 'note-del':{const id=el.dataset.id;if(!await ask('刪除這則筆記？刪除後無法復原。','刪除',true))return;
      if(noteTimers[id]){clearTimeout(noteTimers[id]);noteTimers[id]=null;}
      setMine(id,{...mine(id),note:''});
      $$(`[data-nbox="${id}"]`).forEach(box=>{const t=box.querySelector('textarea[data-note]');if(t)t.value='';showNoteView(box);});
      $$(`[data-saved="${id}"]`).forEach(x=>x.textContent='');
      toast('已刪除筆記');if(S.view==='notes')render();break;}
    case 'ncans':{const c=el.closest('.nc');if(!c)break;const on=c.classList.toggle('reveal');el.textContent=on?'隱藏答案':'顯示答案';break;}
    case 'ncjump':{const t=document.getElementById(el.dataset.v);if(t)t.scrollIntoView({behavior:'smooth',block:'start'});break;}
    case 'pstep':{const c=pCount();F.count=Math.max(0,Math.min(c.m,c.n+(+el.dataset.v)));render();break;}
    case 'pset':F.count=el.dataset.v==='all'?'all':+el.dataset.v;render();break;
    case 'hjump':{const t=document.getElementById(el.dataset.v);if(t)t.scrollIntoView({behavior:'smooth',block:'start'});break;}
    case 'note-done':{const box=el.closest('[data-nbox]');if(!box)break;const t=box.querySelector('textarea[data-note]');if(t){flushNote(t);setMine(t.dataset.note,{...mine(t.dataset.note),note:t.value});}const h=box.querySelector('.mdhelp');if(h)h.hidden=true;const hb=box.querySelector('.mdb[data-md="help"]');if(hb)hb.classList.remove('on');showNoteView(box);if(t&&!t.value.trim())t.blur();break;}
    case 'tbl-ar':tblSync();S.tbl.rows.push(Array(S.tbl.rows[0].length).fill(''));renderTable();break;
    case 'tbl-ac':tblSync();S.tbl.rows.forEach(r=>r.push(''));S.tbl.align.push('l');renderTable();break;
    case 'tbl-dr':tblSync();S.tbl.rows.splice(+el.dataset.i,1);renderTable();break;
    case 'tbl-dc':{tblSync();const j=+el.dataset.j;S.tbl.rows.forEach(r=>r.splice(j,1));S.tbl.align.splice(j,1);renderTable();break;}
    case 'tbl-al':{tblSync();S.tbl.align[+el.dataset.j]=el.dataset.v;renderTable();break;}
    case 'tbl-hr':tblSync();S.tbl.hr=el.checked;renderTable();break;
    case 'tbl-hc':tblSync();S.tbl.hc=el.checked;renderTable();break;
    case 'tbl-ok':tblDone();break;
    case 'apal':setPal(el.dataset.v);break;
    case 'amode':setMode(el.dataset.v);break;
    case 'note-edit':{if(e.target.closest('a'))return;const box=el.closest('[data-nbox]');if(!box)return;if(box.classList.contains('editing'))return;const t=box.querySelector('textarea[data-note]'),v=box.querySelector('.md');box.classList.add('editing');v.hidden=!t.value.trim();t.hidden=false;const b=box.querySelector('[data-act="note-edit"].btn');if(b)b.hidden=true;t.style.height='auto';t.style.height=Math.max(90,t.scrollHeight+2)+'px';t.focus();t.setSelectionRange(t.value.length,t.value.length);break;}
    case 'tag':toggleTag(el.dataset.scope,el.dataset.tag,false);break;
    case 'porig':S.pick.orig=el.checked;render();break;
    case 'pk-tab':if(S.pick.tab!==el.dataset.v){S.pick.tab=el.dataset.v;S.pick.q='';F.count='auto';render();}break;
    case 'pk-open':{const tab=el.dataset.tab||S.pick.tab,d=+el.dataset.d;S.pick.path[tab]=pkPath(tab).slice(0,d).concat(el.dataset.id);pkRefreshCols(tab);const b=$(tab==='srcf'?'#pk-colsbox-srcf':'#pk-colsbox');if(b)b.scrollLeft=b.scrollWidth;break;}
    case 'pk-tog':{pkToggle(el.dataset.tab||S.pick.tab,el.dataset.id);render();break;}
    case 'pk-srcopen':S.pick.srcOpen=!S.pick.srcOpen;render();break;
    case 'pk-srcclr':S.pick.sel.srcf.clear();F.count='auto';render();break;
    case 'pk-rm':pkToggle(S.pick.tab,el.dataset.id);render();break;
    case 'pk-clear':S.pick.sel[S.pick.tab].clear();F.count='auto';render();break;
    case 'pk-st':{const P=S.pick.st,v=el.dataset.v;P.has(v)?P.delete(v):P.add(v);F.count='auto';render();break;}
    case 'untag':{const X=el.dataset.scope==='p'?F:B;X.tags.delete(el.dataset.tag);X.ex.delete(el.dataset.tag);if(el.dataset.scope==='p')F.count='auto';B.page=0;render();break;}
    case 'tfopen':{const T=S.tf[el.dataset.scope];T.open.set(el.dataset.tag,!el.classList.contains('open'));render();break;}
    case 'tfexmode':S.tf[el.dataset.scope].exmode=el.dataset.v==='1';render();break;
    case 'yrq':{const sc=el.dataset.scope,X=sc==='p'?F:B;const ys=allYears();const mx=ys[ys.length-1]||0;const f=mx-(+el.dataset.v)+1;X.yr=(X.yr.from===f&&!X.yr.to)?{from:0,to:0}:{from:f,to:0};if(sc==='p')F.count='auto';B.page=0;render();break;}
    case 'yrclr':{const X=el.dataset.scope==='p'?F:B;X.yr={from:0,to:0};if(el.dataset.scope==='p')F.count='auto';B.page=0;render();break;}
    case 'tftab':{const T=S.tf[el.dataset.scope];T.cat=el.dataset.v;T.q='';render();break;}
    case 'tfdom':{S.tf[el.dataset.scope].dom=el.dataset.v;render();break;}
    case 'taggrp':{const set=el.dataset.scope==='p'?F.tags:B.tags;let tags=[];try{tags=JSON.parse(el.dataset.tags);}catch(_){}
      {const X=el.dataset.scope==='p'?F:B;for(const x of [...X.ex])if(tags.some(t=>tagMatch(x,t)||tagMatch(t,x)))X.ex.delete(x);}
      if(tags.length&&tags.every(t=>set.has(t)))tags.forEach(t=>set.delete(t));
      else{for(const t of tags){for(const x of [...set]){if(tagMatch(x,t))set.delete(x);}set.add(t);}}
      if(el.dataset.scope==='p')F.count='auto';B.page=0;render();break;}
    case 'clrtags':{const X=el.dataset.scope==='p'?F:B;X.tags.clear();X.ex.clear();X.yr={from:0,to:0};if(el.dataset.scope==='p')F.count='auto';B.page=0;render();break;}
    case 'pstatus':F.status=el.dataset.v;F.count='auto';render();break;
    case 'pcount':F.count=el.dataset.v==='all'?'all':+el.dataset.v;render();break;
    case 'porder':F.order=el.dataset.v;render();break;
    case 'pmode':F.mode=el.dataset.v;render();break;
    case 'pshuf':F.shuffleOpts=el.checked;break;
    case 'pauto':S.autoSubmit=el.checked;try{localStorage.setItem('qb.autoSubmit',el.checked?'1':'0');}catch(_){}break;
    case 'start':pkStart();break;
    case 'pshuf':F.shuffleOpts=el.checked;try{localStorage.setItem('qb.shuffleOpts',el.checked?'1':'0');}catch(_){}render();break;
    case 'ptimeauto':{const n=pCount().n;F.timeLimit=Math.max(1,Math.ceil(n*1.2));render();break;}
    case 'pick':pickOpt(+el.dataset.o);break;
    case 'submit':submitCur();break;
    case 'self':{const it=curItem();it.ok=el.dataset.v==='1';it.done=true;syncAns();wbAfter(it);saveHistory();render();break;}
    case 'guess':{const it=curItem();if(!it)break;it.guess=!it.guess;const s2=S.session;
      if(it.guess){if(s2.mode==='practice'||s2.finished)setWB(it.qid,true);toast('已加入錯題本');}
      else if(it.ok!==false&&(s2.mode==='practice'||s2.finished))setWB(it.qid,false);
      render();break;}
    case 'hgowb':S.histTab='wb';go('history');break;
    case 'htab':S.histTab=el.dataset.v;render();break;
    case 'hwb':S.histTab='wb';closeModal();go('history');break;
    case 'wbcat':S.wbCat=el.dataset.v;render();break;
    case 'wbgprac':{e.preventDefault();const g=(S._wbGroups||[])[+el.dataset.i];if(g)startSession(g.qs,{...F,count:'all',prioritize:false},'錯題本・'+g.label+' '+g.qs.length+' 題');break;}
    case 'wbrm':setWB(el.dataset.id,false);toast('已移出錯題本');render();break;
    case 'wbpractice':{const qs=wbQs();startSession(qs,{...F,count:'all',prioritize:false},'錯題本 '+qs.length+' 題');break;}
    case 'next':nextQ();break;
    case 'prev':moveTo(S.session.idx-1);break;
    case 'skip':moveTo(S.session.idx+1);break;
    case 'jump':moveTo(+el.dataset.i);break;
    case 'finish':{const s=S.session;const left=s.items.filter(x=>!x.chosen.length&&!x.text).length;if(!await ask(left?`還有 ${left} 題沒作答，確定交卷？`:'確定交卷？','交卷'))return;finishSession();break;}
    case 'quit':{const s=S.session;const any=s.items.some(x=>x.done||x.chosen.length);if(!any){S.session=null;go('practice');break;}
      const r=await ask('結束這次作答並查看結果？','查看結果');if(r)finishSession();break;}
    case 'rself':{const it=S.session.items[+el.dataset.i];it.ok=el.dataset.v==='1';saveHistory();render();break;}
    case 'retrywrong':{const s=S.session;const qs=s.items.filter(x=>x.ok===false).map(x=>S.questions.get(x.qid)).filter(Boolean);startSession(qs,{...F,mode:s.mode,count:'all'},'重做錯題：'+(s.label||''));break;}
    case 'retryall':{const s=S.session;const qs=s.items.map(x=>S.questions.get(x.qid)).filter(Boolean);startSession(qs,{...F,mode:s.mode,count:'all'},'再做一次：'+(s.label||''));break;}
    case 'star':{const id=el.dataset.id;const m={...mine(id),star:!mine(id).star};setMine(id,m);$$(`.star[data-id="${id}"]`).forEach(b=>{b.classList.toggle('on',m.star);b.setAttribute('aria-pressed',m.star);});break;}
    case 'zoom':{const z=document.createElement('div');z.className='zoom';z.innerHTML=`<img src="${esc(el.getAttribute('src'))}">`;z.onclick=()=>z.remove();document.body.appendChild(z);break;}
    case 'chk-ok':{const q=S.questions.get(el.dataset.id);if(!q)break;const nq={...q,check:'',checkOK:true};try{await saveQuestion(nq);toast('已移出待檢查');}catch(e){dbErr(e);}render();break;}
    case 'bclearall':B.view='all';B.node='';B.type='';B.media='';B.search='';B.page=0;render();break;
    case 'bsrchclr':B.search='';B.page=0;render();break;
    case 'pvnav':pvNav(+el.dataset.v);break;
    case 'bstatus':B.status=el.dataset.v;B.page=0;render();break;
    case 'bsel':el.checked?B.sel.add(el.dataset.id):B.sel.delete(el.dataset.id);renderBankList();break;
    case 'bselall':{const list=bankList().slice(B.page*50,B.page*50+50);list.forEach(q=>el.checked?B.sel.add(q.id):B.sel.delete(q.id));renderBankList();break;}
    case 'bselfilter':bankList().forEach(q=>B.sel.add(q.id));renderBankList();break;
    case 'bview':B.view=el.dataset.v;B.page=0;render();break;
    case 'bnode':B.node=B.node===el.dataset.id&&el.classList.contains('bn-lab')?'':el.dataset.id;if(el.classList.contains('chip'))B.node='';B.page=0;render();break;
    case 'bnopen':{const id=el.dataset.id,open=el.getAttribute('aria-expanded')==='true';if(open){B.open.delete(id);B.shut.add(id);}else{B.open.add(id);B.shut.delete(id);}render();break;}
    case 'bfclr':B[el.dataset.k]='';B.page=0;render();break;
    case 'bcur':bankOpen(el.dataset.id);break;
    case 'bmove':bankMove(+el.dataset.v);break;
    case 'btagrm':bankTag(el.dataset.id,el.dataset.tag,false);break;
    case 'bclr':B.sel.clear();renderBankList();break;
    case 'bpage':B.page+=+el.dataset.v;renderBankList();window.scrollTo(0,0);break;
    case 'bpractice':{const qs=allQs().filter(q=>B.sel.has(q.id));startSession(qs,{...F,count:'all'},'題庫勾選 '+qs.length+' 題');break;}
    case 'baddtag':{const v=await prompt2(`替 ${B.sel.size} 題加標籤`,'標籤（逗號分隔）','例：重點, 出處:113期末');if(!v)return;const add=splitTags(v);if(!add.length)return;
      const qs=allQs().filter(q=>B.sel.has(q.id));const r=await runPool(qs,q=>saveQuestion({...q,tags:uniq([...q.tags,...add])}));toast(`已更新 ${r.ok} 題`);render();break;}
    case 'brmtag':{const qs=allQs().filter(q=>B.sel.has(q.id));const ts=uniq(qs.flatMap(q=>q.tags));if(!ts.length){toast('這些題目沒有標籤');return;}
      openModal(`<div class="mhead"><h2>移除標籤</h2><button class="btn sm ghost" data-act="close">✕</button></div><p class="small muted">點一下標籤，就從選取的 ${qs.length} 題中移除。</p><div class="chips">${ts.map(t=>`<button class="chip" data-act="rmtag" data-tag="${esc(t)}">${esc(t)} ✕</button>`).join('')}</div>`,'sm');break;}
    case 'rmtag':{const t=el.dataset.tag;el.disabled=true;const qs=allQs().filter(q=>B.sel.has(q.id)&&q.tags.includes(t));await runPool(qs,q=>saveQuestion({...q,tags:q.tags.filter(x=>x!==t)}));el.remove();toast(`已從 ${qs.length} 題移除「${t}」`);render();break;}
    case 'bdel':{if(!await ask(`確定刪除 ${B.sel.size} 題？此動作無法復原。`,'刪除',true))return;const ids=[...B.sel];const r=await runPool(ids,id=>deleteQuestion(id));B.sel.clear();toast(`已刪除 ${r.ok} 題`);render();break;}
    case 'preview':preview(el.dataset.id);break;
    case 'ed-tbl':{const t=$('#'+el.dataset.t);if(t)openTable(t);break;}
    case 'hsel':el.checked?S.hsel.add(el.dataset.id):S.hsel.delete(el.dataset.id);render();break;
    case 'hselall':if(el.checked)S.history.forEach(h=>S.hsel.add(h.id));else S.hsel.clear();render();break;
    case 'hopen':openHistory(el.dataset.id);break;
    case 'hdelsel':{const n=S.hsel.size;if(!n)return;if(!await ask(`刪除選取的 ${n} 筆作答紀錄？刪除後無法復原。`,'刪除',true))return;deleteHistory(S.hsel);break;}
    case 'hdelall':{const n=S.history.length;if(!n)return;if(!await ask(`刪除全部 ${n} 筆作答紀錄？刪除後無法復原，各題的對錯統計也會歸零。`,'全部刪除',true))return;deleteHistory(S.history.map(h=>h.id));break;}
    case 'edit':{const q=S.questions.get(el.dataset.id);if(q)openEditor(q);break;}
    case 'del':{const id=el.dataset.id;if(!await ask('確定刪除這一題？','刪除',true))return;try{await deleteQuestion(id);toast('已刪除');}catch(err){dbErr(err);}render();break;}
    case 'newq':openEditor(null);break;
    case 'ed-type':syncEd();S.ed.type=el.dataset.v;if(S.ed.type!=='short'&&S.ed.options.length<2)S.ed.options.push({t:'',c:false},{t:'',c:false});if(S.ed.type==='single'){let f=false;S.ed.options.forEach(o=>{if(o.c){if(f)o.c=false;f=true;}});}renderEditor();break;
    case 'ed-add-opt':syncEd();S.ed.options.push({t:'',c:false});renderEditor();$$('.ed-opt').pop()?.focus();break;
    case 'ed-del-opt':syncEd();S.ed.options.splice(+el.dataset.i,1);renderEditor();break;
    case 'ed-img-del':syncEd();S.ed.images.splice(+el.dataset.i,1);renderEditor();break;
    case 'ed-addtag':{const i=$('#ed-tags');const cur=splitTags(i.value);const t=el.dataset.tag;if(!cur.includes(t)){i.value=[...cur,t].join(', ');}break;}
    case 'ed-save':saveEditor();break;
    case 'ed-anyof':syncEd();S.ed.anyOf=el.checked;if(!el.checked){let f=false;S.ed.options.forEach(o=>{if(o.c){if(f)o.c=false;f=true;}});}renderEditor();break;
    case 'imode':S.imp.mode=el.dataset.v;S.imp.parsed=null;render();break;
    case 'iparse':{const I=S.imp;I.tags=$('#itags').value;const t=$('#itext').value;if(I.mode==='text'){I.text=t;I.parsed=parseText(t);}else{I.json=t;try{I.parsed=parseJSON(t);}catch(err){toast('JSON 格式錯誤：'+err.message);return;}}render();break;}
    case 'iclear':S.imp.parsed=null;render();break;
    case 'idrop':S.imp.parsed.splice(+el.dataset.i,1);render();break;
    case 'iedit':{const i=+el.dataset.i;const p=S.imp.parsed[i];openEditor({...p,id:'tmp'},q=>{q._note=p._note;q._star=p._star;S.imp.parsed[i]=q;render();});break;}
    case 'isave':S.imp.tags=$('#itags').value;doImport();break;
    case 'npractice':startSession(notedQs(),{...F,count:'all'},'有筆記的題目');break;
    case 'export':exportJSON(false);break;
    case 'backup':runBackup();break;
    case 'export2':exportJSON(true);break;
    case 'nexport':exportJSON(true,true);break;
    case 'copyexp':{const t=$('#exp-txt');try{await navigator.clipboard.writeText(t.value);toast('已複製');}catch(_){t.select();toast('請按 Ctrl/⌘+C 複製');}break;}
  }
});
// inputs
const noteTimers={};
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.matches('textarea[data-note]')){const id=t.dataset.note;
    const box=t.closest('[data-nbox]');if(box){box.classList.add('editing');const v=box.querySelector('.md');clearTimeout(t._pv);t._pv=setTimeout(()=>{v.innerHTML=md(t.value);v.hidden=!t.value.trim();},80);}t.style.height='auto';t.style.height=Math.max(70,t.scrollHeight+2)+'px';
    $$(`[data-saved="${id}"]`).forEach(x=>x.textContent='編輯中…');
    clearTimeout(noteTimers[id]);noteTimers[id]=setTimeout(()=>{setMine(id,{...mine(id),note:t.value});$$(`[data-saved="${id}"]`).forEach(x=>x.textContent=S.uid?'已儲存':'未登入，不會保存');$$(`textarea[data-note="${id}"]`).forEach(o=>{if(o!==t){o.value=t.value;const b=o.closest('[data-nbox]');if(b)showNoteView(b);}});},700);return;}
  if(t.id==='pcount'){const v=parseInt(t.value,10);S.filter.count=v>0?v:0;const n=pCount().n;const pn=$('#pn');if(pn)pn.textContent=n;const sb=$('[data-act="start"]');if(sb)sb.disabled=!n;return;}
  if(t.id==='ptime'){const v=parseFloat(t.value);S.filter.timeLimit=v>0?v:'';return;}
  if(t.matches('.tf-q')){const sc=t.id.slice(4);S.tf[sc].q=t.value;const b=$('#tfb-'+sc);if(b)b.innerHTML=sc==='b'?tfAllHTML(S.bank.tags,sc):tfBody(S.filter.tags,sc);$$(`[data-act="tftab"][data-scope="${sc}"]`).forEach(x=>x.classList.toggle('on',!t.value&&x.dataset.v===S.tf[sc].cat));return;}
  if(t.id==='pkq'){S.pick.q=t.value;pkRefreshCols();return;}
  if(t.id==='bsearch'){S.bank.search=t.value;S.bank.page=0;renderBankList();return;}
  if(t.id==='nsearch'){S.notesSearch=t.value;renderNotesList();return;}
  if(t.id==='itext'){if(S.imp.mode==='text')S.imp.text=t.value;else S.imp.json=t.value;return;}
  if(t.id==='itags'){S.imp.tags=t.value;return;}
  if(t.matches('textarea[data-ans]')){const it=curItem();if(it)it.text=t.value;}
});
document.addEventListener('change',async e=>{
  const t=e.target;
  if(t.id==='btype'||t.id==='bmedia'||t.id==='bsort'){S.bank[t.id.slice(1)]=t.value;S.bank.page=0;renderBankList();return;}
  if(t.id==='pstat'){S.filter.status=t.value;S.filter.count='auto';render();return;}
  if(t.matches('select[data-yr]')){const sc=t.dataset.scope,X=sc==='p'?S.filter:S.bank;X.yr={...X.yr,[t.dataset.yr]:+t.value||0};if(X.yr.from&&X.yr.to&&X.yr.from>X.yr.to)X.yr={from:X.yr.to,to:X.yr.from};if(sc==='p')S.filter.count='auto';S.bank.page=0;render();return;}
  if(t.id==='ifile'&&t.files[0]){const f=t.files[0];const txt=await f.text();const I=S.imp;
    if(/\.json$/i.test(f.name)||/^\s*[\[{]/.test(txt)){I.mode='json';I.json=txt;try{I.parsed=parseJSON(txt);}catch(err){toast('JSON 格式錯誤：'+err.message);I.parsed=null;}}
    else{I.mode='text';I.text=txt;I.parsed=parseText(txt);}
    I.tags=$('#itags')?.value??I.tags;render();}
});
document.addEventListener('keydown',e=>{
  {const ap=$('#appear');if(ap&&!ap.hidden&&e.key==='Escape'){toggleAppear(false);return;}}
  if(S.modal2){if(e.key==='Escape')cancelModal2();return;}
  if(S.modal){if(e.key==='Escape')closeModal();else if(S.pvId&&$('#modal .pvnav')&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){const a=document.activeElement;if(!(a&&/^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName))){e.preventDefault();pvNav(e.key==='ArrowRight'?1:-1);}}return;}
  const z=$('.zoom');if(z&&e.key==='Escape'){z.remove();return;}
  if(e.target&&e.target.id==='btagadd'&&e.key==='Enter'){e.preventDefault();const v=e.target.value.trim();if(v)bankTag(e.target.dataset.id,v,true);return;}
  if(S.view==='bank'&&!(e.metaKey||e.ctrlKey||e.altKey)){const ae=document.activeElement;if(!(ae&&/^(TEXTAREA|INPUT|SELECT)$/.test(ae.tagName))){
    if(e.key==='j'||e.key==='J'){e.preventDefault();bankMove(1);return;}if(e.key==='k'||e.key==='K'){e.preventDefault();bankMove(-1);return;}
    if((e.key==='e'||e.key==='E')&&S.bank.cur&&S.canEdit){const q=S.questions.get(S.bank.cur);if(q){e.preventDefault();openEditor(q);}return;}}}
  if(S.view!=='session'||!S.session)return;
  const a=document.activeElement;if(a&&/^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName))return;
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  const s=S.session,it=curItem(),q=S.questions.get(it.qid);
  let d=-1;if(/^[1-8]$/.test(e.key))d=+e.key-1;else if(/^[a-hA-H]$/.test(e.key))d=e.key.toUpperCase().charCodeAt(0)-65;
  if(d>=0&&q&&q.type!=='short'){if(d<it.order.length){e.preventDefault();pickOpt(it.order[d]);}return;}
  if(e.key==='Enter'){e.preventDefault();
    if(s.mode==='practice'){if(q&&!it.done&&!(q.type==='short'&&it.revealed))submitCur();else if(it.done||!q)nextQ();}
    else{if(s.idx<s.items.length-1)nextQ();}return;}
  if(e.key==='ArrowRight'){moveTo(s.idx+1);}else if(e.key==='ArrowLeft'){moveTo(s.idx-1);}
});
