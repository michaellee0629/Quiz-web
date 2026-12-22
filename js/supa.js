"use strict";
/* ============ Supabase：連線、登入身分、資料存取、圖片 ============
 *
 * 資料放在哪裡（Supabase 專案裡）
 *   questions   每題一列：id、data（題目內容 JSON）、is_public（公開／鎖定）、updated_at
 *   members     成員名單：email、role（reader＝成員，可看全部鎖定題；partial＝成員，只看部分書；admin＝管理員）
 *   member_books  partial 成員可以看哪幾本書：email、grp（書名＝出處標籤的第一段）
 *   questions.grp 每題屬於哪本書，資料庫依出處標籤自動算
 *   user_data   每個人自己的資料：user_id、key、data
 *                 key＝題目 id        → 筆記、收藏、錯題本
 *                 key＝_h/s/<id>      → 作答紀錄
 *   Storage 的 qimg（私有 bucket）
 *                 pub/<檔名>   公開題的圖片，所有人可讀
 *                 lock/<檔名>  鎖定題的圖片，只有成員可讀
 *
 * 誰能讀寫什麼由資料庫的 RLS 規則決定（見 README 的 SQL），網頁這邊只是照著用。
 */
const SB=window.supabase.createClient(SUPA_URL,SUPA_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});

/* 題目沒有指定公開或鎖定時的預設：
 * 出處是醫師國考、或沒有出處 → 公開；其他出處（教科書、題庫書）→ 鎖定 */
/* 題目屬於哪本書（出處標籤的第一段），和資料庫裡 questions.grp 的算法一樣 */
function bookOf(tags){const t=(tags||[]).find(x=>typeof x==='string'&&x.startsWith('出處:'));return t?t.slice(3).split('/')[0]:'';}
function autoPub(tags){return !(tags||[]).some(t=>/^出處:/.test(t)&&!/^出處:醫師國考/.test(t));}

function sbErr(e){
  if(!e)return e;if(e.code&&/^(invalid_argument|unavailable|resource_exhausted|quota_exceeded|too_big|not_found)$/.test(e.code))return e;
  const m=String(e.message||e);let code='unknown';
  if(e.code==='42501'||/row-level security|permission denied|not authorized|unauthorized|JWT/i.test(m))code='invalid_argument';
  else if(e.status===429||/rate limit/i.test(m))code='resource_exhausted';
  else if(/fetch|network|timeout|load failed/i.test(m))code='unavailable';
  return {code,message:m};
}
function snap(id,data){return{id,exists:data!=null,data:()=>data};}

/* 沿用原本程式的寫法：db.doc(路徑).get / set / update / delete */
function sbDoc(path){
  let m=/^questions\/(.+)$/.exec(path);
  if(m){const id=m[1];return{
    async get(){const {data,error}=await SB.from('questions').select('data,is_public').eq('id',id).maybeSingle();if(error)throw sbErr(error);return snap(id,data?{...data.data,pub:data.is_public}:null);},
    async set(d){const {error}=await SB.from('questions').upsert({id,data:d,is_public:d.pub!==false});if(error)throw sbErr(error);},
    async update(p){const s=await this.get();if(!s.exists)throw{code:'not_found',message:'題目不存在'};await this.set({...s.data(),...p});},
    async delete(){const {error}=await SB.from('questions').delete().eq('id',id);if(error)throw sbErr(error);}};}
  m=/^data\/users\/([^/]+)\/(.+)$/.exec(path);
  if(m){const uid=m[1],key=m[2];return{
    async get(){const {data,error}=await SB.from('user_data').select('data').eq('user_id',uid).eq('key',key).maybeSingle();if(error)throw sbErr(error);return snap(key,data?data.data:null);},
    async set(d){const {error}=await SB.from('user_data').upsert({user_id:uid,key,data:d});if(error)throw sbErr(error);},
    async update(p){const s=await this.get();await this.set({...(s.data()||{}),...p});},
    async delete(){const {error}=await SB.from('user_data').delete().eq('user_id',uid).eq('key',key);if(error)throw sbErr(error);}};}
  throw{code:'invalid_argument',message:'不支援的資料路徑：'+path};
}
const DB={doc:sbDoc};

/* 分頁讀完整張表（Supabase 一次最多回 1000 列） */
async function sbAll(build,onPage){const out=[],P=1000;
  for(let from=0;;from+=P){const {data,error}=await build().range(from,from+P-1);if(error)throw sbErr(error);out.push(...data);if(onPage)onPage(out.length);if(data.length<P)break;}
  return out;}

