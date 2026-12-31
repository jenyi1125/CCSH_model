import * as THREE from 'three';

const $=id=>document.getElementById(id);
const ui={home:$('home-score'),away:$('away-score'),clock:$('clock'),shotClock:$('shot-clock'),status:$('status'),meter:$('shot-meter'),overlay:$('overlay'),title:$('overlay-title'),desc:$('overlay-desc'),start:$('start-button'),pause:$('pause-button'),sound:$('sound-toggle')};
const scene=new THREE.Scene();scene.background=new THREE.Color(0x102b32);scene.fog=new THREE.Fog(0x102b32,34,68);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,120);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;document.querySelector('#game').append(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd9edff,0x684b31,2.0));
const sun=new THREE.DirectionalLight(0xffe2bd,3.1);sun.position.set(-9,18,8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-22;sun.shadow.camera.right=22;sun.shadow.camera.top=24;sun.shadow.camera.bottom=-24;scene.add(sun);
const mat=(color,roughness=.78)=>new THREE.MeshStandardMaterial({color,roughness});
const wood=mat(0xb87943),line=mat(0xffe5c4),blue=mat(0x155fa8),red=mat(0xb92f3c),skin=mat(0xb87955),shortBlue=mat(0x123e70),shortRed=mat(0x741e2a),shoe=mat(0xf0eee8),dark=mat(0x20232b),orange=mat(0xf07820,.55),white=mat(0xffffff);
const courtW=15,courtL=28,players=[[],[]],keys=new Set();let controlled,ball,paused=true,ended=false,clock=180,shotClock=24,score=[0,0],charge=0,charging=false,attack=0,cameraTeam=0,last=0,noticeTimer=0,stealCooldown=0,muted=false,audio;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function box(w,h,d,m,x,y,z,parent=scene){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function cylinder(rt,rb,h,m,x,y,z,parent=scene,rad=12){const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,rad),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function sphere(r,m,x,y,z,parent=scene){const o=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o}
function clearObject(root){if(!root)return;root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.map)o.material.map.dispose()});scene.remove(root)}
function line3(points,m=line,r=.035){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const o=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(24,points.length*5),r,8,false),m);scene.add(o);return o}
function court(){
 box(15,.35,28,wood,0,-.2,0);for(let i=0;i<28;i++){const stripe=box(15.01,.012,.018,mat(i%2?0x9e6038:0xd69a62),0,-.015,-13.3+i);stripe.receiveShadow=true}
 const boundary=[[-7.35,.01,-13.7],[7.35,.01,-13.7],[7.35,.01,13.7],[-7.35,.01,13.7],[-7.35,.01,-13.7]];line3(boundary,line,.055);line3([[0,.02,-13.7],[0,.02,13.7]],line,.035);
 const centerCircle=[];for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;centerCircle.push([Math.cos(a)*1.8,.025,Math.sin(a)*1.8])}line3(centerCircle,line,.035);
 for(const z of [-7,7]){const pts=[];for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;pts.push([Math.cos(a)*1.8,.025,z+Math.sin(a)*1.8])}line3(pts,line,.035)}
 for(const sign of [-1,1]){const z=sign*13.1;box(1.8,.12,.16,dark,0,2.6,z-sign*.38);box(1.7,.12,.12,white,0,2.6,z-sign*.38);cylinder(.055,.055,2.5,dark,0,1.3,z+sign*.75);const hoop=new THREE.Mesh(new THREE.TorusGeometry(.47,.045,10,32),mat(0xff783b));hoop.rotation.x=Math.PI/2;hoop.position.set(0,3.05,z);scene.add(hoop);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;line3([[Math.cos(a)*.45,3.02,z+Math.sin(a)*.45],[Math.cos(a)*.22,2.42,z+Math.sin(a)*.22]],mat(0xe9ecec),.012)}const boardZ=z+sign*.8;const board=box(1.8,1.05,.12,mat(0xe8edf1),0,3.65,boardZ);board.material.transparent=true;board.material.opacity=.82;line3([[-.48,3.05,z],[0,3.05,z],[.48,3.05,z]],mat(0xff783b),.025);line3([[-.48,3.25,boardZ+sign*.07],[.48,3.25,boardZ+sign*.07],[.48,3.82,boardZ+sign*.07],[-.48,3.82,boardZ+sign*.07],[-.48,3.25,boardZ+sign*.07]],mat(0xff783b),.018);
 const paint=box(5.8,.025,5.8,mat(0xc68b5b),0,.005,sign*10.7);paint.material.transparent=true;paint.material.opacity=.35;
 const arc=[];for(let i=0;i<=60;i++){const a=(i/60-.5)*Math.PI;arc.push([Math.cos(a)*6.6,.035,z-sign*5.6+Math.sin(a)*6.6])}line3(arc,line,.035);
 }
 const ground=box(200,.25,200,mat(0x183d35),0,-.55,0);ground.receiveShadow=true;
}
function makePlayer(team,index){
 const g=new THREE.Group(),shirt=team===0?blue:red,shorts=team===0?shortBlue:shortRed;
 const torso=cylinder(.34,.43,.95,shirt,0,1.55,0,g,16);torso.scale.z=.62;
 const neck=cylinder(.12,.12,.18,skin,0,2.08,0,g);
 const head=sphere(.235,skin,0,2.34,0,g);head.scale.set(.86,1.05,.9);
 const hair=sphere(.24,dark,0,2.48,-.015,g);hair.scale.set(.9,.45,.92);
 const eyeMat=mat(0x251c19),eyeL=sphere(.025,eyeMat,-.075,2.36,.205,g),eyeR=sphere(.025,eyeMat,.075,2.36,.205,g);sphere(.035,skin,0,2.29,.22,g);
 const jerseyCanvas=document.createElement('canvas');jerseyCanvas.width=128;jerseyCanvas.height=128;const jerseyCtx=jerseyCanvas.getContext('2d');jerseyCtx.clearRect(0,0,128,128);jerseyCtx.fillStyle='#ffffff';jerseyCtx.font='900 88px sans-serif';jerseyCtx.textAlign='center';jerseyCtx.textBaseline='middle';jerseyCtx.fillText(String(index+1),64,66);const jerseyTexture=new THREE.CanvasTexture(jerseyCanvas);jerseyTexture.colorSpace=THREE.SRGBColorSpace;const jerseyNumber=new THREE.Mesh(new THREE.PlaneGeometry(.28,.32),new THREE.MeshBasicMaterial({map:jerseyTexture,transparent:true,side:THREE.DoubleSide}));jerseyNumber.position.set(0,1.58,.235);g.add(jerseyNumber);
 const shortsMesh=box(.68,.43,.38,shorts,0,1.02,0,g);
 const limbs=[];
 for(const side of [-1,1]){
  const leg=new THREE.Group();leg.position.set(side*.19,.86,0);g.add(leg);cylinder(.115,.13,.72,skin,0,-.27,0,leg);box(.29,.12,.42,shoe,0,-.67,.08,leg);limbs.push(leg);
  const arm=new THREE.Group();arm.position.set(side*.39,1.88,0);g.add(arm);cylinder(.105,.12,.7,skin,0,-.31,0,arm);sphere(.12,skin,0,-.68,0,arm);limbs.push(arm);
 }
 const number=sphere(.001,white,0,0,0,g);
 g.userData={limbs,team,index,phase:Math.random()*6,shirt,shorts};g.position.set((index-2)*2.2,0,team===0?5.2:-5.2);scene.add(g);return g;
}
function makeBall(){const g=new THREE.Group(),b=sphere(.24,orange,0,0,0,g);const seam=mat(0x39251a);for(let i=0;i<3;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(.241,.012,6,28),seam);t.rotation.set(i*.8,i*1.1,i*.55);g.add(t)}scene.add(g);return {mesh:g,owner:null,vel:new THREE.Vector3(),height:0,air:false,target:null,shot:false,shooter:0,dist:0,targetHoopZ:null,previous:null,scored:false,shotRadius:.2}}
function note(s){ui.status.textContent=s;noticeTimer=1.8}
function tone(freq){if(muted)return;try{audio??=new AudioContext();const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=freq;g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.16);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.16)}catch{}}
function hud(){ui.home.textContent=score[0];ui.away.textContent=score[1];ui.clock.textContent=Math.floor(clock/60)+':'+String(Math.ceil(clock%60)).padStart(2,'0');ui.shotClock.textContent=Math.max(0,Math.ceil(shotClock));ui.shotClock.style.color=shotClock<=5?'#ff7777':'#ffffff';ui.meter.style.width=(charge*100)+'%';ui.meter.style.background=charge>=.65&&charge<=.8?'#5de6a7':'linear-gradient(90deg,#f6a43a,#ffe28a)'}
function possession(p){cameraTeam=p.userData.team;if(ball.owner)ball.owner.userData.hasBall=false;ball.owner=p;p.userData.hasBall=true;ball.air=false;ball.shot=false;ball.vel.set(0,0,0);note(p.userData.team===0?'我方持球':'對方取得球權')}
function resetPlay(team=1){players.forEach((arr,t)=>arr.forEach((p,i)=>{p.position.set((i-2)*2.2,0,t===0?5.2:-5.2);p.rotation.y=t===0?Math.PI:0}));possession(players[team][2]);controlled=players[0][2];shotClock=24;charge=0;charging=false}
function reset(){players[0].forEach(clearObject);players[1].forEach(clearObject);clearObject(ball?.mesh);players[0]=Array.from({length:5},(_,i)=>makePlayer(0,i));players[1]=Array.from({length:5},(_,i)=>makePlayer(1,i));controlled=players[0][0];ball=makeBall();attack=0;score=[0,0];clock=180;shotClock=24;charge=0;charging=false;ended=false;paused=false;possession(controlled);camera.position.set(0,8,14);camera.lookAt(0,1,0);ui.overlay.hidden=true;ui.start.textContent='開始比賽';note('比賽開始！向前推進，尋找空檔');hud()}
function move(p,dx,dz,dt,speed){const v=new THREE.Vector2(dx,dz);if(v.lengthSq()>0){v.normalize();p.position.x=clamp(p.position.x+v.x*speed*dt,-6.9,6.9);p.position.z=clamp(p.position.z+v.y*speed*dt,-12.8,12.8);p.rotation.y=Math.atan2(v.x,v.y);p.userData.moving=true}else p.userData.moving=false}
function steal(){if(!ball.owner||ball.owner.userData.team!==1||controlled.userData.team!==0||stealCooldown>0)return;const d=controlled.position.distanceTo(ball.owner.position);if(d>1.65){note('靠近持球者再抄截');return}stealCooldown=1.1;if(Math.random()<.72){possession(controlled);shotClock=24;note('抄截成功！快攻！');tone(620)}else{note('抄截失敗！');tone(180)}}
function pass(){if(ball.owner!==controlled||ball.owner.userData.team!==0)return;const mate=players[0].filter(p=>p!==controlled).sort((a,b)=>a.position.distanceTo(controlled.position)-b.position.distanceTo(controlled.position))[0];if(!mate)return;ball.owner.userData.hasBall=false;ball.owner=null;ball.air=true;ball.shot=false;ball.vel.copy(mate.position).sub(controlled.position).setY(0).normalize().multiplyScalar(12);ball.vel.y=4;ball.target=mate;note('傳球！');tone(520)}
function launchShot(p,team,power){const hoopZ=team===0?-13.1:13.1,start=new THREE.Vector3(p.position.x,1.85,p.position.z),target=new THREE.Vector3(0,3.05,hoopZ),dx=target.x-start.x,dz=target.z-start.z,dist=Math.hypot(dx,dz),dy=target.y-start.y,angle=52*Math.PI/180,cos=Math.cos(angle),den=2*cos*cos*(dist*Math.tan(angle)-dy);if(den<=0)return false;const speed=Math.sqrt(9.81*dist*dist/den)*(0.97+clamp(power,0,1)*.06);ball.owner.userData.hasBall=false;ball.owner=null;ball.air=true;ball.shot=true;ball.scored=false;ball.shooter=team;cameraTeam=team;ball.dist=dist;ball.target=null;ball.targetHoopZ=hoopZ;ball.previous=null;ball.shotRadius=.15+.14*(1-Math.min(1,Math.abs(power-.72)/.72));ball.vel.set(dx/dist*speed*cos,speed*Math.sin(angle),dz/dist*speed*cos);note(team===0?(power>=.65&&power<=.8?'完美出手！':'出手！'):'對手出手！');tone(330);return true}function shoot(power){if(ball.owner!==controlled||ball.owner.userData.team!==0)return;launchShot(controlled,0,power)}function opponentShot(p){if(ball.owner!==p||p.userData.team!==1)return;launchShot(p,1,.62)}

