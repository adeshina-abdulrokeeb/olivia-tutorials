// Shared helpers. Every value from people, peers or AI goes through H`` (escaped) or md() (sanitised).
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
class Raw{constructor(s){this.s=s}toString(){return this.s}}
const raw=s=>new Raw(s),val=v=>v instanceof Raw?v.s:Array.isArray(v)?v.map(val).join(''):v===false||v==null?'':esc(v);
const H=(t,...v)=>new Raw(t.reduce((a,s,i)=>a+s+(i<v.length?val(v[i]):''),''));
const COURSE={mth:{code:'MTH 101',name:'Elementary Mathematics I'},chm:{code:'CHM 101',name:'General Chemistry I'},phy:{code:'PHY 101',name:'General Physics I'}};
const MATH={delimiters:[{left:'$$',right:'$$',display:true},{left:'\\[',right:'\\]',display:true},{left:'$',right:'$',display:false},{left:'\\(',right:'\\)',display:false}],throwOnError:false,strict:false};
const math=el=>{try{renderMathInElement(el,MATH)}catch(e){console.error(e)}for(const x of $$('[data-blob]',el)){const id=x.dataset.blob;delete x.dataset.blob;Blobs.src(id,x.dataset.ask!=='0').then(u=>u?x.src=u:x.dispatchEvent(new Event('noblob')))}return el};
function md(s){const k=[];s=String(s??'').replace(/\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$/g,m=>{k.push(m);return `@@M${k.length-1}@@`});
  const h=DOMPurify.sanitize(marked.parse(s),{FORBID_TAGS:['style','form','input','button','img','iframe','video','audio'],FORBID_ATTR:['style','id','class']});return raw(h.replace(/@@M(\d+)@@/g,(_,i)=>esc(k[i])))}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const mem={get(k,d){try{return JSON.parse(localStorage.getItem('ot:'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('ot:'+k,JSON.stringify(v))}catch{}},del(k){try{localStorage.removeItem('ot:'+k)}catch{}}};
let toastT;function toast(s){$('#toast').textContent=s;clearTimeout(toastT);toastT=setTimeout(()=>$('#toast').textContent='',4200)}
const link=u=>/^https:\/\//.test(u)||/^pdf\/[\w.-]+\.pdf$/.test(u)?u:'#library';
const clock=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')};
const day=t=>new Date(t).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}),hour=t=>new Date(t).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
const inputTime=t=>{const d=new Date(t);return new Date(t-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pack=(q,l)=>({l,q:q.q,e:q.e,o:shuffle([q.a,...q.w]),a:q.a});
const ICON={pen:'<path d="M4 20l4-1L19 8l-3-3L5 16z"/>',mark:'<path d="M5 19h14M8 15l8-9 3 3-8 8H8z"/>',line:'<path d="M5 19L19 5"/>',arrow:'<path d="M5 19L19 5M11 5h8v8"/>',rect:'<rect x="4" y="6" width="16" height="12"/>',ell:'<ellipse cx="12" cy="12" rx="8" ry="6"/>',text:'<path d="M5 6h14M12 6v13"/>',erase:'<path d="M8 19h11M5 14l8-8 6 6-7 7H9z"/>',laser:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',undo:'<path d="M9 7L4 12l5 5M4 12h10a6 6 0 010 8"/>',
 today:'<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',lessons:'<circle cx="12" cy="12" r="3"/><path d="M3 14c2 4 9 5 14 1s5-9 3-10-8 0-12 4-6 8-5 10"/>',classroom:'<rect x="3" y="6" width="12" height="12" rx="3"/><path d="M15 11l6-4v10l-6-4z"/>',practice:'<path d="M5 12l5 5L20 6"/>',studio:'<path d="M12 3l2 6 6 3-6 2-2 7-2-7-6-2 6-3z"/>',lab:'<path d="M9 3h6M10 3v6L4 19a1 1 0 001 2h14a1 1 0 001-2L14 9V3M7 15h10"/>',progress:'<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>',search:'<circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/>'};
const icon=n=>raw(`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`);

// ---- app state
const S={lessons:[],res:[],data:{},settings:{},classes:[],attempts:[],resources:[],quizzes:[],asks:[],recordings:[],marks:[],ready:{}};
const LS=id=>S.lessons.find(l=>l.id===id);
async function lesson(id){return S.data[id]??=await fetch(`data/${id}.json`).then(r=>{if(!r.ok)throw Error('missing');return r.json()})}
const mark_=k=>S.marks.find(m=>m.id===k)||{},studentAttempts=()=>S.attempts.filter(a=>a.role==='student');
function best(id){return Math.max(-1,...studentAttempts().filter(a=>a.l===id&&a.total).map(a=>a.score/a.total))}
function tally(id){let r=0,n=0;for(const a of studentAttempts()){const v=a.by?.[id];if(v){r+=v[0];n+=v[1]}}return{r,n,p:n?r/n:null}}
const status=id=>{const b=best(id);return b>=.7?2:(mark_(id).done||b>=0||tally(id).n)?1:0};
const sorted=()=>[...S.classes].sort((a,b)=>a.at-b.at),nextClass=()=>sorted().find(c=>!c.ended&&c.at+c.mins*6e4+18e5>Date.now()),meetOf=c=>c?.meet||S.settings.meet||'',cls=c=>LS(c.l)?.c||'mth';
const paired=()=>!!mem.get('key');

// ---- router and events
const VIEWS={},ACT={},SUBMIT={},LEAVE=[],AFTER={};let view='',dirty=false;
const NAV=[['today','Today'],['lessons','Lessons'],['classroom','Class'],['practice','Practice'],['studio','Studio'],['lab','Labs'],['progress','Progress']];
const UNDER={lesson:'lessons',library:'lessons',vault:'lessons',table:'lab',replays:'classroom',replay:'classroom',quiz:'practice',cards:'practice'};
function route(){let h=(location.hash||'#home').slice(1);if(h.startsWith('join='))return Class.joinLink(h.slice(5));const til=h.indexOf('~');if(til>0){const k=h.slice(til+1).toUpperCase();if(k!==mem.get('key'))return Class.joinLink(k);h=h.slice(0,til)}while(LEAVE.length)LEAVE.pop()();for(const d of ['#dlg','#pal'])$(d).open&&$(d).close();view=h;const top=h.split('-')[0],key=VIEWS[top]?top:'today';
  $('#dock').innerHTML=NAV.map(([k,t])=>H`<a href="#${k}" ${raw(k===key||UNDER[key]===k?'aria-current="page"':'')}>${icon(k)}${t}</a>`).join('');$('#dock [aria-current]')?.scrollIntoView({block:'nearest',inline:'center'});
  document.title=(key==='home'?'':(LS(h.slice(7))?.title||NAV.find(n=>n[0]===key)?.[1]||key[0].toUpperCase()+key.slice(1))+' · ')+'Olivia Tutorials';
  const go=()=>{while(LEAVE.length)LEAVE.pop()();World_?.go(key==='lessons'?'galaxy':key);World_?.pause(['lab','lessons','classroom'].includes(key));draw(true);if(view.startsWith('classroom')&&paired())history.replaceState(null,'','#'+view+'~'+mem.get('key'));scrollTo(0,0)}; // a class address copied from the browser bar carries the key, so it works as an invitation
  if(document.startViewTransition&&!document.hidden&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&key!=='quiz'){const t=document.startViewTransition(go);t.ready.catch(()=>{});t.finished.catch(()=>{})}else go()}
let World_=null;const useWorld=()=>{World_=window.World;const k=view.split('-')[0]||'home';World_.go(k==='lessons'?'galaxy':k);World_.pause(['lab','lessons','classroom'].includes(k));if(k==='lessons')draw()};window.World?useWorld():addEventListener('world',useWorld);
function draw(fresh){dirty=false;const top=view.split('-')[0],k=VIEWS[top]?top:'today',r=VIEWS[k](view.slice(top.length+1));if(!(r instanceof Raw))return;const m=$('#main');m.innerHTML=`<div class="${fresh?'view':''}">${r.s}</div>`;math(m);AFTER[k]?.(view.slice(top.length+1))}
let drawT;function refresh(){if(['classroom','quiz','lab','home','studio','lessons','cards'].includes(view.split('-')[0]))return;const a=document.activeElement;if((a&&$('#main').contains(a)&&a.matches('input,textarea,select'))||$('#dlg').open){dirty=true;return}clearTimeout(drawT);drawT=setTimeout(()=>{const y=scrollY;draw();scrollTo(0,y)},60)}
document.addEventListener('focusout',()=>setTimeout(()=>dirty&&refresh(),200));
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&ACT[b.dataset.act]){if(b.tagName==='A')e.preventDefault();ACT[b.dataset.act](b,e)}});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;SUBMIT[f.dataset.form]?.(f,new FormData(f))});
document.addEventListener('change',e=>{const c=e.target.dataset.change;if(c)ACT[c]?.(e.target,e)});
// glass cards lean towards the pointer
addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const c=e.target.closest?.('[data-tilt]');if(c!==tilted){if(tilted)tilted.style.transform='';tilted=c}if(c){const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;c.style.transform=`perspective(1000px) rotateX(${(-y*7).toFixed(2)}deg) rotateY(${(x*8).toFixed(2)}deg) translateZ(6px)`}},{passive:true});let tilted=null;
function dialog(html){const d=$('#dlg');d.innerHTML=val(html);math(d);if(!d.open)d.showModal()}
ACT.close=()=>$('#dlg').close();$('#dlg').addEventListener('close',()=>dirty&&refresh());
const closeBtn=raw('<button type="button" class="btn q" data-act="close">Cancel</button>');
document.addEventListener('pointerdown',()=>{for(const v of $$('#room video'))if(v.paused&&v.srcObject)v.play().catch(()=>{})});
function sure(text,label,fn){dialog(H`<div><h2>${text}</h2><div class="row"><button class="btn bad" data-act="yes">${label}</button>${closeBtn}</div></div>`);ACT.yes=()=>{$('#dlg').close();fn()}}
const saveFile=(name,data)=>cap.downloads.save({filename:name,data});
const lessonOptions=(sel,all)=>H`${all?raw(`<option value="">${all}</option>`):''}${Object.keys(COURSE).map(c=>H`<optgroup label="${COURSE[c].code}">${S.lessons.filter(l=>l.c===c).map(l=>H`<option value="${l.id}" ${raw(l.id===sel?'selected':'')}>${l.n}. ${l.title}</option>`)}</optgroup>`)}`;
