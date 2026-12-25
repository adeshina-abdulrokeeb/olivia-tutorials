// Storage and live connection.
// Everything is saved on this device first. With a class key, the two devices find each other through a public
// signalling server (messages encrypted with the class key), then talk directly over WebRTC: sync, ink, voice, video, screen, files.
const cap={};let ROLE=mem.get('role','student');const OWNER=false;
const DB=new Promise(r=>{try{const q=indexedDB.open('olivia',1);q.onupgradeneeded=()=>{q.result.createObjectStore('docs');q.result.createObjectStore('blobs')};q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch{r(null)}});
const idb=async(s,m,f)=>{const d=await DB;if(!d)return;return new Promise((r,j)=>{const t=d.transaction(s,m),q=f(t.objectStore(s));t.oncomplete=()=>r(q?.result);t.onerror=t.onabort=()=>j(t.error)})};
const col=p=>p.slice(0,p.lastIndexOf('/'));let clk=0;const stamp=()=>clk=Math.max(Date.now(),clk+1);
const tabs='BroadcastChannel'in window?new BroadcastChannel('olivia'):null;
const store={docs:new Map,subs:new Set,up:false,mode:'device',dirty:new Set(mem.get('dirty',[])),
  async load(){const d=await DB;if(d)await new Promise(r=>{const c=d.transaction('docs').objectStore('docs').openCursor();c.onsuccess=()=>{const k=c.result;if(!k)return r();store.docs.set(k.key,k.value);clk=Math.max(clk,Math.min(k.value.t,Date.now()+6e4));k.continue()};c.onerror=()=>r()});store.up=true;for(const s of store.subs)store.run(s)},
  poke(c){for(const s of store.subs)if(s.c===c&&!s.q){s.q=1;queueMicrotask(()=>{s.q=0;store.subs.has(s)&&store.run(s)})}},
  run(s){const o=[];for(const[p,v]of store.docs)if(!v.x&&col(p)===s.c&&(!s.f||v.d[s.f]===s.v))o.push({...v.d,id:p.slice(p.lastIndexOf('/')+1)});s.cb(o,{fromCache:!store.up})},
  sub(c,cb,f,v){const s={c,cb,f,v};store.subs.add(s);if(store.up)queueMicrotask(()=>store.subs.has(s)&&store.run(s));return()=>store.subs.delete(s)},
  write(p,v,from){store.docs.set(p,v);store.poke(col(p));if(from!=='tab')tabs?.postMessage({p,v});if(from!=='cloud'){store.dirty.add(p);clearTimeout(store.mt);store.mt=setTimeout(()=>mem.set('dirty',[...store.dirty]),500);Cloud.soon()}return idb('docs','readwrite',s=>s.put(v,p)).catch(e=>{toast('This device is out of storage. Delete old recordings, then try again.');throw e})},
  set(p,d){d=JSON.parse(JSON.stringify(d));delete d.id;const v={d,t:stamp()};Net.send({k:'doc',p,v});return store.write(p,v)},
  del(p){const v={x:1,d:{},t:stamp()};Net.send({k:'doc',p,v});return store.write(p,v)},
  merge(p,v,from){if(typeof p!=='string'||!/^[a-z]+\/[\w-]{1,80}$/.test(p)||!v||typeof v.t!=='number'||typeof v.d!=='object'||!v.d||v.t>Date.now()+864e5)return false;const o=store.docs.get(p);if(o&&(o.t>v.t||(o.t===v.t&&JSON.stringify(o)>=JSON.stringify(v))))return false;clk=Math.max(clk,v.t);store.write(p,{d:v.d,t:v.t,...(v.x?{x:1}:{})},from);return true}};
if(tabs)tabs.onmessage=e=>{const o=store.docs.get(e.data.p);if(!o||o.t<e.data.v.t){store.docs.set(e.data.p,e.data.v);store.poke(col(e.data.p))}};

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
const DEV=mem.get('tok')||(mem.set('tok',uid()+uid()),mem.get('tok','dev'));
const Net={key:null,room:'',st:'solo',links:[],seen:new Set,pc:null,dc:null,fc:null,tx:[],h:{},pres:{},peer:null,sig:[],remote:{},rstate:{},media:{},tries:0,at:0,
  newKey(){const a='ABCDEFGHJKMNPQRSTUVWXYZ23456789',r=crypto.getRandomValues(new Uint8Array(24));return[...r].map((x,i)=>(i&&i%6===0?'-':'')+a[x%31]).join('')},
  async derive(k){const n=k.toUpperCase().replace(/[^A-Z2-9]/g,''),m=await crypto.subtle.importKey('raw',te.encode(n),'HKDF',false,['deriveBits','deriveKey']),h=i=>({name:'HKDF',hash:'SHA-256',salt:te.encode('olivia-tutorials-v1'),info:te.encode(i)});Net.room='ot'+Array.from(new Uint8Array(await crypto.subtle.deriveBits(h('room'),m,128)),x=>x.toString(16).padStart(2,'0')).join('');Net.key=await crypto.subtle.deriveKey(h('data'),m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])},
  async seal(o){const iv=crypto.getRandomValues(new Uint8Array(12));return b64(iv)+'.'+b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},Net.key,te.encode(JSON.stringify(o))))},
  async open(s){const[a,b]=String(s).split('.');return JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb(a)},Net.key,unb(b))))},
  async join(k){Net.leave();if(!k||!window.crypto?.subtle){Net.state('solo');return}await Net.derive(k);Net.dial();Cloud.start()},
  leave(){clearInterval(Net.beat);for(const l of Net.links)l.close();Net.links=[];Net.free?.();Net.free=null;Net.taken=false;Net.drop();Net.key=null;Cloud.stop();Net.state('solo')},
  state(s){if(Net.st===s)return;Net.st=s;Net.fire('state',s)},on(t,f){(Net.h[t]??=new Set).add(f);return()=>Net.h[t].delete(f)},fire(t,...a){for(const f of Net.h[t]||[])try{f(...a)}catch(e){console.error(e)}},
  // signalling: several public servers at once, so one being slow or down does not stop a class. All they carry is ciphertext.
  servers:()=>mem.get('sigs')||[['peer','wss://0.peerjs.com/peerjs'],['mqtt','wss://broker.emqx.io:8084/mqtt'],['mqtt','wss://broker.hivemq.com:8884/mqtt'],['mqtt','wss://test.mosquitto.org:8081/mqtt']],
  get up(){return Net.links.some(l=>l.ok)},
  dial(){Net.state('waiting');const key=Net.key,name='olivia-'+Net.room+ROLE,go=()=>{if(Net.key!==key)return;Net.taken=false;Net.fire('state',Net.st);Net.links=Net.servers().map(([t,u])=>Net.link(t,u,key));clearInterval(Net.beat);Net.beat=setInterval(()=>{for(const l of Net.links)l.ping?.();if(Net.st==='waiting'&&Date.now()-Net.at>12000)Net.hi()},5000)};
    if(!navigator.locks)return go();navigator.locks.request(name,{ifAvailable:true},l=>{if(l){go();return new Promise(r=>Net.free=r)}Net.taken=true;Net.fire('state',Net.st);navigator.locks.request(name,()=>{if(Net.key!==key||!name.endsWith(ROLE))return;go();return new Promise(r=>Net.free=r)}).catch(()=>{})}).catch(go)},
  link(type,url,key){const L={ok:false,tries:0},mine=Net.room+(ROLE==='tutor'?'t':'s'),theirs=Net.room+(ROLE==='tutor'?'s':'t'),up=()=>{L.ok=true;L.tries=0;Net.fire('state',Net.st);if(Net.st!=='live')Net.hi()},heard=async e=>{let p;try{p=await Net.open(e)}catch{return}if(!p.m||Net.seen.has(p.m)||p.f===DEV||(p.to&&p.to!==DEV))return;Net.seen.add(p.m);if(Net.seen.size>500)Net.seen=new Set([...Net.seen].slice(-200));Net.sq=(Net.sq||Promise.resolve()).then(()=>Net.heard(p)).catch(x=>console.warn(x))};
    const open=()=>{if(L.off||Net.key!==key)return;let w,buf=new Uint8Array;try{w=type==='peer'?new WebSocket(`${url}?key=peerjs&id=${mine}&token=${DEV}&version=1.5.4`):new WebSocket(url,'mqtt')}catch{return}L.w=w;w.binaryType='arraybuffer';const late=setTimeout(()=>!L.ok&&w.close(),20000);
      if(type==='peer'){w.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==='OPEN')up();else if(m.payload?.e)heard(m.payload.e)};L.send=e=>w.send(JSON.stringify({type:'OFFER',dst:theirs,payload:{e}}));L.ping=()=>L.ok&&w.send('{"type":"HEARTBEAT"}')}
      else{const pk=(h,...x)=>{const n=x.reduce((a,y)=>a+y.length,0),o=[h];let l=n;do{let d=l%128;l=l>>7;o.push(l?d|128:d)}while(l);const r=new Uint8Array(o.length+n);r.set(o);let i=o.length;for(const y of x){r.set(y,i);i+=y.length}w.send(r)},st=t=>{const b=te.encode(t);return Uint8Array.of(b.length>>8,b.length&255,...b)},T='olivia/';
        w.onopen=()=>pk(0x10,st('MQTT'),Uint8Array.of(4,2,0,60),st('ot'+uid()+uid().slice(-6)));L.send=e=>pk(0x30,st(T+theirs),te.encode(e));L.ping=()=>L.ok&&pk(0xC0);
        w.onmessage=e=>{if(typeof e.data==='string')return;const d=new Uint8Array(e.data),j=new Uint8Array(buf.length+d.length);j.set(buf);j.set(d,buf.length);buf=j;for(;;){if(buf.length<2)return;let n=0,k=1,m=1,c;do{if(k>=buf.length)return;c=buf[k++];n+=(c&127)*m;m*=128}while(c&128&&k<5);if(n>3e5)return w.close();if(buf.length<k+n)return;const h=buf[0]>>4,b=buf.slice(k,k+n);buf=buf.slice(k+n);if(h===2){if(b[1])return w.close();pk(0x82,Uint8Array.of(0,1),st(T+mine),Uint8Array.of(0))}else if(h===9)up();else if(h===3){const t=b[0]<<8|b[1];heard(td.decode(b.slice(2+t)))}}}}
      w.onclose=()=>{clearTimeout(late);const was=L.ok;L.ok=false;if(L.w!==w||L.off)return;if(was)Net.fire('state',Net.st);L.t=setTimeout(open,Math.min(60000,2000*2**L.tries++))};w.onerror=()=>{}};
    L.close=()=>{L.off=true;L.ok=false;clearTimeout(L.t);try{L.w?.close()}catch{}};open();return L},
  hi(to){if(ROLE==='student'&&!to&&Net.pc&&Net.pc.connectionState!=='connected'&&Date.now()-Net.at<8000)return;return Net.signal({k:'hi',...(to?{to}:{})})},
  async signal(p){if(!Net.key)return;const e=await Net.seal({...p,m:uid(),f:DEV});for(const l of Net.links)if(l.ok)try{l.send(e)}catch{}},
  async heard(p){if(p.k==='hi'){if(ROLE!=='tutor')return Net.st==='live'&&Net.with!==p.f?0:Net.hi(p.f);if(Net.pc&&Net.pc.connectionState!=='connected'&&Date.now()-Net.at<8000)return;Net.at=Date.now();return Net.call(p.f)}
    if(p.k==='offer'&&ROLE==='student'){if(Net.st==='live'&&Net.with!==p.f&&Net.pc?.connectionState==='connected')return;Net.at=Date.now();Net.drop();Net.make(p.s);Net.with=p.f;await Net.pc.setRemoteDescription(p.d);Net.tx=Net.pc.getTransceivers();Net.tx.forEach(t=>t.direction='sendrecv');Net.push();await Net.pc.setLocalDescription();await Net.signal({k:'answer',s:p.s,d:Net.pc.localDescription});return Net.ice()}
    if(p.s!==Net.sid||!Net.pc)return;
    if(p.k==='answer'&&Net.pc.signalingState==='have-local-offer'){await Net.pc.setRemoteDescription(p.d);return Net.ice()}
    if(p.k==='ice'){Net.sig.push(p.c);if(Net.pc.remoteDescription)Net.ice()}},
  ice(){for(const c of Net.sig.splice(0))Net.pc.addIceCandidate(c).catch(()=>{})},
  make(sid){const turn=S.settings.turn,ice=[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302','stun:stun.cloudflare.com:3478']}];if(turn?.url)ice.push({urls:turn.url,username:turn.user||'',credential:turn.pass||''});const pc=Net.pc=new RTCPeerConnection({iceServers:ice,bundlePolicy:'max-bundle'});Net.sid=sid;Net.sig=[];
    pc.onicecandidate=e=>e.candidate&&Net.signal({k:'ice',s:sid,c:e.candidate});
    pc.ontrack=e=>{const i=pc.getTransceivers().indexOf(e.transceiver);Net.remote[['mic','cam','scr'][i]]=e.track;Net.fire('media')};
    pc.onconnectionstatechange=()=>{if(Net.pc!==pc)return;const s=pc.connectionState;clearTimeout(Net.dt);if(s==='failed'||s==='disconnected')Net.dt=setTimeout(()=>{if(Net.pc===pc&&pc.connectionState!=='connected'){Net.drop();Net.hi()}},s==='failed'?300:5000)};
    const dc=Net.dc=pc.createDataChannel('d',{negotiated:true,id:1}),fc=Net.fc=pc.createDataChannel('f',{negotiated:true,id:2});fc.binaryType='arraybuffer';const part={};
    dc.onopen=()=>{Net.state('live');const m={};for(const[p,v]of store.docs)m[p]=v.t;Net.send({k:'dig',m});Net.send({k:'pres',p:Net.pres});Net.sendState();for(const id in Blobs.wait)Net.send({k:'want',id})};
    dc.onclose=()=>Net.pc===pc&&Net.drop();
    dc.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.n){const a=part[m.i]??=[];a[m.j]=m.s;if(a.filter(x=>x!=null).length<m.n)return;delete part[m.i];try{m=JSON.parse(a.join(''))}catch{return}}Net.got(m)};
    let f=null;fc.onmessage=e=>{if(typeof e.data==='string'){const m=JSON.parse(e.data);if(m.id&&m.size<5e8)f={...m,a:[],n:0};return}if(!f)return;f.a.push(e.data);f.n+=e.data.byteLength;if(f.n>=f.size){Blobs.got(f.id,new Blob(f.a,{type:/^(image|video|audio|application\/pdf|text)/.test(f.type)?f.type:''}));f=null}else Net.fire('file',f.id,f.n/f.size)}},
  async call(to){Net.drop();Net.make(uid());Net.with=to;const pc=Net.pc;Net.tx=[pc.addTransceiver('audio'),pc.addTransceiver('video'),pc.addTransceiver('video')];Net.push();await pc.setLocalDescription();return Net.signal({k:'offer',to,s:Net.sid,d:pc.localDescription})},
  drop(){const pc=Net.pc;Net.pc=Net.dc=Net.fc=null;Net.tx=[];Net.remote={};Net.rstate={};if(pc){pc.onconnectionstatechange=null;pc.close()}Net.peer=null;Net.fire('peers');Net.fire('media');if(Net.key)Net.state('waiting')},
  // messages
  send(m){const d=Net.dc;if(d?.readyState!=='open')return false;const s=JSON.stringify(m);if(s.length<14000)d.send(s);else{const i=uid(),n=Math.ceil(s.length/14000);for(let j=0;j<n;j++)d.send(JSON.stringify({i,j,n,s:s.slice(j*14000,j*14000+14000)}))}return true},
  got(m){if(m.k==='doc')store.merge(m.p,m.v,'peer');else if(m.k==='dig'){let n=0;for(const[p,v]of store.docs)if(!(m.m?.[p]>=v.t)){setTimeout(()=>Net.send({k:'doc',p,v}),n++*3)}}
    else if(m.k==='pres'){Net.peer=m.p;Net.fire('peers')}else if(m.k==='room')Net.fire('r:'+m.t,{data:m.d,sameTab:false});else if(m.k==='st'){Net.rstate=m;Net.fire('media')}else if(m.k==='want')Net.ship(String(m.id))},
  async ship(id){Net.fq=(Net.fq||Promise.resolve()).then(async()=>{const b=await Blobs.get(id),f=Net.fc;if(!b||f?.readyState!=='open')return;f.send(JSON.stringify({id,type:b.type,size:b.size}));for(let i=0;i<b.size;i+=32768){while(f.bufferedAmount>1e6&&f.readyState==='open')await new Promise(r=>setTimeout(r,40));if(f.readyState!=='open')return;f.send(await b.slice(i,i+32768).arrayBuffer())}}).catch(()=>{})},
  // camera, microphone, screen
  push(){['mic','cam','scr'].forEach((k,i)=>Net.tx[i]?.sender.replaceTrack(Net.media[k]||null).catch(()=>{}))},
  sendState(){Net.send({k:'st',mic:!!Net.media.mic?.enabled,cam:!!Net.media.cam,scr:!!Net.media.scr})},
  async turn(k,on){const M=Net.media;if(!on){M[k]?.stop();delete M[k]}else if(!M[k]){const s=k==='scr'?await navigator.mediaDevices.getDisplayMedia({video:{frameRate:12}}):await navigator.mediaDevices.getUserMedia(k==='mic'?{audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}:{video:{width:640,height:480,frameRate:20,facingMode:'user'}});M[k]=s.getTracks()[0];if(k==='scr')M[k].contentHint='detail';M[k].onended=()=>Net.turn(k,false)}Net.push();Net.sendState();Net.fire('media')}};
