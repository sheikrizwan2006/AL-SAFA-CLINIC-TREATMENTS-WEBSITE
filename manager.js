'use strict';
/* Al-Safa Treatment Manager. Text and photos are kept in the clinic's Firebase database:
   content/published  one field per treatment, holding that page's text as JSON
   images/{id}        one uploaded photo each */
const $=id=>document.getElementById(id),CFG=window.CLINIC||{},READY=!!(CFG.projectId&&CFG.apiKey);
const DB='https://firestore.googleapis.com/v1/projects/'+CFG.projectId+'/databases/(default)/documents',ROOT='projects/'+CFG.projectId+'/databases/(default)/documents/';
const clone=o=>JSON.parse(JSON.stringify(o)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const el=(tag,props={},...kids)=>{const e=document.createElement(tag);for(const k in props)k.includes('-')?e.setAttribute(k,props[k]):e[k]=props[k];e.append(...kids.flat().filter(k=>k!=null));return e};
const MAX_PHOTOS=4,MAX_CASES=10,PHOTO_CHARS=400000,BATCH_CHARS=4000000,DOC_BYTES=1000000;

let original={},originalSrc={},cats=[],raw={},live={},draft={},savedAt={},photos={},fresh=new Set(),cur=null,lang='en',size=1280,docTime=null;

/* ---------- small helpers ---------- */
let toastT;
function toast(text,{bad=false,action,run}={}){const t=$('toast'),b=t.lastElementChild;t.firstElementChild.textContent=text;t.classList.toggle('bad',bad);b.hidden=!action;b.textContent=action||'';b.onclick=()=>{t.hidden=true;run()};t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,bad||action?9000:5000)}
function ask(title,text,yes){return new Promise(done=>{const d=$('ask');$('askTitle').textContent=title;$('askText').textContent=text;$('askYes').textContent=yes;let ok=false;$('askYes').onclick=()=>{ok=true;d.close()};$('askNo').onclick=()=>d.close();d.onclose=()=>done(ok);d.showModal()})}

/* ---------- sign in ---------- */
const SKEY='alsafa-manager';let session=null;
const readSession=()=>{for(const s of[sessionStorage,localStorage])try{const v=JSON.parse(s.getItem(SKEY));if(v)return v}catch(e){}return null};
const keep=()=>{sessionStorage.removeItem(SKEY);localStorage.removeItem(SKEY);if(session)(session.stay?localStorage:sessionStorage).setItem(SKEY,JSON.stringify({refresh:session.refresh,email:session.email,stay:session.stay}))};
const AUTH={INVALID_LOGIN_CREDENTIALS:'That email or password is not right.',INVALID_PASSWORD:'That email or password is not right.',EMAIL_NOT_FOUND:'That email or password is not right.',USER_DISABLED:'This account has been turned off.',TOO_MANY_ATTEMPTS_TRY_LATER:'Too many tries. Wait a few minutes, then try again.',OPERATION_NOT_ALLOWED:'Email sign-in is not turned on in Firebase yet (SETUP.md, step 2).',CONFIGURATION_NOT_FOUND:'Email sign-in is not turned on in Firebase yet (SETUP.md, step 2).'};
async function post(url,body){let r;try{r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}catch(e){throw Error('No internet connection. Check it and try again.')}
 const j=await r.json().catch(()=>({}));if(!r.ok){const c=String(j.error&&j.error.message||'').split(' ')[0];const e=Error(AUTH[c]||(/API.key/i.test(j.error&&j.error.message)?'The apiKey in clinic-config.js is not right.':'Could not sign in ('+(c||r.status)+').'));e.auth=true;throw e}return j}
