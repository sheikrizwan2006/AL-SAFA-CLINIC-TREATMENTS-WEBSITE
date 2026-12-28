/* Al-Safa Polyclinic website. Shared by every page. */
document.getElementById('year').textContent=new Date().getFullYear();
let tamil=false;
const langBtn=document.getElementById('langBtn');
function setLang(ta){
 tamil=ta;document.documentElement.lang=ta?'ta':'en';
 document.querySelectorAll('[data-en]').forEach(el=>{el.innerHTML=ta?el.dataset.ta:el.dataset.en});
 langBtn.textContent=ta?'English':'தமிழ்';
}
langBtn.addEventListener('click',()=>{setLang(!tamil);try{localStorage.setItem('alsafa-lang',tamil?'ta':'en')}catch(e){}});
/* Keep the chosen language when moving between pages */
try{if(localStorage.getItem('alsafa-lang')==='ta')setLang(true)}catch(e){}
document.getElementById('toTop').addEventListener('click',e=>{e.preventDefault();window.scrollTo({top:0})});
/* Laptops (mouse): open booking, WhatsApp and map links in a new tab. Phones: open them directly. */
if(matchMedia('(hover:hover) and (pointer:fine)').matches)document.querySelectorAll('a[href^="http"]').forEach(a=>{a.target='_blank';a.rel='noopener'});
/* Mobile menu */
const nav=document.getElementById('nav'),menuBtn=document.getElementById('menuBtn');
const menu=o=>{nav.classList.toggle('open',o);menuBtn.setAttribute('aria-expanded',o)};
menuBtn.addEventListener('click',()=>menu(!nav.classList.contains('open')));
nav.addEventListener('click',e=>{if(e.target.closest('a')){menu(false);document.activeElement.blur()}});
addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
/* On the home page, underline the menu item for the section on screen */
if(document.getElementById('page-home')){
 const spots=[['home','/'],['services','/services'],['about','/about'],['contact','/contact']].map(([i,h])=>[document.getElementById(i),h]);
 const mark=()=>{let k='/',best=-1e9;spots.forEach(([s,h])=>{const t=s.getBoundingClientRect().top;if(t<200&&t>best){best=t;k=h}});
  nav.querySelectorAll(':scope>a,.dd>a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')===k))};
 addEventListener('scroll',mark,{passive:true});mark();
}
/* ===== Treatment Manager link =====
   The pages above are the starting content. Anything the manager publishes is loaded here
   and shown in its place. If the database cannot be reached, the starting content stays. */