function finish(){paused=true;ended=true;ui.title.textContent=score[0]>score[1]?'主場勝利！':'比賽結束';ui.desc.textContent='最終比分 '+score[0]+' : '+score[1];ui.start.textContent='再打一場';ui.overlay.hidden=false}
function scoreBasket(t,n){if(ball.scored)return;ball.scored=true;score[t]+=n;hud();tone(760);note(t===0?'漂亮進球！ +'+n:'對方得分 +'+n);if(score[t]>=21||clock<=0){finish();return}resetPlay(1-t)}
function ai(dt){for(let t=0;t<2;t++)for(const p of players[t]){if(p===controlled)continue;let target;if(ball.owner===p){target=new THREE.Vector3(0,0,t===0?-8:8);if(t===1&&p.position.z>=7.4&&Math.random()<dt*.55)opponentShot(p)}else if(ball.air)target=ball.mesh.position;else if(ball.owner&&ball.owner.userData.team!==t){const side=(p.userData.index%2?1:-1);target=ball.owner.position.clone().add(new THREE.Vector3(side*1.8,0,t===0?2:-2))}else target=new THREE.Vector3((p.userData.index-2)*2.4,0,t===0?4:-4);const dx=target.x-p.position.x,dz=target.z-p.position.z;if(Math.hypot(dx,dz)>.35)move(p,dx,dz,dt,t===1?3.7:3.3);if(ball.owner===p&&t===0&&Math.abs(p.position.z)<8&&Math.random()<dt*.12)passAI(p)}}
function passAI(p){const mate=players[p.userData.team].filter(q=>q!==p).sort((a,b)=>a.position.distanceTo(p.position)-b.position.distanceTo(p.position))[0];if(!mate)return;ball.owner.userData.hasBall=false;ball.owner=null;ball.air=true;ball.shot=false;ball.target=mate;ball.vel.copy(mate.position).sub(p.position).setY(0).normalize().multiplyScalar(10);ball.vel.y=3}
function update(dt){if(paused)return;clock-=dt;shotClock-=dt;stealCooldown=Math.max(0,stealCooldown-dt);noticeTimer-=dt;if(clock<=0){finish();return}if(shotClock<=0&&ball.owner){const nextTeam=1-ball.owner.userData.team;note('進攻時間到，交換球權');resetPlay(nextTeam);return}
 const dx=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),dz=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);move(controlled,dx,dz,dt,keys.has('ShiftLeft')?6.1:4.3);ai(dt);
 if(ball.owner){const p=ball.owner;const side=Math.sin(performance.now()*.006)*.38;ball.mesh.position.set(p.position.x+side,1.0+Math.abs(Math.sin(performance.now()*.009))*0.75,p.position.z+(p.userData.team===0?-.55:.55));if(p===controlled&&charging)charge=clamp(charge+dt*.72,0,1);for(const q of players[1-p.userData.team])if(q.position.distanceTo(p.position)<1.05&&stealCooldown===0&&Math.random()<dt*.18){possession(q);stealCooldown=1.2;shotClock=24;break}}
 else if(ball.air){
  ball.previous={x:ball.mesh.position.x,y:ball.mesh.position.y,z:ball.mesh.position.z};
  ball.mesh.position.addScaledVector(ball.vel,dt);ball.vel.y-=9.81*dt;
  if(ball.shot&&!ball.scored&&ball.previous.y>3.05&&ball.mesh.position.y<=3.05){
   const t=(3.05-ball.previous.y)/(ball.mesh.position.y-ball.previous.y);
   const x=ball.previous.x+(ball.mesh.position.x-ball.previous.x)*t;
   const z=ball.previous.z+(ball.mesh.position.z-ball.previous.z)*t;
   if(Math.abs(x)<ball.shotRadius&&Math.abs(z-ball.targetHoopZ)<ball.shotRadius){scoreBasket(ball.shooter,ball.dist>=7?3:2);return}
  }
  if(ball.mesh.position.y<.24){ball.mesh.position.y=.24;ball.vel.y=Math.abs(ball.vel.y)*.36;ball.vel.x*=.78;ball.vel.z*=.78;if(ball.vel.length()<1.1)ball.vel.set(0,0,0);if(ball.shot){ball.shot=false;note('球彈框！搶籃板！')}}
  if(ball.target&&ball.mesh.position.distanceTo(new THREE.Vector3(ball.target.position.x,1.2,ball.target.position.z))<.85&&ball.mesh.position.y<2.4){possession(ball.target);if(ball.target.userData.team===0)controlled=ball.target;ball.target=null;shotClock=24}
  if(!ball.shot&&!ball.owner){let nearest=null,best=1.35;for(const arr of players)for(const p of arr){const d=Math.hypot(p.position.x-ball.mesh.position.x,p.position.z-ball.mesh.position.z);if(d<best&&ball.mesh.position.y<1.5){best=d;nearest=p}}if(nearest){possession(nearest);if(nearest.userData.team===0)controlled=nearest;shotClock=24}}
 }
 for(const arr of players)for(const p of arr){const moving=p.userData.moving?1:0,phase=performance.now()*.009+p.userData.phase;for(let i=0;i<4;i++){const limb=p.userData.limbs[i];limb.rotation.x=moving?Math.sin(phase+(i%2)*Math.PI)*.55:Math.sin(phase)*.035}p.position.y=moving?Math.abs(Math.sin(phase*2))*.045:0}
 if(ball.mesh)ball.mesh.rotation.x+=dt*4;hud()}