const idt=m=>'https://identitytoolkit.googleapis.com/v1/accounts:'+m+'?key='+encodeURIComponent(CFG.apiKey);
async function token(){
 if(session.id&&Date.now()<session.until)return session.id;
 let j;try{j=await post('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(CFG.apiKey),{grant_type:'refresh_token',refresh_token:session.refresh})}
 catch(e){if(e.auth)throw Error('Your sign-in has ended. Open this site in a new tab, sign in with "Keep me signed in", then publish again here.');throw e}
 session.id=j.id_token;session.refresh=j.refresh_token;session.until=Date.now()+(j.expires_in-90)*1000;keep();return session.id;
}
$('loginForm').onsubmit=async e=>{e.preventDefault();const m=$('loginMsg'),b=$('loginBtn');m.className='msg';m.textContent='';b.disabled=true;b.textContent='Signing in…';
 try{const j=await post(idt('signInWithPassword'),{email:$('user').value.trim(),password:$('pass').value,returnSecureToken:true});
  session={id:j.idToken,refresh:j.refreshToken,email:j.email,stay:$('stay').checked,until:Date.now()+(j.expiresIn-90)*1000};keep();$('pass').value='';start()}
 catch(x){m.textContent=x.message}finally{b.disabled=false;b.textContent='Sign in'}};
$('forgot').onclick=async()=>{const m=$('loginMsg'),email=$('user').value.trim();m.className='msg';if(!email){m.textContent='Type your email above first.';$('user').focus();return}
 try{await post(idt('sendOobCode'),{requestType:'PASSWORD_RESET',email});m.className='msg ok';m.textContent='If that email has an account, a link to set a new password is on its way.'}catch(x){m.textContent=x.message}};
$('signOut').onclick=async()=>{if(dirtyIds().length&&!await ask('Sign out without publishing?','You have changes that are not on the website yet. They will be lost.','Sign out'))return;session=null;keep();leaving=true;location.reload()};
let leaving=false;addEventListener('beforeunload',e=>{if(!leaving&&dirtyIds().length)e.preventDefault()});

/* ---------- database ---------- */
async function getDoc(path){
 let r;try{r=await fetch(DB+'/'+path+'?key='+encodeURIComponent(CFG.apiKey),{cache:'no-store'})}catch(e){throw Error('No internet connection. Check it and try again.')}
 if(r.status===404){const j=await r.json().catch(()=>({}));if(/database/i.test(j.error&&j.error.message)&&/does not exist/i.test(j.error.message))throw Error('The Firebase database has not been created yet (SETUP.md, step 3).');return null}
 if(!r.ok)throw Error(r.status===403?'The database refused to open. Check that the rules were published (SETUP.md, step 3).':'The database did not answer ('+r.status+'). Try again in a minute.');
 return r.json();
}
async function pull(){const d=await getDoc('content/published'),map={};docTime=d?d.updateTime:null;for(const k in d&&d.fields||{})map[k]=d.fields[k].stringValue;return map}
function adopt(id,json){raw[id]=json;const o=json?JSON.parse(json):null;savedAt[id]=o&&o._at;if(o)delete o._at;live[id]={...clone(original[id]),...o}}
function photo(id){return photos[id]||(photos[id]=getDoc('images/'+encodeURIComponent(id)).then(d=>{if(!d)throw Error('missing');const s=photos[id]=d.fields.data.stringValue;send({type:'image',id,data:s});return s}).catch(e=>{delete photos[id];throw e}))}
const usedPhotos=c=>[c.image,...c.about.photos,...c.steps.photos,...c.care.photos,...c.faq.photos].filter(Boolean).map(p=>p.id).concat(c.cases.items.flatMap(k=>[k.before,k.after]).filter(Boolean));

/* ---------- preview ---------- */
const view=$('view');const send=m=>view.contentWindow.postMessage(m,'*');
let showT;function show(open){clearTimeout(showT);showT=setTimeout(()=>send({type:'show',id:cur,content:draft[cur],lang,open}),open?0:120)}
function fit(){const f=$('frame'),w=f.clientWidth,h=f.clientHeight;if(!w||!h)return;const s=Math.min(1,w/size);view.style.width=size+'px';view.style.height=h/s+'px';view.style.transform='translateX('+Math.max(0,(w-size*s)/2)+'px) scale('+s+')'}
new ResizeObserver(fit).observe($('frame'));
document.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));if(b.dataset.size){size=+b.dataset.size;fit()}else{lang=b.dataset.lang;show()}});
if(innerWidth<=760)document.querySelector('[data-size="390"]').click();
$('previewBtn').onclick=()=>{$('pre').classList.add('open');fit();$('closePre').focus()};
const closePre=()=>$('pre').classList.remove('open');$('closePre').onclick=closePre;
const toPreview=sec=>send({type:'scroll',id:cur,sec,cat:Object.keys(draft[cur].cards)[0]});
addEventListener('message',e=>{if(e.source!==view.contentWindow)return;const m=e.data||{};
 if(m.type==='ready'&&!cats.length){original=m.content;originalSrc=m.src;cats=m.cats;begin()}
 if(m.type==='pick'&&cur){closePre();goSection(m.sec,true)}});