/* ----- 登入身分 ----- */
const ME={user:null,email:'',role:null,books:[]};
async function loadMe(){
  const {data}=await SB.auth.getSession();const s=data&&data.session;
  ME.user=s?s.user:null;ME.email=String((ME.user&&ME.user.email)||'').toLowerCase();ME.role=null;
  if(ME.user){const r=await SB.from('members').select('role').eq('email',ME.email).maybeSingle();if(!r.error&&r.data)ME.role=r.data.role;
    if(ME.role==='partial'){const b=await SB.from('member_books').select('grp').eq('email',ME.email);if(!b.error)ME.books=b.data.map(x=>x.grp).sort();}}
}
/* 登入／登出（包括在別的分頁）後重新載入，題目快取會依新身分重來 */
function watchAuth(){SB.auth.onAuthStateChange((ev,s)=>{const id=s&&s.user?s.user.id:null;if(id!==(ME.user?ME.user.id:null))setTimeout(()=>location.reload(),50);});}
async function sendLoginLink(email){
  const {error}=await SB.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname}});
  if(error)throw error;
}
async function signOut(){try{await idbWipe();}catch(e){}try{localStorage.removeItem('qb.imgurl');}catch(e){}await SB.auth.signOut();location.reload();}

/* ----- 圖片 -----
 * 題目的 images 欄位存的是 Storage 路徑（pub/… 或 lock/…）。
 * bucket 是私有的，要先換成有時效的網址（signed URL）才能顯示；
 * 換好之前先放一個透明的佔位圖，換好後直接替換。 */
const IMG={url:new Map(),q:new Set(),t:null,wait:new Map()};
const IMG_TTL=86400;
try{const o=JSON.parse(localStorage.getItem('qb.imgurl')||'{}');const now=Date.now();for(const k in o)if(Array.isArray(o[k])&&o[k][1]>now+3600e3)IMG.url.set(k,o[k]);}catch(e){}
function saveImgCache(){try{const now=Date.now(),o={};let n=0;for(const [k,v] of [...IMG.url].reverse()){if(v[1]>now+3600e3&&n++<3000)o[k]=v;}localStorage.setItem('qb.imgurl',JSON.stringify(o));}catch(e){}}
const PH=p=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"><!--${p}--></svg>`);
function okUrl(c){return c&&c[1]>Date.now()+600e3;}
function imgSrc(s){
  if(typeof s!=='string'||!s)return '';if(s.startsWith('data:'))return s;
  const c=IMG.url.get(s);if(okUrl(c))return c[0];
  IMG.q.add(s);clearTimeout(IMG.t);IMG.t=setTimeout(signImgs,30);return PH(s);
}
async function signImgs(){
  const paths=[...IMG.q];IMG.q.clear();
  for(let i=0;i<paths.length;i+=100){const part=paths.slice(i,i+100);
    let res=null;try{res=await SB.storage.from(IMG_BUCKET).createSignedUrls(part,IMG_TTL);}catch(e){}
    const rows=(res&&res.data)||[];
    for(const r of rows){const u=r&&(r.signedUrl||r.signedURL);if(!u||r.error)continue;
      IMG.url.set(r.path,[u,Date.now()+IMG_TTL*1000]);const ph=PH(r.path);
      document.querySelectorAll('img').forEach(im=>{if(im.getAttribute('src')===ph)im.setAttribute('src',u);});}
    for(const p of part){const w=IMG.wait.get(p);if(w){IMG.wait.delete(p);w.forEach(f=>f());}}}
  saveImgCache();
}
/* 一定要拿到真正網址時用（例如備份下載圖片） */
function imgUrl(s){const now=imgSrc(s);if(!now.startsWith('data:image/svg+xml'))return Promise.resolve(now);
  return new Promise(res=>{const a=IMG.wait.get(s)||[];a.push(()=>{const c=IMG.url.get(s);res(okUrl(c)?c[0]:'');});IMG.wait.set(s,a);});}

const IMG_EXT={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp','image/svg+xml':'svg'};
const IMG_TYPE={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml'};
const dupErr=e=>e&&/exist|duplicate|409/i.test(String(e.message||'')+' '+String(e.statusCode||e.status||''));
async function putImg(path,blob){
  const {error}=await SB.storage.from(IMG_BUCKET).upload(path,blob,{contentType:blob.type||undefined,upsert:false,cacheControl:'31536000'});
  if(error&&!dupErr(error))throw sbErr(error);return path;
}
/* 上傳新圖片：檔名用內容的指紋，同一張圖不會重複存 */
async function uploadImg(blob,pub){
  const buf=await blob.arrayBuffer();const h=await crypto.subtle.digest('SHA-256',buf);
  const hex=[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');
  return putImg((pub?'pub':'lock')+'/'+hex.slice(0,24)+'.'+(IMG_EXT[blob.type]||'bin'),blob);
}
/* 題目改成公開或鎖定時，圖片也要放到對應的資料夾（複製一份，原本的不動） */
async function fixImgFolders(q){
  const want=q.pub!==false?'pub':'lock',out=[];
  for(const s of q.images||[]){
    if(typeof s==='string'&&/^(pub|lock)\//.test(s)&&!s.startsWith(want+'/')){
      const to=want+s.slice(s.indexOf('/'));
      const {error}=await SB.storage.from(IMG_BUCKET).copy(s,to);if(error&&!dupErr(error))throw sbErr(error);out.push(to);}
    else out.push(s);}
  q.images=out;
}

/* 存檔：直接讓瀏覽器下載 */
function saveBlob(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},5000);}
