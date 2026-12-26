// Storage and live connection.
// Everything is saved on this device first. With a class key, the two devices find each other through a public
// signalling server (messages encrypted with the class key), then talk directly over WebRTC: sync, ink, voice, video, screen, files.
// Until that direct link is up, who-is-here, chat, board, notes and class state go through the same servers, encrypted.
const cap={};let ROLE=mem.get('role','student');const OWNER=false;
const DB=new Promise(r=>{try{const q=indexedDB.open('olivia',1);q.onupgradeneeded=()=>{q.result.createObjectStore('docs');q.result.createObjectStore('blobs')};q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch{r(null)}});
const idb=async(s,m,f)=>{const d=await DB;if(!d)return;return new Promise((r,j)=>{const t=d.transaction(s,m),q=f(t.objectStore(s));t.oncomplete=()=>r(q?.result);t.onerror=t.onabort=()=>j(t.error)})};
const col=p=>p.slice(0,p.lastIndexOf('/')),lasting=p=>/^(settings|secrets)\//.test(p);let clk=mem.get('fresh',0);const stamp=()=>clk=Math.max(Date.now(),clk+1);
const tabs='BroadcastChannel'in window?new BroadcastChannel('olivia'):null;
const store={fresh:mem.get('fresh',0),docs:new Map,subs:new Set,up:false,mode:'device',dirty:new Set(mem.get('dirty',[])),
  async load(){const d=await DB;if(d)await new Promise(r=>{const c=d.transaction('docs').objectStore('docs').openCursor();c.onsuccess=()=>{const k=c.result;if(!k)return r();store.docs.set(k.key,k.value);clk=Math.max(clk,Math.min(k.value.t,Date.now()+6e4));k.continue()};c.onerror=()=>r()});store.up=true;for(const s of store.subs)store.run(s)},
  poke(c){for(const s of store.subs)if(s.c===c&&!s.q){s.q=1;queueMicrotask(()=>{s.q=0;store.subs.has(s)&&store.run(s)})}},
  run(s){const o=[];for(const[p,v]of store.docs)if(!v.x&&col(p)===s.c&&(!s.f||v.d[s.f]===s.v))o.push({...v.d,id:p.slice(p.lastIndexOf('/')+1)});s.cb(o,{fromCache:!store.up})},
  sub(c,cb,f,v){const s={c,cb,f,v};store.subs.add(s);if(store.up)queueMicrotask(()=>store.subs.has(s)&&store.run(s));return()=>store.subs.delete(s)},
  write(p,v,from){store.docs.set(p,v);store.poke(col(p));if(from!=='tab')tabs?.postMessage({p,v});if(from!=='cloud'){store.dirty.add(p);clearTimeout(store.mt);store.mt=setTimeout(()=>mem.set('dirty',[...store.dirty]),500);Cloud.soon()}return idb('docs','readwrite',s=>s.put(v,p)).catch(e=>{toast('This device is out of storage. Delete old recordings, then try again.');throw e})},
  set(p,d){d=JSON.parse(JSON.stringify(d));delete d.id;const v={d,t:stamp()};Net.send({k:'doc',p,v});return store.write(p,v)},
  del(p){const v={x:1,d:{},t:stamp()};Net.send({k:'doc',p,v});return store.write(p,v)},
  merge(p,v,from){if(typeof p!=='string'||!/^[a-z]+\/[\w-]{1,80}$/.test(p)||!v||typeof v.t!=='number'||typeof v.d!=='object'||!v.d||v.t>Date.now()+864e5)return false;const o=store.docs.get(p);
    if(p==='settings/fresh'){if(from==='file'||!(+v.d.at>store.fresh))return false}else if(!lasting(p)&&v.t<=store.fresh){if(from!=='file'||(o&&o.t>store.fresh))return false;v={...v,t:stamp()}} // records from before "Start fresh" stay out, unless a backup file is loaded on purpose
    if(o&&(o.t>v.t||(o.t===v.t&&JSON.stringify(o)>=JSON.stringify(v))))return false;clk=Math.max(clk,v.t);store.write(p,{d:v.d,t:v.t,...(v.x?{x:1}:{})},from);if(p==='settings/fresh')store.wipe(+v.d.at,6e4);return true},
  // "Start fresh": drop every record up to that moment. The class link, settings and AI key stay. The other device does the same when it hears of it.
  async wipe(at,wait=0,keep=[]){if(typeof R!=='undefined'&&R){location.hash='#classroom';await new Promise(r=>setTimeout(r,900))}store.fresh=Math.max(at,store.fresh);clk=Math.max(clk,at);mem.set('fresh',store.fresh);mem.del('quiz');mem.del('last');const old=[...store.docs].filter(([p,v])=>!lasting(p)&&v.t<=at).map(([p])=>p);for(const p of old){store.docs.delete(p);store.dirty.delete(p)}mem.set('dirty',[...store.dirty]);tabs?.postMessage({wiped:at});
    if(old.length)await idb('docs','readwrite',s=>{for(const p of old)s.delete(p)});for(const[p,d]of keep)await store.set(p,d);for(const s of store.subs)store.run(s);mem.set('sweep',1);await new Promise(r=>setTimeout(r,wait));await store.sweep()},
  // delete pictures and recordings that no record mentions any more
  async sweep(){const all=JSON.stringify([...store.docs.values()].filter(v=>!v.x)),ids=await idb('blobs','readonly',s=>s.getAllKeys())||[];for(const id of ids)if(!all.includes(id)){await Blobs.del(id);if(Blobs.url[id]){URL.revokeObjectURL(Blobs.url[id]);delete Blobs.url[id]}}mem.del('sweep')}};
if(tabs)tabs.onmessage=e=>{if(e.data.ask){if(Net.links.length&&(typeof R!=='undefined'&&R))tabs.postMessage({busy:1});return}if(e.data.busy)return tabHit?.();if(e.data.wiped){store.fresh=Math.max(store.fresh,e.data.wiped);for(const[p,v]of store.docs)if(!lasting(p)&&v.t<=store.fresh)store.docs.delete(p);for(const s of store.subs)store.run(s);return}const o=store.docs.get(e.data.p);if(!o||o.t<e.data.v.t){store.docs.set(e.data.p,e.data.v);store.poke(col(e.data.p))}};

// ---- pictures and recordings
const Blobs={url:{},wait:{},
  async put(b,id=uid()+uid()){await idb('blobs','readwrite',s=>s.put(b,id));return id},get:id=>idb('blobs','readonly',s=>s.get(id)),del:id=>idb('blobs','readwrite',s=>s.delete(id)),
  async src(id,ask=true){if(Blobs.url[id])return Blobs.url[id];const b=await Blobs.get(id);if(b)return Blobs.url[id]=URL.createObjectURL(b);if(!ask)return null;Net.send({k:'want',id});return new Promise(r=>(Blobs.wait[id]??=[]).push(r))},
  async got(id,b){await Blobs.put(b,id);const u=Blobs.url[id]=URL.createObjectURL(b);(Blobs.wait[id]||[]).forEach(f=>f(u));delete Blobs.wait[id];dispatchEvent(new CustomEvent('blob',{detail:id}))}};
async function shrink(f,max=1500){const i=await createImageBitmap(f),k=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;const o=c.getContext('2d');o.fillStyle='#fff';o.fillRect(0,0,c.width,c.height);o.drawImage(i,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.82))}
cap.assets={upload:async f=>({id:await Blobs.put(f.type?.startsWith('image/')?await shrink(f):f)}),delete:id=>Blobs.del(id)};
cap.downloads={save({filename,data}){const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:'text/plain'}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);return Promise.resolve()}};