/* ---------- treatment list ---------- */
const isDirty=id=>!same(tidy(draft[id]),tidy(live[id])),dirtyIds=()=>Object.keys(draft).filter(isDirty);
function drawList(){
 const find=$('search').value.trim().toLowerCase(),seen=new Set(),box=$('list');box.replaceChildren();
 cats.forEach(c=>{const ids=c.ids.filter(id=>!seen.has(id)&&seen.add(id)&&(draft[id].name.en+' '+draft[id].name.ta).toLowerCase().includes(find));if(!ids.length)return;
  box.append(el('h2',{textContent:c.name}),...ids.map(id=>{const b=el('button',{type:'button',onclick:()=>open(id)},el('span',{textContent:draft[id].name.en||live[id].name.en}));b.dataset.id=id;if(isDirty(id))b.append(el('small',{textContent:'Unsaved'}));if(id===cur)b.setAttribute('aria-current','page');return b}))});
 if(!box.children.length)box.append(el('p',{className:'none',textContent:'No treatment matches that.'}));
}
$('search').oninput=drawList;
const side=o=>{$('side').classList.toggle('open',o);$('listBtn').setAttribute('aria-expanded',o)};
$('listBtn').onclick=()=>side(!$('side').classList.contains('open'));
$('editor').addEventListener('click',()=>side(false));addEventListener('keydown',e=>{if(e.key==='Escape'){side(false);closePre()}});

