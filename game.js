import * as THREE from 'three';
import Peer from 'https://esm.sh/peerjs@1.5.4';

const mount=document.querySelector('#game');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9bc6d0);scene.fog=new THREE.Fog(0x9bc6d0,95,330);
const camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,700);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd8efff,0x53634e,2.0));
const sun=new THREE.DirectionalLight(0xffe0b2,2.6);sun.position.set(-70,110,55);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-150;sun.shadow.camera.right=150;sun.shadow.camera.top=150;sun.shadow.camera.bottom=-150;scene.add(sun);
const mat=(color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness});
const groundMat=mat(0x6d9e91),roadMat=mat(0x343c43),sideMat=mat(0xb7b7a9),lineMat=mat(0xe6c978),glassMat=new THREE.MeshStandardMaterial({color:0x9bd0d8,metalness:.35,roughness:.25});
const worldSize=520,roadEvery=65,roadWidth=13;
const ground=new THREE.Mesh(new THREE.PlaneGeometry(worldSize,worldSize),groundMat);ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;scene.add(ground);
const colliders=[],interiors=[],cars=[],npcs=[],remotePlayers=new Map(),keys={};
function box(w,h,d,material,x,y,z,parent=scene){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function cylinder(r,h,material,x,y,z,parent=scene){const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,10),material);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o}
function seeded(a,b){return (Math.sin(a*127.1+b*311.7)*43758.5453)%1}
const buildingColors=[0xc6a98d,0xb9c7c5,0xd5c3a2,0x9daeb3,0xd39d80,0xc5c2b8,0x8fa7a5];
const roads=[];
for(let i=-4;i<=4;i++){
 const p=i*roadEvery;box(worldSize,.12,roadWidth,roadMat,0,.02,p);box(roadWidth,.12,worldSize,roadMat,p,.025,0);
 for(let j=-8;j<=8;j++){box(2.4,.025,.18,lineMat,j*16,.1,p);box(.18,.025,2.4,lineMat,p,.1,j*16)}
 roads.push(p);
}
function palm(x,z,scale=1){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);cylinder(.25*scale,5*scale,mat(0x80613d),0,2.5*scale,0,g);for(let i=0;i<7;i++){let a=i*Math.PI*2/7;let leaf=box(.22*scale,.12*scale,3.1*scale,mat(0x287b50),Math.sin(a)*1.1*scale,5*scale,Math.cos(a)*1.1*scale,g);leaf.rotation.y=a;leaf.rotation.x=-.15} }
for(let ix=-4;ix<4;ix++)for(let iz=-4;iz<4;iz++){
 const cx=ix*roadEvery+roadEvery/2,cz=iz*roadEvery+roadEvery/2;
 const w=roadEvery-roadWidth-8,d=roadEvery-roadWidth-8;
 if((ix+iz)%7===0){box(w,.25,d,mat(0x4b9663),cx,.03,cz);for(let t=0;t<7;t++)palm(cx+(Math.random()-.5)*w*.8,cz+(Math.random()-.5)*d*.8,.7+Math.random()*.45);continue}
 const floors=2+Math.floor(Math.random()*8),bh=floors*3.1,bw=14+Math.random()*w*.68,bd=14+Math.random()*d*.68;
 const bx=cx+(Math.random()-.5)*(w-bw),bz=cz+(Math.random()-.5)*(d-bd),color=buildingColors[Math.floor(Math.random()*buildingColors.length)];
 box(bw,bh,bd,mat(color),bx,bh/2,bz);
 // windows on street-facing facades
 for(let y=2.0;y<bh-1;y+=2.3)for(let x=-bw/2+1.7;x<bw/2-1;x+=3.1){box(.95,1.15,.06,glassMat,bx+x,y,bz+bd/2+.04);box(.95,1.15,.06,glassMat,bx+x,y,bz-bd/2-.04)}
 for(let y=2.0;y<bh-1;y+=2.3)for(let z=-bd/2+2;z<bd/2-1;z+=3.1){box(.06,1.15,.95,glassMat,bx+bw/2+.04,y,bz+z);box(.06,1.15,.95,glassMat,bx-bw/2-.04,y,bz+z)}
 // accessible storefront / interior entrance
 const doorZ=bz+bd/2+.2;const door={x:bx,z:doorZ,building:bx+','+bz,used:false};
 box(2.3,2.8,.2,mat(0x234b58),bx,1.4,doorZ+.1);
 const sign=box(4,.45,.22,mat([0xf1b85c,0x55c9c2,0xe67d79][Math.floor(Math.random()*3)]),bx,3.2,doorZ+.1);
 interiors.push(door);
}
const water=new THREE.Mesh(new THREE.PlaneGeometry(160,worldSize),new THREE.MeshStandardMaterial({color:0x3b9eb1,roughness:.3,metalness:.1}));water.rotation.x=-Math.PI/2;water.position.set(285,-.08,0);scene.add(water);
// Cars parked along roads
const carColors=[0xd35d50,0xe0b34f,0x4787a8,0xe5e2d6,0x4d9b76,0x303943,0xb58ac5];
function makeCar(x,z,color,angle=0){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=angle;scene.add(g);box(2.2,.75,4.1,mat(color),0,.75,0,g);box(1.7,.7,1.8,glassMat,0,1.35,-.1,g);for(const xx of [-1.08,1.08])for(const zz of [-1.25,1.25]){let wheel=cylinder(.42,.22,mat(0x161a20),xx,.43,zz,g);wheel.rotation.z=Math.PI/2}cars.push({mesh:g,x,z,angle,speed:0,occupied:false});return g}
for(let i=0;i<34;i++){let axis=Math.random()<.5?'x':'z',road=roads[Math.floor(Math.random()*roads.length)],along=(Math.random()-.5)*worldSize*.92;makeCar(axis==='x'?along:road,axis==='z'?along:road,carColors[i%carColors.length],axis==='x'?Math.PI/2:0)}
// NPC citizens with simple wandering routines
const skin=[0xb97955,0xd49a73,0x8d5b45,0xe0b99a],shirts=[0x277b85,0xd16a58,0x4f638c,0x4c875a,0xddd0a5];
function makePerson(x,z,remote=false){const g=new THREE.Group();g.position.set(x,0,z);let shirt=mat(shirts[Math.floor(Math.random()*shirts.length)]),tone=mat(skin[Math.floor(Math.random()*skin.length)]);cylinder(.32,.9,shirt,0,1.05,0,g);let head=new THREE.Mesh(new THREE.SphereGeometry(.28,12,10),tone);head.position.y=1.72;g.add(head);box(.25,.75,.25,mat(0x27323a),-.18,.38,0,g);box(.25,.75,.25,mat(0x27323a),.18,.38,0,g);scene.add(g);return {mesh:g,x,z,dir:Math.random()*6.28,step:Math.random()*100,remote}}
for(let i=0;i<42;i++){let x=(Math.random()-.5)*worldSize,z=(Math.random()-.5)*worldSize;if(Math.abs(x%roadEvery)<12)x+=18;if(Math.abs(z%roadEvery)<12)z+=18;npcs.push(makePerson(x,z))}
const avatar=makePerson(0,0);avatar.mesh.scale.setScalar(1.12);
const player={x:0,z:0,y:0,angle:0,car:null,interior:null,cash:250};
let cameraYaw=0,cameraPitch=.22,mouseDown=false,toastTimeout;
function toast(s){const el=document.querySelector('#toast');el.textContent=s;el.classList.add('show');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>el.classList.remove('show'),2300)}
function updateHUD(){document.querySelector('#cash').textContent='$'+player.cash;document.querySelector('#players').textContent=String(remotePlayers.size+1)}
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase()))e.preventDefault();if(e.key.toLowerCase()==='e')interact();if(e.key.toLowerCase()==='f')doAction();if(e.key===' ')player.y=.3});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
renderer.domElement.addEventListener('click',()=>{if(!isMobile())renderer.domElement.requestPointerLock?.()});
function isMobile(){return matchMedia('(max-width:720px)').matches}
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement){cameraYaw-=e.movementX*.0025;cameraPitch=Math.max(-.05,Math.min(.65,cameraPitch+e.movementY*.0018))}});
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();keys[k]=true});['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,()=>keys[k]=false))});
document.querySelector('#mobile-e').onclick=interact;
let currentDoor=null,currentCar=null;
function interact(){if(player.interior){exitInterior();return}if(player.car){player.car.occupied=false;player.car=null;toast('Back on the street.');return}
 let nearestCar=null,cd=5;for(const c of cars){let d=Math.hypot(c.x-player.x,c.z-player.z);if(d<cd&&!c.occupied){cd=d;nearestCar=c}}
 if(nearestCar){player.car=nearestCar;nearestCar.occupied=true;toast('Vehicle entered. Drive with WASD.');return}
 let door=null,dd=5;for(const d of interiors){let dist=Math.hypot(d.x-player.x,d.z-player.z);if(dist<dd){dd=dist;door=d}}
 if(door){enterInterior(door);return}toast('Nothing close enough to use.')}
function enterInterior(door){player.interior={door,oldX:player.x,oldZ:player.z};player.x=0;player.z=0;scene.background=new THREE.Color(0x202b35);scene.fog=new THREE.Fog(0x202b35,35,90);buildInterior();toast('Interior entered — explore!')}
let interiorGroup=null;
function buildInterior(){interiorGroup=new THREE.Group();scene.add(interiorGroup);box(26,.3,24,mat(0x71695e),0,-.2,0,interiorGroup);box(26,.3,24,mat(0xdbc7a3),0,5,0,interiorGroup);box(26,5, .3,mat(0x8c7562),0,2.5,-12,interiorGroup);box(26,5,.3,mat(0x8c7562),0,2.5,12,interiorGroup);box(.3,5,24,mat(0x8c7562),-13,2.5,0,interiorGroup);box(.3,5,24,mat(0x8c7562),13,2.5,0,interiorGroup);for(let i=0;i<4;i++){box(2.5,1.2,1.2,mat(0x397c82),-7+i*4,.7,-5,interiorGroup);box(2.5,.12,1.2,mat(0xc4a06b),-7+i*4,1.35,-5,interiorGroup)}box(4,1.2,1.5,mat(0x343d4a),0,.7,7,interiorGroup);box(4,.1,1.5,mat(0x7d9d9a),0,1.35,7,interiorGroup);player.x=0;player.z=8;avatar.mesh.visible=false}
function exitInterior(){if(interiorGroup){scene.remove(interiorGroup);interiorGroup=null}let d=player.interior.door;player.x=d.x;player.z=d.z+5;player.interior=null;scene.background=new THREE.Color(0x9bc6d0);scene.fog=new THREE.Fog(0x9bc6d0,95,330);avatar.mesh.visible=true;toast('You exited the building.')}
function doAction(){player.cash+=25;updateHUD();toast('Side hustle complete: +$25')}
function move(dt){if(player.interior){let dx=(keys.d?1:0)-(keys.a?1:0),dz=(keys.s?1:0)-(keys.w?1:0);player.x+=dx*dt*6;player.z+=dz*dt*6;player.x=Math.max(-11,Math.min(11,player.x));player.z=Math.max(-10,Math.min(10,player.z));return}
 const forward=(keys.w?1:0)-(keys.s?1:0),side=(keys.d?1:0)-(keys.a?1:0),run=keys.shift?1.65:1;
 if(player.car){let c=player.car;c.speed+=(forward*dt*12);c.speed*=Math.pow(.965,dt*60);c.speed=Math.max(-10,Math.min(24,c.speed));c.angle+=(side*dt*1.8)*(c.speed>=0?1:-1);c.x+=Math.sin(c.angle)*c.speed*dt;c.z+=Math.cos(c.angle)*c.speed*dt;c.mesh.position.set(c.x,0,c.z);c.mesh.rotation.y=c.angle;player.x=c.x;player.z=c.z}
 else{let ca=cameraYaw;let vx=(Math.sin(ca)*forward+Math.cos(ca)*side),vz=(Math.cos(ca)*forward-Math.sin(ca)*side);let l=Math.hypot(vx,vz)||1;player.x+=vx/l*dt*7*run;player.z+=vz/l*dt*7*run;if(forward||side)player.angle=Math.atan2(vx,vz);avatar.mesh.rotation.y=player.angle;avatar.mesh.position.set(player.x,player.y,player.z)}
 player.x=Math.max(-worldSize/2+5,Math.min(worldSize/2-5,player.x));player.z=Math.max(-worldSize/2+5,Math.min(worldSize/2-5,player.z));
}
function updateNPCs(dt,t){for(const n of npcs){n.step+=dt;if(n.step>3){n.step=0;n.dir+=(Math.random()-.5)*1.5}n.x+=Math.sin(n.dir)*dt*.8;n.z+=Math.cos(n.dir)*dt*.8;n.mesh.position.set(n.x,0,n.z);n.mesh.rotation.y=n.dir}}
function updateCamera(){let target=new THREE.Vector3(player.x,player.interior?1.4:player.car?1.4:1.7,player.z);let dist=player.interior?11:player.car?11:8;let offset=new THREE.Vector3(Math.sin(cameraYaw)*dist,3+cameraPitch*8,Math.cos(cameraYaw)*dist);camera.position.lerp(target.clone().add(offset),.12);camera.lookAt(target)}
// P2P room: one host peer relays guest state packets to every other connected guest.
let peer=null,isHost=false,hostConn=null,connections=new Map(),myId='p'+Math.random().toString(36).slice(2,8),lastNet=0;
function setNet(s){document.querySelector('#net-status').textContent=s}
function peerConfig(){return {debug:0}}
function connectRoom(){let code=document.querySelector('#room').value.trim().toLowerCase().replace(/[^a-z0-9]/g,'');if(code.length<3){toast('Enter a room code (3+ characters).');return}if(peer){peer.destroy();peer=null;connections.clear();hostConn=null;remotePlayers.clear()}
 isHost=false;const id='vicecoast-'+code;peer=new Peer(undefined,peerConfig());
 peer.on('open',()=>{hostConn=peer.connect(id,{reliable:true});wireConn(hostConn,true);setNet('Connecting to room '+code+'…')});
 peer.on('error',e=>{setNet('Connection issue: '+e.type);toast('Could not connect. Check room code and try again.')});
}
function hostRoom(){let code=document.querySelector('#room').value.trim().toLowerCase().replace(/[^a-z0-9]/g,'');if(code.length<3){toast('Choose a room code (3+ characters).');return}if(peer)peer.destroy();peer=new Peer('vicecoast-'+code,peerConfig());isHost=true;peer.on('open',()=>{setNet('Hosting room '+code+' · share this code');toast('Room hosted. Share code: '+code)});peer.on('connection',c=>{wireConn(c,false);toast('A player joined!')});peer.on('error',e=>{setNet('Host error: '+e.type);toast('Room code may already be in use.')})}
function wireConn(conn,toHost){conn.on('open',()=>{if(toHost){setNet('Connected to host · online');conn.send({type:'hello',id:myId})}else{connections.set(conn.peer,conn);conn.send({type:'welcome',id:myId});updateHUD();setNet('Hosting · '+connections.size+' guest(s) connected')}});conn.on('data',msg=>{if(!msg||typeof msg!=='object')return;if(isHost){if(msg.type==='state'){msg.id=conn.peer;for(const [id,c] of connections)if(id!==conn.peer&&c.open)c.send(msg)}}else if(msg.type==='state'||msg.type==='welcome'){if(msg.type==='welcome')return;showRemote(msg)}});conn.on('close',()=>{connections.delete(conn.peer);remotePlayers.delete(conn.peer);updateHUD()});conn.on('error',()=>{})}
function showRemote(msg){if(!remotePlayers.has(msg.id)){let n=makePerson(msg.x,msg.z,true);remotePlayers.set(msg.id,n);updateHUD()}let r=remotePlayers.get(msg.id);r.mesh.position.set(msg.x,0,msg.z);r.mesh.rotation.y=msg.angle||0}
function sendState(){let msg={type:'state',id:myId,x:player.x,z:player.z,angle:player.angle,car:!!player.car};if(isHost){for(const c of connections.values())if(c.open)c.send(msg)}else if(hostConn?.open)hostConn.send(msg)}
document.querySelector('#host').onclick=hostRoom;document.querySelector('#join').onclick=connectRoom;
const clockEl=document.querySelector('#clock');let gameMinutes=8*60;
function animate(){requestAnimationFrame(animate);let dt=Math.min(clock.getDelta(),.04);move(dt);updateNPCs(dt);updateCamera();gameMinutes+=dt*2;let m=Math.floor(gameMinutes)%1440;clockEl.textContent=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');let near=interiors.some(d=>Math.hypot(d.x-player.x,d.z-player.z)<5)||cars.some(c=>!c.occupied&&Math.hypot(c.x-player.x,c.z-player.z)<5);document.querySelector('#prompt').style.opacity=near||player.car||player.interior?'1':'0';document.querySelector('#prompt').textContent=player.interior?'E — Exit interior':player.car?'E — Leave vehicle':'E — Enter nearby car / building';if(Date.now()-lastNet>80){sendState();lastNet=Date.now()}renderer.render(scene,camera)}
const clock=new THREE.Clock();animate();updateHUD();toast('Welcome to Vice Coast. Click the world to look around.');
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