// ---- class key
const b64=b=>btoa(Array.from(new Uint8Array(b),c=>String.fromCharCode(c)).join('')),unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),te=new TextEncoder,td=new TextDecoder;
const PS=uid(); // this visit to the page
const DEV=mem.get('tok')||(mem.set('tok',uid()+uid()),mem.get('tok','dev'));
const Net={key:null,room:'',st:'solo',links:[],seen:new Set,pc:null,dc:null,fc:null,tx:[],h:{},pres:{},peer:null,sig:[],remote:{},rstate:{},media:{},at:0,said:0,fails:0,next:0,there:null,twin:null,was:'',q:[],part:{},vroom:'',n:PS,cur:null,old:new Set,moved:false,force:0,
  newKey(){const a='ABCDEFGHJKMNPQRSTUVWXYZ23456789',r=crypto.getRandomValues(new Uint8Array(24));return[...r].map((x,i)=>(i&&i%6===0?'-':'')+a[x%31]).join('')},
  async derive(k){const n=k.toUpperCase().replace(/[^A-Z2-9]/g,''),m=await crypto.subtle.importKey('raw',te.encode(n),'HKDF',false,['deriveBits','deriveKey']),h=i=>({name:'HKDF',hash:'SHA-256',salt:te.encode('olivia-tutorials-v1'),info:te.encode(i)});Net.room='ot'+Array.from(new Uint8Array(await crypto.subtle.deriveBits(h('room'),m,128)),x=>x.toString(16).padStart(2,'0')).join('');Net.vroom='olivia-'+b64(await crypto.subtle.deriveBits(h('video'),m,120)).replace(/[^A-Za-z0-9]/g,'x');Net.relayIce=await openRelay().catch(()=>null);Net.key=await crypto.subtle.deriveKey(h('data'),m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])},
  async seal(o){const iv=crypto.getRandomValues(new Uint8Array(12));return b64(iv)+'.'+b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},Net.key,te.encode(JSON.stringify(o))))},
  async open(s){const[a,b]=String(s).split('.');return JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb(a)},Net.key,unb(b))))},
  async join(k){Net.leave();if(!k||!window.crypto?.subtle){Net.state('solo');return}await Net.derive(k);Net.dial();Cloud.start()},
  leave(){Net.bye();Net.cur=null;Net.moved=false;Net.tk=null;clearInterval(Net.beat);for(const l of Net.links)l.close();Net.links=[];Net.free?.();Net.free=null;Net.taken=false;Net.there=Net.twin=null;Net.q=[];Net.fails=Net.next=0;Net.drop();Net.there=null;Net.key=null;Cloud.stop();Net.state('solo');Net.look()},
  state(s){if(Net.st===s)return;Net.st=s;Net.fire('state',s)},on(t,f){(Net.h[t]??=new Set).add(f);return()=>Net.h[t].delete(f)},fire(t,...a){for(const f of Net.h[t]||[])try{f(...a)}catch(e){console.error(e)}},
  // signalling: several public servers at once, so one being slow or down does not stop a class. All they carry is ciphertext.
  servers:()=>mem.get('sigs')||[['peer','wss://0.peerjs.com/peerjs'],['mqtt','wss://broker.emqx.io:8084/mqtt'],['mqtt','wss://broker.hivemq.com:8884/mqtt'],['mqtt','wss://test.mosquitto.org:8081/mqtt']],
  get up(){return Net.links.some(l=>l.ok)},
  // one tab per browser holds the class. A new tab takes over unless the old one is in the middle of a class.
  dial(force){Net.state('waiting');const key=Net.key,name='olivia-'+Net.room,tk=Net.tk={},go=()=>{if(Net.tk!==tk)return;Net.taken=false;Net.fire('state',Net.st);Net.links=Net.servers().map(([t,u])=>Net.link(t,u,key));clearInterval(Net.beat);Net.beat=setInterval(()=>Net.tick(),5000);Net.seal({k:'bye',m:uid(),f:DEV,n:Net.n,r:ROLE}).then(e=>Net.byeE=e)};
    if(!navigator.locks)return go();
    const grab=o=>navigator.locks.request(name,o,l=>{if(!l){miss();return}if(Net.tk!==tk)return;go();return new Promise(r=>Net.free=r)}).catch(e=>{if(Net.tk!==tk)return;if(e?.name!=='AbortError')return Net.links.length||go();Net.lost();grab({})}),
      miss=async()=>{const busy=await askTabs();if(Net.tk!==tk)return;if(!busy)return grab({steal:true});Net.taken=true;Net.fire('state',Net.st);Net.look();grab({})};
    grab(force?{steal:true}:{ifAvailable:true})},
  lost(){clearInterval(Net.beat);for(const l of Net.links)l.close();Net.links=[];Net.there=null;Net.drop();Net.there=null;Net.taken=true;Net.fire('state',Net.st);Net.look()},
  tick(){const now=Date.now();for(const l of Net.links){l.ping?.();if(l.ok&&l.mq&&now-l.any>32000)l.again(true)}if(now-Net.said>(Net.st==='live'?20000:9000))Net.signal({k:'here'});if(Net.st!=='live'&&Net.here()&&now-(Net.dg||0)>60000){Net.dg=now;Net.sync()}Net.look()},
  wake(long){if(!Net.key||Net.taken)return;for(const l of Net.links)l.again(long);Net.signal({k:'here'})},
  bye(){if(!Net.byeE)return;for(const l of Net.links)if(l.ok)try{l.send(Net.byeE)}catch{}Net.byeE=null},
  // who is here. Works through the servers alone, so it does not wait for the video link.
  here(){if(Net.taken||!Net.key)return null;if(Net.st==='live')return{...Net.there,...Net.peer};const t=Net.there;return t&&Date.now()-t.at<32000?t:null},
  look(){const h=Net.here(),k=h?(h.c||'on'):'',tw=Net.twin&&Date.now()-Net.twin.at<32000?1:0;if(!tw)Net.twin=null;Net.fire('peers');if(k+tw!==Net.was){const a=Net.was.slice(0,-1);Net.was=k+tw;Net.fire('who',h,a)}},
  link(type,url,key){const L={ok:false,tries:0,mq:type==='mqtt',any:0,hrd:0},mine=Net.room+(ROLE==='tutor'?'t':'s'),theirs=Net.room+(ROLE==='tutor'?'s':'t'),up=()=>{L.ok=true;L.any=L.since=Date.now();Net.fire('state',Net.st);Net.signal({k:'here'},[L])},heard=async e=>{let p;try{p=await Net.open(e)}catch{return}if(!p.m||p.f===DEV)return;if(p.r!==ROLE)L.hrd=Date.now();if(Net.seen.has(p.m)||(p.to&&p.to!==DEV))return;Net.seen.add(p.m);if(Net.seen.size>1500)Net.seen=new Set([...Net.seen].slice(-600));const h=Net.there; // who-is-here never waits behind a slow video handshake, and a late message never undoes a newer one
      if(h&&p.r!==ROLE&&p.k!=='bye'&&h.n===p.n){h.at=Date.now();if(p.sn>(h.sn||0)){h.sn=p.sn;if(h.c!==(p.w||null)||h.bk!==p.bk){h.c=p.w||null;h.bk=p.bk;Net.look()}}}
      Net.sq=(Net.sq||Promise.resolve()).then(()=>Promise.race([Net.heard(p),new Promise(r=>setTimeout(r,8000))])).catch(x=>console.warn(x))};
    const open=()=>{if(L.off||Net.key!==key)return;let w,buf=new Uint8Array;try{w=type==='peer'?new WebSocket(`${url}?key=peerjs&id=${mine}&token=${DEV}&version=1.5.4`):new WebSocket(url,'mqtt')}catch{return}L.w=w;w.binaryType='arraybuffer';const late=setTimeout(()=>!L.ok&&w.close(),20000);
      if(type==='peer'){w.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==='OPEN')up();else if(m.payload?.e)heard(m.payload.e)};L.send=e=>w.send(JSON.stringify({type:'OFFER',dst:theirs,payload:{e}}));L.ping=()=>L.ok&&w.send('{"type":"HEARTBEAT"}')}
      else{const pk=(h,...x)=>{const n=x.reduce((a,y)=>a+y.length,0),o=[h];let l=n;do{let d=l%128;l=l>>7;o.push(l?d|128:d)}while(l);const r=new Uint8Array(o.length+n);r.set(o);let i=o.length;for(const y of x){r.set(y,i);i+=y.length}w.send(r)},st=t=>{const b=te.encode(t);return Uint8Array.of(b.length>>8,b.length&255,...b)},T='olivia/';
        w.onopen=()=>pk(0x10,st('MQTT'),Uint8Array.of(4,2,0,60),st('ot'+uid()+uid().slice(-6)));L.send=e=>pk(0x30,st(T+Net.room),te.encode(e));L.ping=()=>L.ok&&pk(0xC0);
        w.onmessage=e=>{if(typeof e.data==='string')return;const d=new Uint8Array(e.data),j=new Uint8Array(buf.length+d.length);j.set(buf);j.set(d,buf.length);buf=j;for(;;){if(buf.length<2)return;let n=0,k=1,m=1,c;do{if(k>=buf.length)return;c=buf[k++];n+=(c&127)*m;m*=128}while(c&128&&k<5);if(n>3e5)return w.close();if(buf.length<k+n)return;L.any=Date.now();const h=buf[0]>>4,b=buf.slice(k,k+n);buf=buf.slice(k+n);if(h===2){if(b[1])return w.close();pk(0x82,Uint8Array.of(0,1),st(T+Net.room),Uint8Array.of(0))}else if(h===9){if(b[2]&128)return w.close();up()}else if(h===3){const t=b[0]<<8|b[1];heard(td.decode(b.slice(2+t)))}}}}
      w.onclose=()=>{clearTimeout(late);const was=L.ok;L.ok=false;if(was&&Date.now()-L.since>20000)L.tries=0;if(L.w!==w||L.off)return;if(was)Net.fire('state',Net.st);L.t=setTimeout(open,Math.min(20000,1500*2**L.tries++))};w.onerror=()=>{}};
    L.again=long=>{if(L.off||(!long&&(L.ok||L.w?.readyState===0)))return;clearTimeout(L.t);L.tries=0;L.ok=false;const o=L.w;L.w=null;open();try{o?.close()}catch{}};
    L.close=()=>{L.off=true;L.ok=false;clearTimeout(L.t);try{L.w?.close()}catch{}};open();return L},
  // every message also says who is here and which class they are in
  async signal(p,on){if(!Net.key)return;const key=Net.key,c=Net.pres.c||null,cl=ROLE==='tutor'&&c&&p.k==='here'?S.classes.find(x=>x.id===c):0;if(!on)Net.said=Date.now();const e=await Net.seal({...p,r:ROLE,w:c,bk:Net.pres.bk?1:0,n:Net.n,...(Date.now()-Net.force<40000?{force:1}:{}),...(cl?{cd:{id:cl.id,l:cl.l,title:cl.title,at:cl.at,mins:cl.mins}}:{}),sn:Net.sn=(Net.sn||0)+1,m:uid()+uid().slice(-5),f:DEV});if(Net.key!==key)return;for(const l of on||Net.links)if(l.ok)try{l.send(e)}catch{}},
  async heard(p){const now=Date.now();
    if(p.r===ROLE){if(p.k==='bye'){if(Net.twin?.f===p.f)Net.twin=null}else Net.twin={f:p.f,at:now};return Net.look()}
    // Olivia may open the link on several devices, and one of them holds her place. Opening the link or pressing "Use this device" always takes it.
    // A page that merely reloads does not take it from a device that is in class.
    if(p.k==='moved'){if(ROLE==='student'&&p.n2===Net.n){Net.lost();Net.moved=true;Net.fire('state',Net.st)}return}
    if(ROLE==='tutor'){const c=Net.cur;if(p.k==='bye'){if(c?.n===p.n)Net.cur=null}else{
      if(c&&c.f!==p.f&&(Net.st==='live'||now-c.at<32000)){const wins=p.force||(!Net.old.has(p.n)&&!c.c),out=wins?c:{f:p.f,n:p.n};Net.old.add(out.n);if(out.n!==Net.told?.n||now-Net.told.at>4000){Net.told={n:out.n,at:now};Net.signal({k:'moved',to:out.f,n2:out.n})}
        if(!wins)return;Net.old.delete(p.n);if(Net.pc)Net.drop();Net.there=null;Net.next=Net.fails=0;toast('Olivia is now on another device')}
      Net.cur={f:p.f,n:p.n,at:now,c:p.w}}}
    if(p.k==='bye'){if(Net.there?.n===p.n||(Net.pc&&Net.withN===p.n)){if(Net.withN===p.n)Net.drop();Net.there=null;Net.next=0;Net.look()}return}
    if(Net.st==='live'&&p.f!==Net.with&&Net.pc?.connectionState==='connected')return;
    const fresh=!Net.here()||Net.there?.n!==p.n;const late=!fresh&&p.sn<Net.there.sn;Net.there={...(fresh?{}:Net.there),f:p.f,n:p.n,at:now,...(late?{}:{c:p.w||null,bk:p.bk,sn:p.sn||0})};
    if(p.cd?.id&&ROLE==='student'&&!store.docs.has('classes/'+p.cd.id))store.merge('classes/'+p.cd.id,{d:p.cd,t:1},'peer');
    Net.look();if(fresh){Net.signal({k:'here'});clearTimeout(Net.sy);Net.sy=setTimeout(()=>Net.st!=='live'&&Net.here()&&Net.sync(),2500)}
    if(p.k==='m'){for(const x of Array.isArray(p.a)?p.a:[])Net.recv(x);return}
    if(p.k==='here'){if(ROLE!=='tutor')return;if(Net.withN===p.n){if(Net.st==='live'||(Net.pc&&now-Net.at<25000+Net.fails*8000)||now<Net.next)return}else if(Net.pc&&p.f!==Net.with&&now-Net.at<20000)return;return Net.call(p)}
    if(p.k==='offer'&&ROLE==='student'){Net.at=now;Net.drop();Net.make(p.s);Net.with=p.f;Net.withN=p.n;await Net.pc.setRemoteDescription(p.d);Net.tx=Net.pc.getTransceivers();Net.tx.forEach(t=>t.direction='sendrecv');Net.push();await Net.pc.setLocalDescription();await Net.signal({k:'answer',s:p.s,d:Net.pc.localDescription});return Net.ice()}
    if(p.s!==Net.sid||!Net.pc)return;
    if(p.k==='answer'&&Net.pc.signalingState==='have-local-offer'){await Net.pc.setRemoteDescription(p.d);return Net.ice()}
    if(p.k==='ice'){Net.sig.push(p.c);if(Net.pc.remoteDescription)Net.ice()}},
  ice(){for(const c of Net.sig.splice(0))Net.pc.addIceCandidate(c).catch(()=>{})},
  make(sid){const turn=S.settings.turn,ice=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}];if(turn?.url)ice.push({urls:turn.url,username:turn.user||'',credential:turn.pass||''});else if(Net.relayIce)ice.push(Net.relayIce);const pc=Net.pc=new RTCPeerConnection({iceServers:ice,iceTransportPolicy:mem.get('icep','all'),bundlePolicy:'max-bundle'});Net.sid=sid;Net.sig=[];
    pc.onicecandidate=e=>e.candidate&&Net.signal({k:'ice',s:sid,c:e.candidate});
    pc.ontrack=e=>{const i=pc.getTransceivers().indexOf(e.transceiver);Net.remote[['mic','cam','scr'][i]]=e.track;Net.fire('media')};
    pc.onconnectionstatechange=()=>{if(Net.pc!==pc)return;const s=pc.connectionState;clearTimeout(Net.dt);if(s==='failed'||s==='disconnected')Net.dt=setTimeout(()=>{if(Net.pc===pc&&pc.connectionState!=='connected'){Net.fails++;Net.next=Date.now()+Math.min(60000,4000*2**Net.fails);Net.drop();Net.signal({k:'here'})}},s==='failed'?300:6000)};
    const dc=Net.dc=pc.createDataChannel('d',{negotiated:true,id:1}),fc=Net.fc=pc.createDataChannel('f',{negotiated:true,id:2});fc.binaryType='arraybuffer';
    dc.onopen=()=>{Net.fails=0;Net.path='';Net.state('live');Net.look();Net.sync();Net.route()};
    dc.onclose=()=>Net.pc===pc&&Net.drop();
    dc.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}Net.recv(m)};
    let f=null;fc.onmessage=e=>{if(typeof e.data==='string'){const m=JSON.parse(e.data);if(m.id&&m.size<5e8)f={...m,a:[],n:0};return}if(!f)return;f.a.push(e.data);f.n+=e.data.byteLength;if(f.n>=f.size){Blobs.got(f.id,new Blob(f.a,{type:/^(image|video|audio|application\/pdf|text)/.test(f.type)?f.type:''}));f=null}else Net.fire('file',f.id,f.n/f.size)}},
  async call(p){const to=p.f;Net.at=Date.now();Net.drop();Net.make(uid());Net.with=to;Net.withN=p.n;const pc=Net.pc;Net.tx=[pc.addTransceiver('audio'),pc.addTransceiver('video'),pc.addTransceiver('video')];Net.push();await pc.setLocalDescription();return Net.signal({k:'offer',to,s:Net.sid,d:pc.localDescription})},
  drop(){const pc=Net.pc;Net.pc=Net.dc=Net.fc=null;Net.tx=[];Net.remote={};Net.rstate={};if(Net.st==='live')Net.there={...Net.there,c:Net.peer?.c??Net.there?.c,at:Date.now()};if(pc){pc.onconnectionstatechange=null;pc.close()}Net.peer=null;Net.fire('peers');Net.fire('media');if(Net.key){Net.state('waiting');Net.look()}},
  async route(){for(const w of[500,4000]){await new Promise(r=>setTimeout(r,w));if(!Net.pc)return;const s=await Net.pc.getStats().catch(()=>null);if(!s)return;for(const x of s.values())if(x.type==='candidate-pair'&&x.nominated&&x.state==='succeeded')Net.path=[s.get(x.localCandidateId),s.get(x.remoteCandidateId)].some(c=>c?.candidateType==='relay')?'relay':'direct'}Net.fire('state',Net.st)},
  sync(){const m={};for(const[p,v]of store.docs)m[p]=v.t;Net.send({k:'dig',m});Net.send({k:'pres',p:Net.pres});Net.sendState();for(const id in Blobs.wait)Net.send({k:'want',id})},
  // messages
  // straight to the other device when the direct link is up, otherwise encrypted through the class servers in small batches
  send(m){const d=Net.dc,s=JSON.stringify(m);if(d?.readyState==='open'){for(const x of Net.bits(s))d.send(x);return true}if(!Net.here()||s.length>(m.k==='blob'?6e5:2e5))return false;
    const key=m.k==='doc'?m.p:['st','pres','dig'].includes(m.k)?m.k:'';if(key)Net.q=Net.q.filter(x=>x.key!==key);const b=Net.bits(s,9000);for(const x of b)Net.q.push({key,s:x,low:b.length>1||m.k==='doc'});Net.pump();return true},
  bits(s,z=14000){if(s.length<z)return[s];const i=uid(),n=Math.ceil(s.length/z);return Array.from({length:n},(_,j)=>JSON.stringify({i,j,n,s:s.slice(j*z,j*z+z)}))},
  pump(){if(Net.pt||!Net.q.length)return;Net.pt=setTimeout(async()=>{Net.pt=0;Net.pl=Date.now();if(Net.dc?.readyState==='open'){for(const x of Net.q.splice(0))Net.dc.send(x.s);return}if(!Net.here()){Net.q=[];return}
      const a=[],now=Date.now();let n=0;Net.q.sort((x,y)=>(x.low?1:0)-(y.low?1:0));while(Net.q.length&&(!a.length||n+Net.q[0].s.length<10500)){const x=Net.q.shift();n+=x.s.length;a.push(JSON.parse(x.s))}
      const on=Net.links.filter(l=>l.ok&&now-l.hrd<45000).sort((x,y)=>y.mq-x.mq).slice(0,2);await Net.signal({k:'m',a},on.length?on:null);Net.pump()},Math.max(30,250-(Date.now()-(Net.pl||0))))},
  recv(m){if(!m||typeof m!=='object')return;if(m.n&&m.i!=null&&!m.k){if(m.n>200)return;const a=Net.part[m.i]??=[];a[m.j]=m.s;if(a.filter(x=>x!=null).length<m.n)return;delete Net.part[m.i];try{m=JSON.parse(a.join(''))}catch{return}}Net.got(m)},
  got(m){if(m.k==='doc')store.merge(m.p,m.v,'peer');else if(m.k==='dig'){let n=0;for(const[p,v]of store.docs)if(!(m.m?.[p]>=v.t)){setTimeout(()=>Net.send({k:'doc',p,v}),n++*3)}}
    else if(m.k==='pres'){if(Net.st==='live')Net.peer=m.p;else if(Net.there)Object.assign(Net.there,m.p);Net.look()}else if(m.k==='blob'){if(/^\w{6,60}$/.test(m.id))Blobs.got(m.id,new Blob([unb(m.d)],{type:/^(image|video|audio|application\/pdf|text)/.test(m.type)?m.type:''}))}else if(m.k==='room')Net.fire('r:'+m.t,{data:m.d,sameTab:false});else if(m.k==='st'){Net.rstate=m;Net.fire('media')}else if(m.k==='want')Net.ship(String(m.id))},
  async ship(id){Net.fq=(Net.fq||Promise.resolve()).then(async()=>{const b=await Blobs.get(id),f=Net.fc;if(!b)return;if(f?.readyState!=='open'){if(b.size<4e5)Net.send({k:'blob',id,type:b.type,d:b64(await b.arrayBuffer())});return}f.send(JSON.stringify({id,type:b.type,size:b.size}));for(let i=0;i<b.size;i+=32768){while(f.bufferedAmount>1e6&&f.readyState==='open')await new Promise(r=>setTimeout(r,40));if(f.readyState!=='open')return;f.send(await b.slice(i,i+32768).arrayBuffer())}}).catch(()=>{})},
  // camera, microphone, screen
  push(){['mic','cam','scr'].forEach((k,i)=>Net.tx[i]?.sender.replaceTrack(Net.media[k]||null).catch(()=>{}))},
  sendState(){Net.send({k:'st',mic:!!Net.media.mic?.enabled,cam:!!Net.media.cam,scr:!!Net.media.scr})},
  async turn(k,on){const M=Net.media;if(!on){M[k]?.stop();delete M[k]}else if(!M[k]){const s=k==='scr'?await navigator.mediaDevices.getDisplayMedia({video:{frameRate:12}}):await navigator.mediaDevices.getUserMedia(k==='mic'?{audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}:{video:{width:640,height:480,frameRate:20,facingMode:'user'}});M[k]=s.getTracks()[0];if(k==='scr')M[k].contentHint='detail';M[k].onended=()=>Net.turn(k,false)}Net.push();Net.sendState();Net.fire('media')}};