cap.room={on(t,f){return Net.on('r:'+t,f)},emit(t,d){Net.send({k:'room',t,d});Net.fire('r:'+t,{data:d,sameTab:true});return Promise.resolve()},presence(p){Object.assign(Net.pres,p);Net.send({k:'pres',p:Net.pres});return Promise.resolve()},onPeers(f){const g=()=>f({peers:Net.peer?[{presence:{r:other(),...Net.peer}}]:[]});g();return Net.on('peers',g)}};
const other=()=>ROLE==='tutor'?'student':'tutor';

// ---- optional encrypted cloud copy (only when the site is hosted with /api/sync set up)
const Cloud={on:null,since:0,
  async start(){if(Cloud.on===null)Cloud.on=await fetch('api/sync').then(r=>r.ok&&/json/.test(r.headers.get('content-type')||'')?r.json():{}).then(j=>!!j.ready).catch(()=>false);if(!Cloud.on||!Net.key)return;Cloud.since=mem.get('since:'+Net.room,0);clearInterval(Cloud.iv);Cloud.iv=setInterval(()=>!document.hidden&&Cloud.go(),Net.st==='live'?60000:20000);Cloud.go()},
  stop(){clearInterval(Cloud.iv)},soon(){if(Cloud.on&&Net.key){clearTimeout(Cloud.t);Cloud.t=setTimeout(()=>Cloud.go(),2500)}},
  async name(p){return b64(await crypto.subtle.digest('SHA-256',te.encode(Net.room+p))).slice(0,24)},
  async call(b){const r=await fetch('api/sync',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({room:Net.room,...b})});if(!r.ok)throw Error('sync '+r.status);return r.json()},
  async go(){if(Cloud.busy||!Net.key)return;Cloud.busy=1;try{const r=await Cloud.call({since:Cloud.since});for(const c of r.docs||[]){try{const o=await Net.open(c);if(!store.merge(o.p,o.v,'cloud')&&store.docs.get(o.p)?.t>o.v.t)store.dirty.add(o.p)}catch{}}
    const D=[...store.dirty].slice(0,20);if(D.length){const push=[],sent=[];for(const p of D){const v=store.docs.get(p);if(!v){store.dirty.delete(p);continue}const c=await Net.seal({p,v});if(c.length<4e5)push.push([await Cloud.name(p),c]);sent.push([p,v.t])}await Cloud.call({push});for(const[p,t]of sent)if(store.docs.get(p)?.t===t)store.dirty.delete(p);mem.set('dirty',[...store.dirty]);if(store.dirty.size)Cloud.soon()}
    if(r.seq!=null){Cloud.since=r.seq;mem.set('since:'+Net.room,r.seq)}}catch(e){console.warn('Cloud copy will retry',e.message)}Cloud.busy=0}};