function draw(){const p=controlled.position,team=ball.owner?ball.owner.userData.team:(ball.shot?ball.shooter:cameraTeam),dir=team===0?-1:1;const desired=new THREE.Vector3(p.x*.48,8.8,p.z-dir*12.5);camera.position.lerp(desired,.075);camera.lookAt(p.x*.55,1.1,p.z+dir*2.8);renderer.render(scene,camera)}
function loop(t){const dt=Math.min(.033,(t-last)/1000||0);last=t;update(dt);draw();requestAnimationFrame(loop)}
function down(e){if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code==='KeyK')pass();if(e.code==='KeyJ')steal();if(e.code==='KeyC'){const next=players[0].filter(p=>p!==controlled).sort((a,b)=>a.position.distanceTo(ball.mesh.position)-b.position.distanceTo(ball.mesh.position))[0];if(next)controlled=next;note('已切換球員')}if(e.code==='KeyP'){paused=!paused;note(paused?'已暫停':'繼續比賽')}if(e.code==='Space'&&ball.owner===controlled&&ball.owner.userData.team===0){charging=true;charge=.15}}
function up(e){keys.delete(e.code);if(e.code==='Space'&&charging){charging=false;shoot(Math.max(.15,charge));charge=0}}
addEventListener('keydown',down);addEventListener('keyup',up);addEventListener('blur',()=>keys.clear());addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});ui.start.addEventListener('click',reset);ui.pause.addEventListener('click',()=>{paused=!paused;note(paused?'已暫停':'繼續比賽')});ui.sound.addEventListener('click',()=>{muted=!muted;ui.sound.textContent=muted?'音效：關':'音效：開'});
court();for(let t=0;t<2;t++)players[t]=Array.from({length:5},(_,i)=>makePlayer(t,i));ball=makeBall();controlled=players[0][0];possession(controlled);camera.position.set(0,8,14);camera.lookAt(0,0,0);hud();requestAnimationFrame(loop);