cap.room={on(t,f){return Net.on('r:'+t,f)},emit(t,d){Net.send({k:'room',t,d});Net.fire('r:'+t,{data:d,sameTab:true});return Promise.resolve()},presence(p){const c=Net.pres.c,b=Net.pres.bk;Object.assign(Net.pres,p);Net.send({k:'pres',p:Net.pres});if(c!==Net.pres.c||b!==Net.pres.bk)Net.signal({k:'here'});return Promise.resolve()},onPeers(f){const g=()=>{const p=Net.here();f({peers:p?[{presence:{...p,r:other()}}]:[]})};g();return Net.on('peers',g)}};
const other=()=>ROLE==='tutor'?'student':'tutor';
// Open Relay's public relay (its shared secret is published for this use). It carries the encrypted call when two networks refuse to connect directly.
async function openRelay(){const u=String(Math.floor(Date.now()/1e3)+43200),k=await crypto.subtle.importKey('raw',te.encode('openrelayprojectsecret'),{name:'HMAC',hash:'SHA-1'},false,['sign']),h='staticauth.openrelay.metered.ca';return{urls:[`turn:${h}:80`,`turns:${h}:443?transport=tcp`],username:u,credential:b64(await crypto.subtle.sign('HMAC',k,te.encode(u)))}}
let hidAt=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)hidAt=Date.now();else Net.wake(Date.now()-hidAt>40000&&Net.st!=='live')});
addEventListener('online',()=>Net.wake(true));addEventListener('pagehide',()=>Net.bye());addEventListener('pageshow',e=>{if(e.persisted&&Net.key)Net.join(mem.get('key'))});
// other tabs of this browser: is one of them in the middle of a class?
let tabHit=null;const askTabs=()=>new Promise(r=>{if(!tabs)return r(false);tabHit=()=>r(true);tabs.postMessage({ask:1});setTimeout(()=>r(false),800)});