(()=>{
const BLANK='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E';
const page=document.querySelector('.page[data-t]'),HERE=page&&page.id,CLINIC_NAME='Al-Safa Polyclinic',builtIn={},builtSrc={},FIRST={"hydrafacial": {"en": "Hydrafacial", "ta": "ஹைட்ராஃபேஷியல்"}, "medi-facial": {"en": "Medi-facial", "ta": "மெடி-ஃபேஷியல்"}, "chemical-peels": {"en": "Chemical Peels", "ta": "கெமிக்கல் பீல்ஸ்"}, "carbon-laser-peel": {"en": "Carbon Laser Peel", "ta": "கார்பன் லேசர் பீல்"}, "fractional-co2-laser": {"en": "Fractional CO2 Laser", "ta": "ஃப்ராக்ஷனல் CO2 லேசர்"}, "microneedling-rf": {"en": "Microneedling RF", "ta": "மைக்ரோநீட்லிங் RF"}, "subcision": {"en": "Subcision", "ta": "சப்சிஷன்"}, "prp-therapy": {"en": "PRP Therapy", "ta": "PRP சிகிச்சை"}, "intralesional-injections": {"en": "Intralesional Injections", "ta": "இன்ட்ராலீஷனல் ஊசிகள்"}, "q-switch-laser": {"en": "Q Switch Laser", "ta": "Q ஸ்விட்ச் லேசர்"}, "laser-toning": {"en": "Laser Toning", "ta": "லேசர் டோனிங்"}, "glutathione-therapy": {"en": "Glutathione Therapy", "ta": "குளுதாதயோன் சிகிச்சை"}, "under-eye-correction": {"en": "Under Eye Correction", "ta": "கண்ணுக்குக் கீழ் சீரமைப்பு"}, "botox": {"en": "Botox", "ta": "போடாக்ஸ்"}, "dermal-fillers": {"en": "Dermal Fillers", "ta": "டெர்மல் ஃபில்லர்கள்"}, "hifu": {"en": "HIFU", "ta": "HIFU"}, "thread-lift": {"en": "Thread Lift", "ta": "த்ரெட் லிஃப்ட்"}, "collagen-treatments": {"en": "Collagen Treatments", "ta": "கொலாஜன் சிகிச்சைகள்"}, "skin-booster-injection": {"en": "Skin Booster Injection", "ta": "ஸ்கின் பூஸ்டர் ஊசி"}, "laser-hair-removal": {"en": "Laser Hair Removal", "ta": "லேசர் முடி அகற்றுதல்"}, "skin-resurfacing": {"en": "Skin Resurfacing", "ta": "சரும மேற்பரப்பு சீரமைப்பு"}, "pigmentation-laser": {"en": "Pigmentation Laser", "ta": "நிறமி லேசர்"}, "tattoo-removal": {"en": "Tattoo Removal", "ta": "பச்சை குத்துதல் நீக்கம்"}},names={...FIRST},shown={},memory={};
const mk=(tag,...kids)=>{const e=document.createElement(tag);e.append(...kids);return e};
const plain=h=>{const t=document.createElement('textarea');t.innerHTML=h||'';return t.value};
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
const say=t=>{const en=String(t&&t.en||'').trim(),ta=String(t&&t.ta||'').trim();return{en:en||ta,ta:ta||en}};
const full=t=>!!say(t).en;
const get=el=>({en:plain(el.dataset.en),ta:plain(el.dataset.ta)});
const put=(el,t)=>{t=say(t);el.dataset.en=esc(t.en);el.dataset.ta=esc(t.ta);el.innerHTML=tamil?el.dataset.ta:el.dataset.en;el.hidden=!t.en;return el};
const cardsOf=id=>[...document.querySelectorAll('.card')].filter(c=>c.querySelector('.more').dataset.t===id).map(c=>({key:c.closest('.cat').id.slice(4),h:c.querySelector('h3'),p:c.querySelector('p')}));

/* The editable parts of one treatment page */
function parts(id){
 const p=document.getElementById(id),q=s=>p.querySelector(s),care=[...q('.care-grid').children],faq=q('.faq'),about=q('.cols').firstElementChild;
 return{p,h1:q('h1'),lead:q('.lead'),btn:q('.t-hero .btn'),img:q('.t-grid img'),cap:q('.t-grid figcaption'),crumb:q('.crumb'),dl:q('.facts dl'),facts:q('.facts'),cols:q('.cols'),about,
  panel:q('.panel'),proc:q('.proc'),steps:q('.steps'),care:q('.care'),careGrid:q('.care-grid'),before:care[0],after:care[1],effects:care[2],tell:care[3],urgent:q('.urgent span'),
  faqSec:faq.closest('section'),faq,notice:q('.notice'),cta:q('.cta'),others:q('.others')};
}
const list=box=>({heading:get(box.querySelector('h3')),items:[...box.querySelectorAll('li,p')].map(get)});
function read(id){
 const x=parts(id);
 return{name:get(x.h1),lead:get(x.lead),button:get(x.btn),image:null,caption:get(x.cap),
  facts:[...x.dl.children].map(d=>({label:get(d.children[0]),value:get(d.children[1])})),
  about:{heading:get(x.about.querySelector('h2')),items:[...x.about.querySelectorAll('p')].map(get),photos:[]},
  who:list(x.panel),
  steps:{heading:get(x.proc.querySelector('h2')),items:[...x.steps.children].map(l=>({title:get(l.children[0]),text:get(l.children[1])})),photos:[]},
  cases:{heading:{en:'Patient Transformations',ta:'நோயாளிகளின் மாற்றங்கள்'},items:[]},
  care:{heading:get(x.care.querySelector('h2')),photos:[]},
  before:list(x.before),after:list(x.after),effects:list(x.effects),tell:list(x.tell),urgent:get(x.urgent),
  faq:{heading:get(x.faqSec.querySelector('h2')),items:[...x.faq.children].map(d=>({q:get(d.children[0]),a:get(d.children[1])})),photos:[]},
  notice:get(x.notice),
  cta:{heading:get(x.cta.querySelector('h2')),text:get(x.cta.querySelector('p')),button:get(x.cta.querySelector('a'))},
  related:{heading:get(x.others.querySelector('h2')),ids:[...x.others.querySelectorAll('a')].map(a=>a.pathname.slice(1))}};
}
const cardText={};document.querySelectorAll('.card').forEach(c=>{const t=c.querySelector('.more').dataset.t;if(t)(cardText[t]||(cardText[t]={}))[c.closest('.cat').id.slice(4)]=get(c.querySelector('p'))});
if(page){builtIn[HERE]=read(HERE);builtSrc[HERE]=page.querySelector('.t-hero img').src}

function photos(parent,before,items){
 parent.querySelectorAll('.m-photos').forEach(e=>e.remove());
 items=(items||[]).filter(f=>f&&f.id);if(!items.length)return;
 const row=mk('div',...items.map(f=>{const i=mk('img');i.dataset.img=f.id;i.src=BLANK;i.alt=say(f.caption).en;return mk('figure',i,put(mk('figcaption'),f.caption))}));
 row.className='m-photos';parent.insertBefore(row,before);
}
/* Before and after photos: a case shows only when both photos are there, the section only when it has a case */
function cases(crumb,d){
 const old=crumb.parentNode.querySelector('.m-cases');if(old)old.remove();
 const items=(d.items||[]).filter(k=>k&&k.before&&k.after);if(!items.length)return;
 const span=(t,c)=>{const e=put(mk('span'),t);e.className=c;return e};
 const half=(k,en,ta)=>{const i=mk('img');i.dataset.img=k[en.toLowerCase()];i.src=BLANK;i.alt=[en,say(k.title).en].filter(Boolean).join(': ');const e=mk('div',i,span({en,ta},'m-tag'));return e};
 const n=items.length,count=span({en:n+(n===1?' case':' cases'),ta:n+' சிகிச்சை நேர்வு'+(n===1?'':'கள்')},'m-count');
 const head=mk('div',put(mk('h2'),d.heading),count);head.className='m-head';
 const grid=mk('div',...items.map(k=>{
  const shot=mk('div',half(k,'Before','முன்பு'),half(k,'After','பின்பு'));shot.className='m-shot';
  const chips=mk('div',...[k.concern,k.duration].filter(full).map(t=>put(mk('span'),t)));chips.className='m-chips';chips.hidden=!chips.children.length;
  const day=/^(\d{4})-(\d\d)-(\d\d)$/.exec(k.date||''),foot=mk('div',put(mk('span'),k.doctor));foot.className='m-by';
  if(day){const t=mk('time',day[3]+'/'+day[2]+'/'+day[1]);t.dateTime=k.date;foot.append(t)}foot.hidden=!day&&!full(k.doctor);
  const body=mk('div',put(mk('h3'),k.title),chips,put(mk('p'),k.text),foot);body.className='m-body';body.hidden=![k.title,k.concern,k.duration,k.text,k.doctor].some(full)&&!day;
  return mk('article',shot,body)}));grid.className='m-grid';
 if(n>1){ /* several cases slide sideways, so the main picture stays close to the top */
  const arrow=(d,label)=>{const b=mk('button');b.type='button';b.setAttribute('aria-label',label);b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(d<0?'m14 6-6 6 6 6':'m10 6 6 6-6 6')+'"/></svg>';b.onclick=()=>grid.scrollBy({left:d*grid.firstElementChild.offsetWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});return b};
  const back=arrow(-1,'Previous case'),next=arrow(1,'Next case'),nav=mk('div',back,next),ends=()=>{back.disabled=grid.scrollLeft<5;next.disabled=grid.scrollLeft>0&&grid.scrollLeft+grid.clientWidth>grid.scrollWidth-5};
  nav.className='m-nav';head.append(nav);grid.classList.add('many');grid.addEventListener('scroll',ends,{passive:true});ends()}
 const sec=mk('div',head,grid);sec.className='m-cases';crumb.after(sec);
}
function box(el,d){put(el.querySelector('h3'),d.heading);const it=d.items.filter(full),ul=el.querySelector('ul');
 if(ul)ul.replaceChildren(...it.map(t=>put(mk('li'),t)));else{el.querySelectorAll('p').forEach(e=>e.remove());el.append(...it.map(t=>put(mk('p'),t)))}
 el.hidden=!it.length}
/* Treatment names, and the cards on the home page */
function rename(id,saved){names[id]=saved&&full(saved.name)?saved.name:FIRST[id];
 cardsOf(id).forEach(k=>{put(k.h,names[id]);put(k.p,(saved&&saved.cards||{})[k.key]||cardText[id][k.key])});
 document.querySelectorAll('.others a[href="/'+id+'"],a[data-name="'+id+'"]').forEach(a=>put(a,names[id]))}
function apply(id,saved){
 const c={...builtIn[id],...saved},x=parts(id),any=(a,ph)=>a.length>0||!!(ph&&ph.length);
 put(x.h1,names[id]);put(x.lead,c.lead);put(x.btn,c.button);put(x.cap,c.caption);
 if(c.image&&c.image.id){if(x.img.dataset.img!==c.image.id){x.img.dataset.img=c.image.id;x.img.src=BLANK}x.img.alt=say(c.caption).en||say(names[id]).en}
 else if(x.img.dataset.img){delete x.img.dataset.img;x.img.src=builtSrc[id]}
 const facts=c.facts.filter(f=>full(f.label)||full(f.value));
 x.dl.dataset.n=facts.length;x.dl.replaceChildren(...facts.map(f=>mk('div',put(mk('dt'),f.label),put(mk('dd'),f.value))));x.facts.hidden=!facts.length;
 const about=c.about.items.filter(full);put(x.about.querySelector('h2'),c.about.heading);x.about.querySelectorAll('p').forEach(e=>e.remove());x.about.append(...about.map(t=>put(mk('p'),t)));
 photos(x.cols,null,c.about.photos);box(x.panel,c.who);x.about.hidden=!about.length;x.p.querySelector('.t-main').hidden=!any(about,c.about.photos)&&x.panel.hidden;
 const steps=c.steps.items.filter(s=>full(s.title)||full(s.text));put(x.proc.querySelector('h2'),c.steps.heading);
 x.steps.replaceChildren(...steps.map(s=>mk('li',put(mk('h3'),s.title),put(mk('p'),s.text))));photos(x.proc.firstElementChild,null,c.steps.photos);x.proc.hidden=!any(steps,c.steps.photos);
 cases(x.crumb,c.cases);
 put(x.care.querySelector('h2'),c.care.heading);['before','after','effects','tell'].forEach(k=>box(x[k],c[k]));photos(x.care.firstElementChild,x.urgent.parentNode,c.care.photos);
 put(x.urgent,c.urgent);x.urgent.parentNode.hidden=x.urgent.hidden;
 const faq=c.faq.items.filter(f=>full(f.q));put(x.faqSec.querySelector('h2'),c.faq.heading).hidden=!any(faq,c.faq.photos);
 x.faq.replaceChildren(...faq.map(f=>{const d=mk('details',put(mk('summary'),f.q),put(mk('p'),f.a));return d}));photos(x.faqSec.firstElementChild,x.notice,c.faq.photos);put(x.notice,c.notice);
 put(x.cta.querySelector('h2'),c.cta.heading);put(x.cta.querySelector('p'),c.cta.text);put(x.cta.querySelector('a'),c.cta.button);
 const rel=c.related.ids.filter(r=>r in names&&r!==id);put(x.others.querySelector('h2'),c.related.heading);x.others.hidden=!rel.length;
 x.others.querySelector('ul').replaceChildren(...rel.map(r=>{const a=mk('a');a.href='/'+r;return mk('li',put(a,names[r]))}));
 document.title=say(names[id]).en+' in Chennai | '+CLINIC_NAME;
}

/* Uploaded photos load only when their page is opened, and are then kept on the device */
async function fetchImage(id){
 const url=clinicDocs+'images/'+encodeURIComponent(id);let box=null;
 try{box=await caches.open('alsafa-images');const hit=await box.match(url);if(hit)return await hit.text()}catch(e){}
 const r=await clinicFetch('images/'+encodeURIComponent(id));if(!r.ok)throw Error(r.status);
 const src=(await r.json()).fields.data.stringValue;
 if(!/^data:image\/(webp|jpeg|png);base64,/.test(src))throw Error('not a photo');
 if(box)box.put(url,new Response(src)).catch(()=>{});
 return src;
}
function loadOne(img){
 const id=img.dataset.img;if(!id||img.dataset.ok===id)return;
 (memory[id]||(memory[id]=fetchImage(id))).then(src=>{if(img.dataset.img===id){img.src=src;img.dataset.ok=id}},()=>{
  delete memory[id];if(img.dataset.img!==id)return;
  if(img.closest('.t-grid')){img.src=builtSrc[page.id];return}
  const card=img.closest('article,figure'),sec=img.closest('.m-cases');card.hidden=true;if(sec)sec.hidden=!sec.querySelector('article:not([hidden])')});
}
/* Photos further down wait until the visitor scrolls near them */
const near=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){near.unobserve(e.target);loadOne(e.target)}}),{rootMargin:'700px'});
function loadImages(){
 if(!page)return;
 page.querySelectorAll('img[data-img]').forEach(img=>{
  const id=img.dataset.img;if(img.dataset.ok===id)return;
  if(img.closest('.t-grid'))loadOne(img);else near.observe(img);
 });
}

if(!clinicDocs)return;
 const KEY='alsafa-content';let busy=false,last=0;
 const show=map=>{
 const read=id=>{try{return map[id]?JSON.parse(map[id]):null}catch(e){return null}};
 const changed=id=>map[id]!==shown[id];
 for(const id in FIRST)if(changed(id))rename(id,read(id));
 if(page){if(changed(HERE))try{apply(HERE,read(HERE))}catch(e){console.warn('Could not show the edits',e);apply(HERE,null)}loadImages()}
 for(const id in FIRST)shown[id]=map[id];};
 const refresh=async first=>{
  if(busy||Date.now()-last<5000)return;busy=true;last=Date.now();
  try{const r=await(first||clinicFetch('content/published'));
   if(r.ok||r.status===404){const f=r.ok&&(await r.json()).fields||{},map={};for(const k in f)map[k]=f[k].stringValue;show(map);try{localStorage.setItem(KEY,JSON.stringify(map))}catch(e){}}
  }catch(e){}finally{busy=false}};
 try{const old=localStorage.getItem(KEY);if(old)show(JSON.parse(old))}catch(e){}
 refresh(window.clinicFirst);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});

})();