/* ---------- editor ---------- */
const SECTIONS=[['top','Top of page'],['cases','Before / after photos'],['facts','Quick facts'],['about','About'],['who','Who it helps'],['steps','Step by step'],['care','Care advice'],['faq','Questions'],['cta','Booking banner'],['related','Related'],['card','Home page card']];
const at=path=>path.split('.').reduce((o,k)=>o[k],draft[cur]);
const T=()=>({en:'',ta:''});let known=new Map(),num=0;
const svg=d=>{const s=el('span');s.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';return s.firstChild};
const grow=t=>{if(!CSS.supports('field-sizing','content')){t.style.height='auto';t.style.height=t.scrollHeight+2+'px'}};

/* One text, in English and Tamil */
function text(path,label,{req}={}){
 const v=at(path),note=el('p',{className:'stale',textContent:'The English changed. Check that the Tamil still matches.',hidden:true});
 const stale=()=>{const was=known.get(v.ta.trim());note.hidden=!(v.ta.trim()&&was&&!was.has(v.en.trim()))};
 const area=(k,name)=>{const t=el('textarea',{id:'t'+(++num),rows:1,value:v[k],lang:k,placeholder:k==='ta'?'If empty, the English is shown':'',oninput:()=>{v[k]=t.value;t.classList.remove('err');grow(t);stale();changed()}});if(req&&k==='en')t.dataset.req=1;return el('div',{},el('label',{htmlFor:t.id,textContent:name}),t,k==='ta'?note:null)};
 stale();return el('fieldset',{className:'f'},el('legend',{textContent:label}),el('div',{className:'pair'},area('en','English'),area('ta','Tamil')));
}
const redraw=()=>{const y=$('editor').scrollTop;drawForm();$('editor').scrollTop=y;changed()};
/* A list whose rows can be added, moved and removed */
function rows(path,{word,make,row,max=20}){
 const a=at(path),focusNew=()=>{const f=$('form').querySelectorAll('[data-list="'+path+'"]>.item');const t=f[f.length-1]&&f[f.length-1].querySelector('textarea');t&&t.focus()};
 const box=el('div',{className:'items'});box.dataset.list=path;
 a.forEach((x,i)=>{const move=d=>{a.splice(i+d,0,a.splice(i,1)[0]);redraw()};
  box.append(el('div',{className:'item'},el('div',{},row(path+'.'+i,i)),el('div',{className:'tools'},
   el('button',{type:'button',title:'Move up','aria-label':'Move '+word+' '+(i+1)+' up',disabled:!i,onclick:()=>move(-1)},svg('m6 14 6-6 6 6')),
   el('button',{type:'button',title:'Move down','aria-label':'Move '+word+' '+(i+1)+' down',disabled:i===a.length-1,onclick:()=>move(1)},svg('m6 10 6 6 6-6')),
   el('button',{type:'button',className:'del',title:'Remove','aria-label':'Remove '+word+' '+(i+1),onclick:()=>{const id=cur,gone=a.splice(i,1)[0];redraw();toast('Removed the '+word+'.',{action:'Undo',run:()=>{a.splice(i,0,gone);if(id===cur)redraw();else{drawList()}}})}},svg('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5')))))});
 return[box,make?el('button',{type:'button',className:'add',textContent:'Add a '+word,disabled:a.length>=max,onclick:()=>{a.push(make());redraw();focusNew()}}):null];
}
const points=(path,word)=>rows(path,{word,make:T,row:(p,i)=>text(p,word[0].toUpperCase()+word.slice(1)+' '+(i+1))});

/* Photos: shrunk in the browser so pages stay quick, which also strips location data */
async function shrink(file,max=1600,limit=PHOTO_CHARS){
 const url=URL.createObjectURL(file),img=new Image();
 try{img.src=url;await img.decode()}catch(e){throw Error('This file cannot be opened as a photo. Use a JPG, PNG or WebP file.')}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}
 const big=Math.max(img.naturalWidth,img.naturalHeight);if(!big)throw Error('This file cannot be opened as a photo. Use a JPG, PNG or WebP file.');
 for(;;max=Math.round(max*.8)){const s=Math.min(1,max/big),c=el('canvas',{width:Math.max(1,Math.round(img.naturalWidth*s)),height:Math.max(1,Math.round(img.naturalHeight*s))}),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);
  for(const q of[.86,.76,.66]){let d=c.toDataURL('image/webp',q);if(!d.startsWith('data:image/webp'))d=c.toDataURL('image/jpeg',q);if(d.length<=limit)return d}}
}
async function take(file,use,...limits){if(!file)return;const id=cur;try{const data=await shrink(file,...limits),pid='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);photos[pid]=data;fresh.add(pid);send({type:'image',id:pid,data});use(pid);if(id===cur)redraw();else drawList()}catch(e){toast(e.message,{bad:true})}}
function picker(label,use,...limits){const i=el('input',{type:'file',accept:'image/*',hidden:true,onchange:()=>{take(i.files[0],use,...limits);i.value=''}});return[el('button',{type:'button',className:'add',textContent:label,onclick:()=>i.click()}),i]}
function droppable(box,use,...limits){box.ondragover=e=>{e.preventDefault();box.classList.add('drop')};box.ondragleave=e=>{if(!box.contains(e.relatedTarget))box.classList.remove('drop')};box.ondrop=e=>{e.preventDefault();box.classList.remove('drop');take(e.dataTransfer.files[0],use,...limits)};return box}
function thumb(id,alt){const i=el('img',{alt});if(typeof photos[id]==='string')i.src=photos[id];else photo(id).then(s=>i.src=s,()=>i.alt='This photo could not be loaded');return i}
function mainPhoto(){
 const d=draft[cur],use=id=>d.image={id};
 return el('fieldset',{className:'f'},el('legend',{textContent:'Main picture'}),droppable(el('div',{className:'pic'},d.image?thumb(d.image.id,'Current main picture'):el('img',{src:originalSrc[cur],alt:'Current main picture'}),
  el('div',{},picker('Replace picture',use),d.image?el('button',{type:'button',className:'add',textContent:'Use the original drawing',onclick:()=>{d.image=null;redraw()}}):null,el('p',{textContent:'Choose a photo or drop one here. It is shown in a wide 3:2 shape, so the edges may be cut off.'}),d.image&&same(d.caption,original[cur].caption)?el('p',{className:'stale',textContent:'The text under the picture still describes the original drawing. Change it to match your photo.'}):null)),use));
}
function photoList(sec){
 const path=sec+'.photos',a=at(path),full=a.length>=MAX_PHOTOS;
 return[el('h3',{textContent:'Photos in this section'}),
  ...rows(path,{word:'photo',row:(p,i)=>el('div',{},droppable(el('div',{className:'pic shot'},thumb(a[i].id,'Photo '+(i+1)),el('div',{},picker('Replace photo',id=>a[i].id=id))),id=>a[i].id=id),text(p+'.caption','Caption (optional)'))}),
  el('div',{},full?el('p',{className:'stale',textContent:'This section has the most photos it can hold ('+MAX_PHOTOS+').'}):picker('Add a photo',id=>a.push({id,caption:T()})))];
}
/* One before/after case: two photos and their details */
function caseRow(p,i){
 const k=at(p),slot=(key,name)=>{const use=id=>k[key]=id;
  return droppable(el('div',{className:'slot'},el('strong',{textContent:name+' photo'}),k[key]?thumb(k[key],name+' photo, case '+(i+1)):el('div',{className:'empty',textContent:'No photo yet'}),
   picker(k[key]?'Replace':'Add '+name.toLowerCase()+' photo',use,1200,280000),k[key]?el('button',{type:'button',className:'link',textContent:'Remove',onclick:()=>{k[key]='';redraw()}}):null),use,1200,280000)};
 const day=el('input',{type:'date',id:'d'+i,value:k.date,oninput:()=>{k.date=day.value;changed()}});
 return[el('h4',{textContent:'Case '+(i+1)}),el('div',{className:'slots'},slot('before','Before'),slot('after','After')),
  k.before&&k.after?null:el('p',{className:'stale',textContent:'Patients will not see this case until it has both photos.'}),
  text(p+'.title','Title'),text(p+'.concern','Concern or area'),text(p+'.duration','Time taken'),text(p+'.text','Description'),text(p+'.doctor','Doctor'),
  el('div',{className:'f'},el('label',{className:'day',htmlFor:day.id,textContent:'Date (optional)'}),day)];
}
const newCase=()=>({before:'',after:'',title:T(),concern:T(),duration:T(),text:T(),doctor:{en:'Dr. S. A. Fathima',ta:'டாக்டர் S. A. ஃபாத்திமா'},date:''});
const H=t=>el('h3',{textContent:t});
const heading=p=>text(p,'Section heading');
const FORM={
 top:()=>[text('name','Treatment name',{req:1}),text('lead','Short description'),text('button','Button label'),mainPhoto(),text('caption','Text under the picture')],
 facts:()=>rows('facts',{word:'fact',max:4,make:()=>({label:T(),value:T()}),row:p=>[text(p+'.label','Label'),text(p+'.value','Text')]}),
 about:()=>[heading('about.heading'),H('Paragraphs'),points('about.items','paragraph'),photoList('about')],
 who:()=>[heading('who.heading'),H('Points'),points('who.items','point')],
 steps:()=>[heading('steps.heading'),H('Steps'),rows('steps.items',{word:'step',make:()=>({title:T(),text:T()}),row:(p,i)=>[text(p+'.title','Step '+(i+1)+' title'),text(p+'.text','Step '+(i+1)+' text')]}),photoList('steps')],
 cases:()=>[at('cases.items').length?heading('cases.heading'):null,rows('cases.items',{word:'case',max:MAX_CASES,make:newCase,row:caseRow})],
 care:()=>[heading('care.heading'),...[['before','“Before” box'],['after','“After” box'],['effects','“Possible side effects” box'],['tell','“Tell the doctor if” box']].flatMap(([k,n])=>[H(n),text(k+'.heading','Box heading'),points(k+'.items',k==='effects'?'paragraph':'point')]),photoList('care'),H('Warning message'),text('urgent','Shown in the red box, before the clinic’s phone number')],
 faq:()=>[heading('faq.heading'),H('Questions'),rows('faq.items',{word:'question',make:()=>({q:T(),a:T()}),row:(p,i)=>[text(p+'.q','Question '+(i+1)),text(p+'.a','Answer')]}),photoList('faq'),H('Small print'),text('notice','Medical note under the questions')],
 cta:()=>[text('cta.heading','Heading'),text('cta.text','Text'),text('cta.button','Button label')],
 related:()=>{const r=at('related.ids'),left=Object.keys(draft).filter(i=>i!==cur&&!r.includes(i));const s=el('select',{'aria-label':'Add a related treatment',onchange:()=>{r.push(s.value);redraw()}},el('option',{value:'',textContent:'Add a treatment…'}),left.map(i=>el('option',{value:i,textContent:draft[i].name.en})));
  return[heading('related.heading'),el('div',{className:'chips'},r.map((i,n)=>el('span',{},draft[i]?draft[i].name.en:i,el('button',{type:'button',textContent:'×','aria-label':'Remove '+(draft[i]?draft[i].name.en:i),onclick:()=>{r.splice(n,1);redraw()}})))),s]},
 card:()=>Object.keys(at('cards')).map(k=>text('cards.'+k,'Description under “'+(cats.find(c=>c.key===k)||{}).name+'”'))
};
const HINT={facts:'The brown strip under the main picture. Up to 4.',card:'The short text on this treatment’s card on the home page. The card’s title is the treatment name.',cases:'Shown first when a patient opens this treatment, above its name and main picture. A case appears only when it has both photos. Keep the treated area near the middle of each photo. Only add photos the patient has agreed in writing to publish.',care:'Only add patient photos you have permission to publish.'};
function drawForm(){
 num=0;known=new Map();(function walk(o){if(o&&typeof o==='object'){if(typeof o.ta==='string'&&typeof o.en==='string'){const k=o.ta.trim();known.has(k)||known.set(k,new Set());known.get(k).add(o.en.trim())}else Object.values(o).forEach(walk)}})(live[cur]);
 $('form').replaceChildren(...SECTIONS.map(([k,n])=>{const s=el('section',{className:'sec',id:'s-'+k},el('h2',{textContent:n}),HINT[k]?el('p',{className:'hint',textContent:HINT[k]}):null,...[FORM[k]()].flat(9).filter(Boolean));return s}));
 $('form').querySelectorAll('textarea').forEach(grow);
}
let lastSec='';
$('form').addEventListener('focusin',e=>{const s=e.target.closest('.sec');if(s&&s.id.slice(2)!==lastSec){lastSec=s.id.slice(2);clearTimeout(jumpT);jumpT=setTimeout(()=>toPreview(lastSec),200);mark(lastSec)}});let jumpT;
function mark(sec){$('jump').querySelectorAll('button').forEach(b=>{const on=b.dataset.sec===sec;on?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current');if(on)$('jump').scrollTo({left:b.offsetLeft-$('jump').offsetLeft-60})})}
function goSection(sec,fromPreview){const s=$('s-'+sec),ed=$('editor');ed.scrollTop+=s.getBoundingClientRect().top-ed.querySelector('.bar').getBoundingClientRect().bottom-14;s.classList.remove('flash');void s.offsetWidth;s.classList.add('flash');mark(sec);lastSec=sec;if(!fromPreview)toPreview(sec)}
$('jump').append(...SECTIONS.map(([k,n])=>{const b=el('button',{type:'button',textContent:n,onclick:()=>goSection(k)});b.dataset.sec=k;return b}));

/* Trim text and leave out rows with nothing in them */
function tidy(c){
 const t=v=>({en:v.en.trim(),ta:v.ta.trim()}),has=v=>v.en||v.ta;
 const walk=o=>Array.isArray(o)?o.map(walk).filter(x=>typeof x!=='object'||x===null||x.id||Object.values(x).some(v=>typeof v==='string'?v:has(v))):o&&typeof o==='object'?(typeof o.en==='string'?t(o):Object.fromEntries(Object.entries(o).map(([k,v])=>[k,walk(v)]))):o;
 return walk(c);
}
let changeT;
function changed(){show();clearTimeout(changeT);changeT=setTimeout(status,150)}
let working=false;
function status(){
 const d=isDirty(cur),s=$('state');$('name').textContent=draft[cur].name.en||'(no name)';
 s.className=d?'dirty':'';s.textContent=d?'You have changes that are not on the website yet':savedAt[cur]?'Last published '+new Date(savedAt[cur]).toLocaleString([],{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):'Showing the original content';
 $('publish').disabled=!d||!READY||working;$('publish').textContent=working?'Publishing…':'Publish';$('discard').disabled=!d||working;$('reset').disabled=working;$('reset').hidden=same(tidy(draft[cur]),tidy(original[cur]));
 $('viewLive').href=(CFG.websiteUrl||'../main-website/index.html').replace(/#.*$/,'')+'#'+cur;drawList();
}
function open(id){cur=id;lastSec='';side(false);drawForm();$('editor').scrollTop=0;mark('top');status();usedPhotos(draft[id]).forEach(p=>photo2preview(p));show(true);setTimeout(()=>toPreview('cases'),30);try{sessionStorage.setItem('alsafa-open',id)}catch(e){}}
function photo2preview(p){if(typeof photos[p]==='string')send({type:'image',id:p,data:photos[p]});else photo(p).catch(()=>{})}
$('discard').onclick=async()=>{if(await ask('Discard your changes?','“'+live[cur].name.en+'” goes back to what is on the website now.','Discard changes')){draft[cur]=clone(live[cur]);redraw();status()}};
$('reset').onclick=async()=>{if(await ask('Go back to the original content?','All text and photos on this page return to how the website was first made. Visitors see the change after you publish.','Use original content')){draft[cur]=clone(original[cur]);redraw();status()}};

/* ---------- publish ---------- */
$('publish').onclick=async()=>{
 const id=cur,c=tidy(draft[id]);
 if(!c.name.en){const t=$('form').querySelector('[data-req]');goSection('top');t.classList.add('err');t.focus();return toast('Give the treatment an English name first.',{bad:true})}
 working=true;$('toast').hidden=true;status();
 try{
  const auth=await token(),before=draft[id];let tries=0;const sent=new Set();
  const put=p=>({update:{name:ROOT+'images/'+p,fields:{data:{stringValue:photos[p]}}}});
  const commit=async writes=>{try{return await fetch(DB+':commit?key='+encodeURIComponent(CFG.apiKey),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},body:JSON.stringify({writes})})}catch(e){throw Error('No internet connection. Your changes are still here; try again.')}};
  const refuse=async(r,st)=>{throw Error(r.status===403||r.status===401?session.email+' is not allowed to publish. Add this email to the database rules (SETUP.md, step 3).':r.status===429?'The free daily limit has been reached. Try again tomorrow.':'Could not publish ('+(st||r.status)+'). Your changes are still here; try again.')};
  for(;;){
   const now=await pull();
   if(now[id]!==raw[id]){if(!await ask('This page was changed by someone else','Another person published “'+c.name.en+'” after you opened it. If you continue, your version replaces theirs.','Publish mine'))return;adopt(id,now[id])}
   const back=same(c,tidy(original[id])),json=back?undefined:JSON.stringify({...c,_at:Date.now()});
   const total=Object.entries({...now,[id]:json}).reduce((n,[k,v])=>n+(v?new Blob([k,v]).size:0),0);if(total>DOC_BYTES)throw Error('There is too much text to save. Shorten some text and try again.');
   const was=now[id]?usedPhotos(live[id]):[],used=usedPhotos(c),field='`'+id+'`';
   /* One request can only be so big, so many new photos go up in several */
   let news=used.filter(p=>fresh.has(p)&&!sent.has(p));
   while(news.reduce((n,p)=>n+photos[p].length,0)>BATCH_CHARS){let n=0;const part=news.filter(p=>(n+=photos[p].length)<=BATCH_CHARS),r=await commit(part.map(put));if(!r.ok)await refuse(r);part.forEach(p=>sent.add(p));news=news.filter(p=>!sent.has(p))}
   const writes=[...news.map(put),
    {update:{name:ROOT+'content/published',fields:back?{}:{[id]:{stringValue:json}}},updateMask:{fieldPaths:[field]},currentDocument:docTime?{updateTime:docTime}:{exists:false}},
    ...was.filter(p=>!used.includes(p)).map(p=>({delete:ROOT+'images/'+p}))];
   const r=await commit(writes);
   if(r.ok){used.forEach(p=>fresh.delete(p));was.filter(p=>!used.includes(p)).forEach(p=>{if(typeof photos[p]==='string')fresh.add(p)});adopt(id,json);if(same(tidy(before),c))draft[id]=clone(live[id]);if(cur===id)redraw();
    toast('Published. Visitors see it when they open or refresh the page.',{action:'View page',run:()=>window.open((CFG.websiteUrl||'').replace(/#.*$/,'')+'#'+id,'_blank','noopener')});return}
   const j=await r.json().catch(()=>({})),st=j.error&&j.error.status;
   if((st==='FAILED_PRECONDITION'||st==='ABORTED'||st==='ALREADY_EXISTS'||st==='NOT_FOUND')&&++tries<4)continue;
   await refuse(r,st);
  }
 }catch(e){toast(e.message,{bad:true})}finally{working=false;status()}
};

/* ---------- start ---------- */
let begun=false;
async function begin(){ /* the preview has handed over the website's original content */
 begun=true;if(READY&&!session)return;
 try{const map=READY?await pull():{};for(const id in original)adopt(id,map[id])}
 catch(e){$('loading').textContent=e.message;return}
 draft=clone(live);send({type:'load',content:live});
 $('loading').hidden=true;$('app').style.visibility='';let first=null;try{first=sessionStorage.getItem('alsafa-open')}catch(e){}
 open(first in draft?first:cats[0].ids[0]);fit();
}
function start(){
 $('login').hidden=true;$('loading').hidden=false;$('app').hidden=false;$('app').style.visibility='hidden';
 if(session){$('email').textContent=session.email;$('signOut').hidden=false}
 if(begun)begin();
}
session=READY?readSession():null;$('setup').hidden=READY;
if(READY&&!session){$('login').hidden=false;$('loading').hidden=true;$('user').focus()}else start();
send({type:'hello'});