// ---- optional encrypted cloud copy (only when the site is hosted with /api/sync set up)
const Cloud={on:null,since:0,
  async start(){if(Cloud.on===null)Cloud.on=await fetch('api/sync').then(r=>r.ok&&/json/.test(r.headers.get('content-type')||'')?r.json():{}).then(j=>!!j.ready).catch(()=>false);if(!Cloud.on||!Net.key)return;Cloud.since=mem.get('since:'+Net.room,0);clearInterval(Cloud.iv);Cloud.iv=setInterval(()=>!document.hidden&&Cloud.go(),Net.st==='live'?60000:20000);Cloud.go()},
  stop(){clearInterval(Cloud.iv)},soon(){if(Cloud.on&&Net.key){clearTimeout(Cloud.t);Cloud.t=setTimeout(()=>Cloud.go(),2500)}},
  async name(p){return b64(await crypto.subtle.digest('SHA-256',te.encode(Net.room+p))).slice(0,24)},
  async call(b){const r=await fetch('api/sync',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({room:Net.room,...b})});if(!r.ok)throw Error('sync '+r.status);return r.json()},
  async go(){if(Cloud.busy||!Net.key)return;Cloud.busy=1;try{const r=await Cloud.call({since:Cloud.since});for(const c of r.docs||[]){try{const o=await Net.open(c);if(!store.merge(o.p,o.v,'cloud')&&store.docs.get(o.p)?.t>o.v.t)store.dirty.add(o.p)}catch{}}
    const D=[...store.dirty].slice(0,20);if(D.length){const push=[],sent=[];for(const p of D){const v=store.docs.get(p);if(!v){store.dirty.delete(p);continue}const c=await Net.seal({p,v});if(c.length<4e5)push.push([await Cloud.name(p),c]);sent.push([p,v.t])}await Cloud.call({push});for(const[p,t]of sent)if(store.docs.get(p)?.t===t)store.dirty.delete(p);mem.set('dirty',[...store.dirty]);if(store.dirty.size)Cloud.soon()}
    if(r.seq!=null){Cloud.since=r.seq;mem.set('since:'+Net.room,r.seq)}}catch(e){console.warn('Cloud copy will retry',e.message)}Cloud.busy=0}};
