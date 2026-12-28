// Rules: time, the hunter, the player, items, screens.
const KEY='huesos-save-1',OPT='huesos-opt';
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}},del(k){try{localStorage.removeItem(k)}catch{}}};
const opt={sens:100,vol:80,gam:120,gq:-1,diff:1,...store.get(OPT)},DIFF=['Traveller','Hunted','Cursed'],DM=[.78,1,1.18];
const NIGHTS=[
 {at:'hut',name:'Clear moon',say:'A clear night. The first bone lies by the fisher’s hut.'},
 {at:'corral',name:'Ground mist',say:'Mist is coming off the river. A bone lies in the cattle pen.'},
 {at:'mill',name:'Dry wind',say:'The wind will cover his footsteps. A bone lies under the windmill.'},
 {at:'tree',name:'Storm',say:'A storm is walking in. A bone hangs in the samán to the north.'},
 {at:'sugar',name:'No moon',say:'There will be no moon. A bone lies in the sugar mill, over the river.'},
 {at:'village',name:'Red moon',say:'The last night. The skull lies in the empty village. Bury them all in the graveyard.'}];
const NOTES={home:['Grandmother’s letter','He was a spoiled son who killed his own father, and his grandfather cursed him for it: walk forever, and carry the bones yourself.\n\nWhen you hear him close, breathe easy. When you can hardly hear him, run.'],
 hut:['Scratched on the oar','I lay down in the high grass and put out my lamp. He stood so near that I could count the ribbons of his shirt. He never looked down.'],
 corral:['The cattleman’s tally','Forty head at dusk, thirty-eight at dawn, and the dog would not come out from under the shelter. That dog knows him. Feed it and it will tell you when he is truly near.'],
 mill:['Mechanic’s notebook','The crickets are my alarm. They sing all night, every night. When they stop, I climb.'],
 chapel:['The priest’s margin note','The candles hold him at the door, but not for long. They burn once a night. Do not stay to see them die.'],
 sugar:['Overseer’s ledger','He fears three things: a barking dog, hot chili, and the whip his grandfather used. The whip hangs on the grinding press. I will not be going back for it.'],
 village:['Chalk on a door','He sat on our step and counted the bones aloud. My brother covered his ears. We should have listened. If you listen to the end, he goes. If nobody listens, somebody dies.'],
 grave:['The father’s headstone','He asked for deer meat for his supper, and waited.\n\nBring me home, all six pieces, and let my boy put down the sack.']};

// ---- state
let hand,sil,dog;const laid=[];const items=[];
const P={x:.5,z:7.1,y:0,yaw:Math.PI-.42,pitch:0,h:1.65,hp:100,st:100,fear:0,oil:100,chili:2,wood:2,food:2,flask:1,whip:0,whipT:0,lamp:0,crouch:0,bob:0,sp:0,bones:[],notes:[],seen:['home'],dog:0,dogWard:1};
const G={mode:'load',day:1,phase:'day',t:0,fire:60,candle:0,candleUsed:0,time:0,shake:0,flash:0,cause:''};
const E={x:200,z:0,st:'off',t:0,tx:0,tz:0,v:0,ph:0,al:0,lost:0,wh:4,near:0,cnt:0,heard:0,grace:0,look:0,yaw:0,stuck:0,side:1};

const NAME={chili:'Pick chilies',wood:'Take firewood',flask:'Take lamp oil',food:'Take arepas',whip:'Take the whip',note:'Read',bone:'Take the bone'};
function addItem(k,x,z,y,ref){const m=new THREE.Group(),q=k=='bone'?IG.bone[ref]:IG[k];if(q.b){const a=new THREE.Mesh(q.b,k=='bone'?boneM:SOLID);a.castShadow=a.receiveShadow=true;m.add(a)}if(q.l){const a=new THREE.Mesh(q.l,LEAF);a.castShadow=a.receiveShadow=true;m.add(a)}const y0=y??gy(x,z);m.position.set(x,y0+(k=='chili'?0:.005),z);m.rotation.y=k=='note'&&y!=null?.35:Math.random()*TAU;if(y==null&&k!='chili'&&k!='bone'){const e=.3,a=gy(x+e,z)-gy(x-e,z),b=gy(x,z+e)-gy(x,z-e),up=new V3(-a/(2*e),1,-b/(2*e)).normalize();m.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new V3(0,1,0),up))}scene.add(m);const it={k,x,z,m,ref};items.push(it);return it}
const rmItem=i=>{scene.remove(i.m);items.splice(items.indexOf(i),1)};
const near=(k,a,b)=>{const p=PL[k];for(let i=0;i<20;i++){const an=Math.random()*TAU,d=a+Math.random()*(b-a),q={x:p.x+Math.cos(an)*d,z:p.z+Math.sin(an)*d},o={...q};collide(q,.6);if(Math.hypot(q.x-o.x,q.z-o.z)<.01&&H(q.x,q.z)>WATER+.2)return[q.x,q.z]}return[p.x+a,p.z+a]};
function stock(){[...items].forEach(rmItem);const lots={hut:'flask food wood food',corral:'food wood chili food',mill:'flask flask wood',tree:'chili wood chili',sugar:'flask wood chili food',village:'food flask wood chili flask',chapel:'flask food',palms:'chili wood food',grave:'chili'};
 for(const p in lots)for(const k of lots[p].split(' '))addItem(k,...near(p,3.5,PL[p].r*.8));
 for(let i=0;i<34;i++){const a=Math.random()*TAU,d=24+Math.random()*250,x=Math.cos(a)*d,z=Math.sin(a)*d;if(H(x,z)>0&&Math.abs(x-riverX(z))>12)addItem(i%2?'wood':'chili',x,z)}
 for(let i=0;i<3;i++)addItem(i==1?'chili':'wood',...near('home',9,15));
 for(const p in NOTES)if(!P.notes.includes(p)){const q=p=='home'?[2.4,.9,PL.home.y+.89]:p=='grave'?[1.9,1.4]:p=='chapel'?[.2,-3.3,PL.chapel.y+1.01]:p=='mill'?[3,-1.5]:null;q?addItem('note',PL[p].x+q[0],PL[p].z+q[1],q[2],p):addItem('note',...near(p,2.5,5),undefined,p)}
 if(!P.whip)addItem('whip',PL.sugar.x+4,PL.sugar.z+4,PL.sugar.y+1.1);
 if(G.phase=='night')placeBones()}
function placeBones(){for(let i=0;i<G.day;i++)if(!P.bones.includes(i)&&!items.some(o=>o.k=='bone'&&o.ref==i)){const[x,z]=near(NIGHTS[i].at,NIGHTS[i].at=='tree'?3:2.5,6);addItem('bone',x,z,undefined,i)}}

// ---- helpers
let mT=0,wT=0;const msg=(s,t=4.5)=>{$('msg').textContent=s;$('msg').style.opacity=1;mT=t},wcap=s=>{$('whc').textContent=s;$('whc').style.opacity=1;wT=3.6};
const inBox=(k,w,d,x=P.x,z=P.z)=>Math.abs(x-PL[k].x)<w&&Math.abs(z-PL[k].z)<d,inHome=()=>inBox('home',4.4,3.4),inChap=()=>inBox('chapel',3.4,4.9);
const safe=()=>inHome()&&G.fire>0?'home':inChap()&&G.candle>0?'chapel':'';
const hidden=()=>P.crouch&&!P.lamp&&tallD(P.x,P.z)>.55;
const dist=()=>Math.hypot(E.x-P.x,E.z-P.z);
const facing=(x,z)=>{const d=Math.hypot(x-P.x,z-P.z)||1;return((x-P.x)*-Math.sin(P.yaw)+(z-P.z)*-Math.cos(P.yaw))/d};
const panOf=(x,z)=>{const d=Math.hypot(x-P.x,z-P.z)||1;return((x-P.x)*Math.cos(P.yaw)-(z-P.z)*Math.sin(P.yaw))/d};
const ring=(a,b)=>{const g=Math.random()*TAU,d=a+Math.random()*(b-a);let x=P.x+Math.cos(g)*d,z=P.z+Math.sin(g)*d,l=Math.hypot(x,z);if(l>R){x*=R/l;z*=R/l}return[x,z]};

// ---- El Silbón
function goto(st,t=0){E.st=st;E.t=t;E.lost=0;E.stuck=0}
function move(tx,tz,v,dt){let dx=tx-E.x,dz=tz-E.z;const d=Math.hypot(dx,dz)||.01;dx/=d;dz/=d;if(E.stuck>.3){const s=E.side;[dx,dz]=[dx*.25-dz*s,dz*.25+dx*s]}const q={x:E.x+dx*v*dt,z:E.z+dz*v*dt};const ox=E.x,oz=E.z;collide(q,.38);
 const sf=E.st!='porch'&&(G.fire>0&&inBox('home',5,4,q.x,q.z)||G.candle>0&&inBox('chapel',4,5.6,q.x,q.z));if(!sf){E.x=q.x;E.z=q.z}
 const got=Math.hypot(E.x-ox,E.z-oz);if(got<v*dt*.45){E.stuck+=dt;if(E.stuck>1.6){E.stuck=.31;E.side*=-1}}else E.stuck=Math.max(0,E.stuck-dt*.5);E.v=lerp(E.v,got/Math.max(dt,.001),.15);E.ph+=got*1.55;E.yaw=Math.atan2(dx,dz);return d}
function repel(why,t=16){if(E.st=='flee'||E.st=='off')return;goto('flee',t);E.al=0;msg(why)}
function caught(){const m=DM[opt.diff];if(P.dog==2&&P.dogWard&&Math.hypot(dog.position.x-P.x,dog.position.z-P.z)<25){P.dogWard=0;S.bark();repel('Your dog throws itself at him. He runs.');return}
 G.mode='caught';G.ct=0;S.catch();E.st='grab'}
function brain(dt){if(G.phase!='night'){E.st='off';sil.visible=false;E.near=0;return}
 const n=G.day,d=dist(),dm=DM[opt.diff],sf=safe(),hd=hidden();E.t-=dt;E.grace-=dt;if(E.st=='off'){[E.x,E.z]=ring(130,170);goto('roam');E.grace=14;E.wh=3}
 const moving=P.sp>.5;let see=(P.crouch?13:27)+(P.sp>5?20:0)+(P.lamp?15:0)+n*1.5;if(hd)see=moving?6:3.4;if(n==2)see*=.8;see*=dm;if(sf)see=0;
 const spd=(5+.13*n)*dm;
 if(E.st=='roam'){if(E.t<=0||Math.hypot(E.tx-E.x,E.tz-E.z)<3){const cl=lerp(70,26,clamp(G.t*1.1+n*.05));[E.tx,E.tz]=ring(cl*.7,cl*1.4);E.t=22;if(E.grace<0&&!sf&&d>30&&Math.random()<.34){const a=P.yaw+(Math.random()-.5)*1.1,q={x:P.x-Math.sin(a)*27,z:P.z-Math.cos(a)*27};if(H(q.x,q.z)>0){goto('watch',14);E.tx=q.x;E.tz=q.z;E.look=0}}}
  if(E.st=='roam')move(E.tx,E.tz,(d>120?7:3.1)*dm,dt);if(d<see&&E.grace<0){E.al+=dt*lerp(.35,1.8,1-d/see);if(E.al>1){goto('hunt');S.spot();msg('He has seen you. Run, or break his line and hide.',3.5)}}else E.al=Math.max(0,E.al-dt*.3);
  if(sf=='home'&&G.inT>28&&E.grace<0){goto('porch',99);E.cnt=0;E.heard=0;E.wait=2;const p=PL.home;if(d>45){E.x=p.x+12;E.z=p.z+34}}}
 else if(E.st=='watch'){const w=Math.hypot(E.tx-E.x,E.tz-E.z);if(w>1.5&&d>19)move(E.tx,E.tz,6,dt);else{E.v*=.9;E.yaw=Math.atan2(P.x-E.x,P.z-E.z);if(facing(E.x,E.z)>.93){E.look+=dt;P.fear+=dt*7}if(E.look>1.7||E.t<0||sf){if(Math.random()<.4*dm&&!sf&&!hd){goto('hunt');S.spot()}else{[E.x,E.z]=ring(75,110);goto('roam');E.grace=9}}else if(d<11&&!hd){goto('hunt');S.spot()}}}
 else if(E.st=='hunt'){let tx=P.x,tz=P.z;const p=PL.home;if(inHome()&&!inBox('home',4.4,3.6,E.x,E.z)){tx=p.x;tz=Math.abs(E.x-p.x)<.7&&E.z>p.z?p.z+2:p.z+5}if(sf)goto('search',5);else{move(tx,tz,spd*(H(E.x,E.z)<WATER?.6:1),dt);E.lx=P.x;E.lz=P.z;
   if(hd&&d>7||d>see*1.7){E.lost+=dt;if(E.lost>(hd?1.6:3)){goto('search',9);msg('He has lost you. Stay low.',3)}}else E.lost=Math.max(0,E.lost-dt);if(d<1.5)caught()}}
 else if(E.st=='search'){if(E.t%3<dt){E.tx=(E.lx??P.x)+(Math.random()-.5)*20;E.tz=(E.lz??P.z)+(Math.random()-.5)*20}move(E.tx,E.tz,2.6,dt);if(d<see*.8&&!hd||d<2.6&&!sf){goto('hunt');S.spot()}else if(E.t<0){[E.tx,E.tz]=ring(80,120);goto('roam',12);E.grace=10;E.al=0}}
 else if(E.st=='flee'){const l=d||1;move(E.x+(E.x-P.x)/l*20,E.z+(E.z-P.z)/l*20,9.5,dt);if(E.t<0||d>95){const q=E.t;[E.x,E.z]=ring(105,140);goto('roam');E.grace=16}}
 else if(E.st=='porch'){const p=PL.home,tx=p.x+.4,tz=p.z+6.3,w=Math.hypot(tx-E.x,tz-E.z);if(!sf){goto('hunt')}else if(w>.9&&!E.cnt){move(tx,tz,5,dt);if(E.stuck>.9||w>60){E.x=tx;E.z=tz}}else{E.v*=.8;E.yaw=Math.PI;E.wait-=dt;if(!E.cnt&&!E.said){E.said=1;msg('He sits on your porch and starts to count. Go to the door and hold E to listen.',7)}
   const L=Math.hypot(P.x-p.x,P.z-(p.z+3))<2.6&&K.e;E.lis=(E.lis||0)+(L?dt:0);if(E.wait<0){if(E.cnt){if(E.lis>.7)E.heard++;}if(E.cnt<9){E.cnt++;S.bone(.9,panOf(E.x,E.z));wcap(E.cnt+(E.cnt==1?' bone':' bones')+(L?', and you are listening':''));E.wait=1.6;E.lis=0}else{const ok=E.heard>=5;if(ok)msg('He ties the sack shut and walks away.');else{P.hp-=34;G.cause='Nobody listened while he counted.';$('hurt').style.opacity=.9;S.catch();msg('Nobody listened. The cold goes straight through you.',5)}E.said=0;[E.x,E.z]=ring(80,110);goto('roam');E.grace=30;G.inT=-22}}}}
 E.near=1-smooth(10,48,d);
 // his whistle: loud when far, faint when near
 E.wh-=dt;if(E.wh<0&&!['porch','flee','grab'].includes(E.st)){E.wh=lerp(13,8,n/6)+Math.random()*5;const v=lerp(.06,1,smooth(12,130,d)),pn=panOf(E.x,E.z)*.7;whistle(v,pn);const side=pn<-.25?' to your left':pn>.25?' to your right':'';wcap(v>.62?'A loud whistle'+side:v>.27?'A whistle'+side:'The faintest whistle'+side);if(n==1&&!G.taught){G.taught=1;msg(v>.5?'That loud, he is still far off.':'That faint, he is close.',4)}}
 sil.visible=true;sil.position.set(E.x,gy(E.x,E.z)-.03,E.z);let dy=E.yaw-sil.rotation.y;dy=Math.atan2(Math.sin(dy),Math.cos(dy));sil.rotation.y+=dy*Math.min(1,dt*8);poseSil(sil,E.ph,E.v,E.st,U.t.value)}

// ---- dog
const D={x:PL.corral.x+7,z:PL.corral.z-8,b:0,ph:0};
function dogT(dt){let v=0;if(P.dog==2){const d=Math.hypot(P.x-D.x,P.z-D.z);if(d>70){[D.x,D.z]=[P.x+Math.sin(P.yaw)*9,P.z+Math.cos(P.yaw)*9]}if(d>3){v=Math.min(7,d*1.3);const q={x:D.x+(P.x-D.x)/d*v*dt,z:D.z+(P.z-D.z)/d*v*dt};collide(q,.25);D.x=q.x;D.z=q.z;D.yaw=Math.atan2(P.x-D.x,P.z-D.z)}
  D.b-=dt;if(G.phase=='night'&&D.b<0&&dist()<46&&E.st!='flee'){D.b=5+Math.random()*3;S.bark(panOf(D.x,D.z)*.6);wcap('Your dog barks: he is near');D.yaw=Math.atan2(E.x-D.x,E.z-D.z)}}
 dog.position.set(D.x,gy(D.x,D.z),D.z);dog.rotation.y=D.yaw||0;D.ph+=v*dt*4;dog.L.forEach((l,i)=>l.rotation.x=Math.sin(D.ph+(i%3?Math.PI:0))*clamp(v/4)*.7)}

// ---- player
const K={},joy={x:0,y:0};
function player(dt){const wet=H(P.x,P.z)<WATER-.1&&!onDeck(P.x,P.z);let mx=(K.d?1:0)-(K.a?1:0)+joy.x,mz=(K.w?1:0)-(K.s?1:0)+joy.y;const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l}
 const run=K.run&&P.st>1&&mz>.1&&!P.crouch&&!P.wind;if(P.st<=1)P.wind=1;if(P.st>22)P.wind=0;let v=P.crouch?1.9:run?6.5:3.7;if(wet)v*=.55;if(K.left)P.yaw+=dt*2;if(K.right)P.yaw-=dt*2;
 const s=Math.sin(P.yaw),c=Math.cos(P.yaw),q={x:P.x+(mx*c-mz*s)*v*dt,z:P.z+(-mx*s-mz*c)*v*dt};collide(q,.36);const rad=Math.hypot(q.x,q.z);if(rad>R){q.x*=R/rad;q.z*=R/rad;if(mT<=0)msg('The plain goes on forever that way. Your feet turn you back.',3)}
 const mv=Math.hypot(q.x-P.x,q.z-P.z);P.sp=lerp(P.sp,mv/Math.max(dt,.001),.3);P.x=q.x;P.z=q.z;let g=gy(P.x,P.z);if(inHome())g=PL.home.y+.07;if(inChap())g=PL.chapel.y+.07;P.y=lerp(P.y,Math.max(g,-1.5),Math.min(1,dt*14));P.h=lerp(P.h,P.crouch?.95:1.65,Math.min(1,dt*9));
 const ob=P.bob;P.bob+=mv*(run?1.5:1.9);if(Math.floor(ob/Math.PI)!=Math.floor(P.bob/Math.PI))S.step(wet?'water':onDeck(P.x,P.z)||inHome()?'wood':tallD(P.x,P.z)>.4?'grass':'dirt',P.crouch?.2:run?.8:.45);
 P.st=clamp(P.st+dt*(run?-13:P.sp<.5?15:9)*(P.fear>70&&!run?.6:1),0,100);P.whipT-=dt;
 if(P.lamp){P.oil-=dt*.42;if(P.oil<=0){if(P.flask){P.flask--;P.oil=60;msg('You refill the lantern.')}else{P.oil=0;P.lamp=0;msg('The lantern gutters out.')}}}
 const nt=G.phase=='night',sf=safe();P.fear+=dt*(nt?(sf?-9:(P.lamp?-1.5:.55)+E.near*6*(E.st=='flee'?0:1)*(hidden()?.35:1)-(P.dog==2?.7:0)):-6);if(G.day==5&&nt&&!sf&&!P.lamp)P.fear+=dt*.7;P.fear=clamp(P.fear,0,100);if(P.fear>=99){P.hp-=dt*1.8;G.cause='Your heart gave out in the dark.'}else if(sf||!nt)P.hp=Math.min(100,P.hp+dt*1.1);
 G.inT=inHome()?(G.inT||0)+dt:Math.min(0,G.inT||0);if(nt){const b=G.fire;G.fire=Math.max(0,G.fire-dt*.62);if(b>12&&G.fire<=12)msg(inHome()?'The fire is dying. Feed it.':'Smoke from the rancho is thinning.');if(b>0&&!G.fire)msg('The fire at the rancho is out.');if(G.candle>0){G.candle-=dt;if(G.candle<=0)msg('The candles are out. He can come in.')}}
 G.hb=(G.hb||0)-dt;const hb=Math.max(P.fear/100,E.near*(E.st=='flee'?0:1));if(nt&&hb>.38&&G.hb<0){G.hb=lerp(1.25,.5,hb);S.heart(hb)}
 for(const k in PL)if(!P.seen.includes(k)&&Math.hypot(P.x-PL[k].x,P.z-PL[k].z)<PL[k].r+4){P.seen.push(k);msg(PL[k].n,3)}
 if(P.hp<=0)die()}
let aim=null;
function look(){aim=null;let b=2.7;const t=(x,z,s,f,r=2.6)=>{const d=Math.hypot(x-P.x,z-P.z);if(d<r&&d<b&&(d<.8||facing(x,z)>.45)){b=d;aim={s,f}}};
 for(const i of items)t(i.x,i.z,NAME[i.k],()=>take(i));const h=PL.home,c=PL.chapel,g=PL.grave;
 if(inHome()){t(h.x-3,h.z-1.9,P.wood?'Put wood on the fire':'The fire needs wood',()=>{if(!P.wood)return msg('You have no firewood.');P.wood--;G.fire=Math.min(120,G.fire+42);S.fire();S.bone(.3);msg('The fire climbs.',2)});if(G.phase=='day')t(h.x+2.6,h.z-2.1,'Rest until nightfall',()=>{G.t=Math.max(G.t,.985)});if(E.st=='porch'&&E.cnt){const d=Math.hypot(P.x-h.x,P.z-h.z-3);if(d<2.6)aim={s:K.e?'Listening…':'Hold to listen',f(){}}}}
 if(inChap())t(c.x,c.z-3,'Light the candles',()=>{if(G.phase=='day')return msg('Save them for the night.');if(G.candleUsed)return msg('They have burned down for tonight.');G.candleUsed=1;G.candle=45;S.bell();msg('The candles hold him at the door, for now.')},2.9);
 if(P.dog<2)t(D.x,D.z,P.food?'Feed the dog':'A hungry dog. It wants food',()=>{if(!P.food)return msg('It sniffs your empty hands.');P.food--;P.dog=2;S.bark();msg('The dog follows you. It will bark when he is truly near.')});
 t(g.x,g.z+.6,P.bones.length>=6?'Lay the bones to rest':`The father’s grave: ${P.bones.length} of 6 bones`,()=>{P.bones.length>=6?ending(1):msg('It is not time yet. The grave is waiting for all six.')},3)}
const CAP={chili:6,wood:6,flask:4,food:4};
function take(i){const k=i.k;if(CAP[k]&&P[k]>=CAP[k])return msg('You can’t carry more of that.',2);if(k=='chili')P.chili=Math.min(6,P.chili+2);else if(k=='wood')P.wood=Math.min(6,P.wood+2);else if(k=='flask'||k=='food')P[k]++;else if(k=='whip'){P.whip=1;msg('His grandfather’s whip. R to crack it when he is close.')}else if(k=='note'){P.notes.push(i.ref);note(i.ref)}else if(k=='bone'){P.bones.push(i.ref);S.bone();E.grace=Math.min(E.grace,0);msg(P.bones.length==6?'All six. Take them to the father’s grave.':`${P.bones.length} of 6 bones. The sack on his back feels lighter, and he knows it.`,5)}S.pick();rmItem(i)}
function act(k){if(G.mode!='play')return;if(k=='e'&&aim)aim.f();if(k=='c')P.crouch=!P.crouch;if(k=='f'){if(P.oil<=0&&P.flask){P.flask--;P.oil=60}if(P.oil>0){P.lamp=!P.lamp;S.lamp()}else msg('No oil left.')}
 if(k=='g'){if(!P.food)return msg('Nothing to eat.',2);if(P.hp>97&&P.st>95)return msg('You are not hungry.',2);P.food--;P.hp=Math.min(100,P.hp+32);P.st=100;S.eat()}
 if(k=='q'){if(!P.chili)return msg('No chilies left.',2);P.chili--;S.throw();const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),on=E.st!='off',d=dist(),h=on&&d<15&&(facing(E.x,E.z)>.8||d<4)&&E.st!='porch'?d:7;puff(P.x+fx*h,P.y+1.5,P.z+fz*h);if(h==d)repel('The chili burns him. He folds up and runs.')}
 if(k=='r'){if(!P.whip)return msg('You have no whip. They say one hangs in the sugar mill.',3);if(P.whipT>0)return msg('Your arm is still numb.',1.5);P.whipT=22;P.st=Math.max(0,P.st-30);S.whip();G.shake=.25;if(E.st!='off'&&E.st!='porch'&&dist()<9&&(facing(E.x,E.z)>.5||dist()<3))repel('He remembers that sound. He runs.')}
 if(k=='m')openMap()}

// ---- flow
const ser=()=>({day:G.day,P:{...P,x:.5,z:7.1,lamp:0,crouch:0,pitch:0,yaw:Math.PI-.42}});
function save(){store.set(KEY,ser())}
function startDay(){G.phase='day';G.t=0;envAt=-99;G.fire=60;G.candle=0;G.candleUsed=0;P.dogWard=1;goto('off');stock();save();const n=NIGHTS[G.day-1];msg(`Day ${G.day}. ${n.say}`,9);hudInv()}
function startNight(){G.phase='night';G.t=0;envAt=-99;goto('off');placeBones();S.bell();msg(`Night ${G.day}: ${NIGHTS[G.day-1].name}. Live until 5 AM.`,6);G.inT=0}
function dawn(){S.rooster();if(G.day>=6)return ending(0);G.day++;P.fear=0;fade(()=>{startDay()})}
let fT=0,fF=null;function fade(f){$('black').style.opacity=1;fT=.7;fF=f}
function die(){if(G.mode=='dead')return;G.mode='dead';unlock();setTimeout(()=>{$('endT').textContent='He has your bones now';$('endP').textContent=`${G.cause||'El Silbón caught you on the open plain.'} You fell on night ${G.day} of 6, with ${P.bones.length} of the father’s bones. You can start again from that afternoon.`;$('bEnd').textContent='Try the night again';$('bEnd').onclick=()=>load();show('end')},900)}
function ending(good){G.mode='won';unlock();store.del(KEY);S.bell();$('endT').textContent=good?'The sack is empty':'Six dawns';$('endP').textContent=good?'You lay the last bone down and the crickets start again. At the edge of the graveyard a very tall man takes off his hat. He whistles seven notes, and for the first time they end on the note where they began. Then there is only grass.':`You lived. The rooster calls and the plain turns gold. Far away, very loud, someone whistles, still carrying his sack. You found ${P.bones.length} of 6 bones. Bury all six to set him down for good.`;$('bEnd').textContent='Play again';$('bEnd').onclick=()=>newGame();setTimeout(()=>show('end'),good?1200:600)}
const FRESH=JSON.stringify(P);
function reset(o){Object.assign(P,JSON.parse(FRESH),o);G.shake=0;G.cause='';D.x=PL.corral.x+7;D.z=PL.corral.z-8;if(P.dog==2){D.x=2;D.z=8}P.y=gy(0,3);fF=null;fT=0;$('black').style.opacity=0}
function begin(){show();$('hud').hidden=false;$('black').style.opacity=0;$('hurt').style.opacity=0;G.mode='play';sfr=0;startDay();lock()}
function newGame(){initAudio();store.del(KEY);G.day=1;G.taught=0;reset({});begin()}
function load(){initAudio();const s=store.get(KEY);if(!s)return newGame();G.day=clamp(s.day|0,1,6);reset(s.P);begin()}
function toTitle(){G.mode='title';unlock();$('hud').hidden=true;$('hurt').style.opacity=0;$('black').style.opacity=0;$('bCont').hidden=!store.get(KEY);G.day=1;G.phase='night';G.t=.05;P.lamp=0;envAt=-99;sfr=0;show('title');P.x=TV.x;P.z=TV.z}
const panels=['title','how','pause','read','end','map'];let back='';
function show(id){for(const p of panels)$(p).hidden=p!=id}
function pause(){if(G.mode!='play')return;G.mode='pause';unlock();show('pause')}
function resume(){show();G.mode='play';lock()}
function note(k){G.mode='pause';unlock();$('noteT').textContent=NOTES[k][0];$('note').textContent=NOTES[k][1];show('read')}
function openMap(){G.mode='pause';unlock();show('map');const c=$('mapc'),x=c.getContext('2d'),w=900,f=w/(R*2+50),X=v=>w/2+v*f;x.imageSmoothingEnabled=true;x.drawImage(mapImg,0,0,w,w);x.strokeStyle='#3a4f4c';x.lineWidth=2.5;for(const e of[-11,11]){x.beginPath();for(let z=-330;z<=330;z+=8)x.lineTo(X(riverX(z)+e+(n3(z*.09,e,1)-.5)*3),X(z));x.stroke()}x.strokeStyle='#6a4526';x.lineWidth=11;x.lineWidth=4;x.setLineDash([12,8]);for(const[[a,b],[c,d]]of ROADS){x.beginPath();x.moveTo(X(a),X(b));x.lineTo(X(c),X(d));x.stroke()}x.setLineDash([]);x.lineWidth=11;for(const b of BR){x.beginPath();x.moveTo(X(riverX(b)-14),X(b));x.lineTo(X(riverX(b)+14),X(b));x.stroke()}
 x.textAlign='center';for(const k in PL){const p=PL[k],s=P.seen.includes(k);x.fillStyle='#2a1a10';x.beginPath();x.arc(X(p.x),X(p.z),s?9:6,0,TAU);x.fill();x.font='30px Piedra, Impact, fantasy';x.lineWidth=6;x.strokeStyle='#ecdfbd';const t=s?p.n:'?';const lx=clamp(X(p.x),90,w-90),ly=X(p.z)-(NIGHTS.some((n,i)=>i<G.day&&n.at==k&&!P.bones.includes(i))?34:18);x.strokeText(t,lx,ly);x.fillText(t,lx,ly)}
 for(let i=0;i<G.day;i++)if(!P.bones.includes(i)){const p=PL[NIGHTS[i].at];x.strokeStyle='#c22a16';x.lineWidth=6;x.beginPath();x.arc(X(p.x),X(p.z),24,0,TAU);x.stroke()}
 x.save();x.translate(X(P.x),X(P.z));x.rotate(-P.yaw);x.fillStyle='#c22a16';x.strokeStyle='#fff3d6';x.lineWidth=3;x.beginPath();x.moveTo(0,-19);x.lineTo(12,13);x.lineTo(0,6);x.lineTo(-12,13);x.closePath();x.fill();x.stroke();x.restore()}

// ---- HUD
const invK=()=>[['chili',P.chili,'Chilies','Q'],['wood',P.wood,'Firewood',''],['flask',P.flask,'Oil','F'],['food',P.food,'Arepas','G'],['bones',P.bones.length+'/6','Bones',''],...(P.whip?[['whip',P.whipT>0?Math.ceil(P.whipT):'Ready','Whip','R']]:[])];let invS='';
const touch=matchMedia('(pointer:coarse)').matches;
function hudInv(){const s=invK().map(a=>`<span class="${a[1]===0?'z':''}"><b>${a[1]}</b>${a[2]}${a[3]&&!touch?' ('+a[3]+')':''}</span>`).join('');if(s!=invS)$('inv').innerHTML=invS=s}
function target(){if(P.bones.length>=6)return'grave';for(let i=0;i<G.day;i++)if(!P.bones.includes(i))return NIGHTS[i].at;return'home'}
let hT=0;const CS=[];for(const[n,a]of[['N',0],['NE',45],['E',90],['SE',135],['S',180],['SW',225],['W',270],['NW',315]]){const e=document.createElement('span');e.textContent=n;$('comp').append(e);CS.push([e,a])}const pin=document.createElement('span');pin.className='p';$('comp').append(pin);
const set=(i,s)=>{const e=$(i);if(e.textContent!==s)e.textContent=s};
function hud(dt){const yd=-P.yaw*180/Math.PI,place=(e,a)=>{let d=((a-yd)%360+540)%360-180;e.style.left=50+d/1.3+'%';e.style.display=Math.abs(d)<75?'':'none'};for(const[e,a]of CS)place(e,a);const T=target(),p=PL[T],an=Math.atan2(p.x-P.x,-(p.z-P.z))*180/Math.PI,dd=Math.hypot(p.x-P.x,p.z-P.z);place(pin,an);
 mT-=dt;if(mT<=0)$('msg').style.opacity=0;wT-=dt;if(wT<=0)$('whc').style.opacity=0;$('hurt').style.opacity=Math.max(0,+$('hurt').style.opacity-dt*.6)||0;$('vig').style.opacity=.55+P.fear/170;
 if((hT-=dt)>0)return;hT=.12;pin.textContent=`${p.n} ${Math.round(dd)} m`;const h=G.phase=='day'?16+G.t*4:(20+G.t*9)%24,hh=Math.floor(h),mm=Math.floor((h-hh)*6)*10;set('ckN',`${G.phase=='day'?'Day':'Night'} ${G.day} of 6`);set('ckT',`${hh%12||12}:${String(mm).padStart(2,'0')} ${hh<12?'AM':'PM'}`);
 set('obj',P.bones.length>=6?'Lay the bones on the father’s grave':T=='home'?'Live until dawn':(G.phase=='day'?'Gather supplies. After dark, find the bone: ':'Find the bone: ')+p.n);
 $('bH').style.setProperty('--v',P.hp);$('bS').style.setProperty('--v',P.st);$('bF').style.setProperty('--v',P.fear);$('bL').style.setProperty('--v',P.oil);$('hid').hidden=!hidden();
 set('pr',aim?(touch?'':'E  ')+aim.s:'');hudInv()}

// ---- cameras
const _hv=new V3();
function cams(dt){const m=G.mode;if(m=='title'||m=='load'){const mo=SK.moon.value,a=Math.atan2(mo.x,mo.z),t=U.t.value,w=innerWidth/innerHeight,off=w>1?.42:0;SK.ms.value=.15;cam.position.set(TV.x,gy(TV.x,TV.z)+1.2+Math.sin(t*.3)*.04,TV.z);cam.rotation.set(w>1?.2:.42,a+Math.PI+off+Math.sin(t*.11)*.012,0,'YXZ');P.x=TV.x;P.z=TV.z;P.y=gy(P.x,P.z);
   const d=6.7;sil.visible=true;const sx=TV.x+Math.sin(a)*d,sz=TV.z+Math.cos(a)*d;sil.position.set(sx,gy(sx,sz)-.05,sz);sil.rotation.y=a+Math.PI+.62;poseSil(sil,.6,.9,'watch',t,.3);G.wt=(G.wt??3)-dt;if(G.wt<0){G.wt=15;whistle(.4,.3)}return}
 const k=G.shake*Math.random(),b=clamp(P.sp/3);cam.position.set(P.x+Math.cos(P.bob)*.016*b*Math.cos(P.yaw),P.y+P.h+Math.sin(P.bob*2)*.026*b+Math.sin(U.t.value*1.3)*.004,P.z-Math.cos(P.bob)*.016*b*Math.sin(P.yaw));cam.rotation.set(P.pitch+k*.1+Math.sin(U.t.value*.9)*.0016,P.yaw+(Math.random()-.5)*G.shake*.08,Math.sin(P.bob)*.0035*P.sp,'YXZ');G.shake=Math.max(0,G.shake-dt)}
// hand and lantern: weight, sway and a pendulum that keeps swinging after you stop
const HS={x:0,vx:0,z:0,vz:0,yaw:0,pit:0,up:0,py:null};
function handFrame(dt){hand.visible=G.mode!='title'&&G.mode!='load';if(!hand.visible)return;const t=U.t.value,on=P.lamp?1:0,b=clamp(P.sp/3);HS.py??=P.yaw;let dy=P.yaw-HS.py;dy=Math.atan2(Math.sin(dy),Math.cos(dy));HS.py=P.yaw;const wy=clamp(dy/Math.max(dt,.004)*.02,-.12,.12);HS.yaw=lerp(HS.yaw,wy,Math.min(1,dt*7));HS.up=lerp(HS.up,on,Math.min(1,dt*5));
 const ax=-HS.z*38-HS.vz*3.2+Math.sin(P.bob)*b*3.4+dy/Math.max(dt,.004)*.5,az=-HS.x*38-HS.vx*3.2+Math.sin(P.bob*2)*b*2.4;HS.vz+=ax*dt;HS.z=clamp(HS.z+HS.vz*dt,-.5,.5);HS.vx+=az*dt;HS.x=clamp(HS.x+HS.vx*dt,-.5,.5);
 const run=P.sp>5?1:0;hand.position.set(.245*Math.min(1,cam.aspect/1.05)+HS.yaw*.35+Math.cos(P.bob)*.011*b,-.355-(1-HS.up)*.15+Math.sin(P.bob*2)*.011*b+Math.sin(t*1.2)*.003-run*.03,-.52+run*.03);hand.rotation.set(-P.pitch*.32+Math.sin(t*.8)*.006,.1+HS.yaw*.5,-.03+HS.yaw*.3);hand.lg.rotation.set(HS.x+P.pitch*.32,0,HS.z+.03);hand.fl.visible=!!P.lamp;GLASS.uniforms.on.value=lerp(GLASS.uniforms.on.value,on,Math.min(1,dt*12))}
function grab(dt){G.ct+=dt;const t=G.ct,a=P.yaw,fx=-Math.sin(a),fz=-Math.cos(a);sil.visible=true;sil.rotation.y=Math.atan2(-fx,-fz);poseSil(sil,0,0,'grab',U.t.value,G.ct<=dt*1.5?1:.35);sil.position.set(0,0,0);sil.updateMatrixWorld(true);sil.J.head.getWorldPosition(_hv);const d=lerp(1.25,.4,smooth(0,.55,t)),ex=P.x,ey=P.y+P.h,ez=P.z;sil.position.set(ex+fx*d-_hv.x,ey+.0+(1-smooth(0,.4,t))*.25-_hv.y,ez+fz*d-_hv.z);E.x=sil.position.x;E.z=sil.position.z;P.pitch=lerp(P.pitch,.06,.2);G.shake=.55*(1-smooth(.2,1.4,t))+.12;$('hurt').style.opacity=lerp(.2,.9,smooth(.4,1.3,t));
 if(t>1.45&&!G.hitd){G.hitd=1;$('black').style.opacity=1}if(t>2.1){G.hitd=0;P.hp-=[38,50,67][opt.diff];G.cause='';P.pitch=0;P.st=100;P.fear=Math.min(P.fear,60);if(P.hp<=0){sil.visible=false;die();return}const q=ring(18,26),c={x:q[0],z:q[1]};if(H(c.x,c.z)>0){collide(c,.5);P.x=c.x;P.z=c.z;P.y=gy(c.x,c.z)}[E.x,E.z]=ring(110,150);goto('roam');E.grace=20;G.mode='play';$('black').style.opacity=0;msg('You wake in the grass. He left you something to carry. Eat, and keep moving.',6)}}
// ---- loop
function step(dt){U.t.value+=dt;const m=G.mode;if(m=='pause'||m=='load')return;
 if(m=='play'){G.time+=dt;G.t+=dt/(G.phase=='day'?100:165+G.day*11);player(dt);if(G.mode=='play'){brain(dt);dogT(dt);look();hud(dt)}if(G.t>=1&&G.mode=='play'&&!fF)G.phase=='day'?startNight():dawn();if(G.phase=='night')G.t=Math.min(G.t,1)}
 else if(m=='caught')grab(dt);
 if(fF&&(fT-=dt)<0){const f=fF;fF=null;f();$('black').style.opacity=0}
 laid.forEach((b,i)=>b.visible=E.st=='porch'&&i<E.cnt);
 for(const i of items){if(i.k=='bone'){i.m.position.y=gy(i.x,i.z)+.06+Math.max(0,Math.sin(U.t.value*1.4))*.05;i.m.rotation.y+=dt*.12}i.m.visible=Math.abs(i.x-P.x)+Math.abs(i.z-P.z)<95}
 envi(dt);cams(dt);handFrame(dt);cam.updateMatrixWorld();look3(dt);updGrass(cam.position.x,cam.position.z);updFlora(cam.position.x,cam.position.z);
 if(AC){const t=AC.currentTime,n=G.phase=='night'||m=='title';windG.gain.setTargetAtTime([.05,.04,.24,.16,.05,.08][G.day-1]*(.7+.5*Math.sin(U.t.value*.4)),t,.5);rainG.gain.setTargetAtTime(storming?(inHome()?.05:.13):0,t,.5);crickG.gain.setTargetAtTime(n&&!storming?(E.near>.42&&m!='title'?0:.9):.15,t,.25)}}
// Smoothness guard: if frames are slow, lower resolution first, then detail. If the screen itself is
// capped (30 Hz, battery saver) and lowering changes nothing, put everything back and leave it alone.
let last=0,slow=.016,seenF=0,seenT=0,lowT=0,hiT=0,scl=1,tried=null,noHelp=0,guard=1;
function frame(n){requestAnimationFrame(frame);const raw=(n-last)/1000||.016,dt=Math.min(.05,raw);last=n;if(window.HOLD||G.mode=='lost')return;step(dt);if(G.mode!='pause'||n%500<20)draw();
 if(!guard||raw>1.5||document.hidden||G.mode=='pause'){seenF=seenT=0;return}seenF++;seenT+=raw;if(seenF<4||seenF<40&&seenT<1.5){slow=raw;return}slow=lerp(slow,Math.min(raw,.5),1-Math.exp(-raw/.35));
 if(slow>.0235){lowT+=raw;hiT=0;if(lowT>1.5){lowT=0;const capped=[.025,.0333,.05].some(c=>Math.abs(slow-c)<c*.05);if(tried&&capped&&slow>tried.t*.95){if(++noHelp>1){guard=0;scl=1;gfx=tried.g;quality();return}}else noHelp=0;
   const low=opt.gq<0&&gfx>0;tried={t:slow,g:noHelp?tried.g:gfx};seenF=seenT=0;if(low&&(slow>.055||scl<=.74)){gfx=Math.max(0,gfx-(slow>.11?2:1));scl=1;quality();if(G.mode=='play')msg('Graphics set to '+Q.n+' to keep the game smooth.',3)}else if(scl>.6){scl=Math.max(.55,scl-.15);applyScale()}}}
 else{lowT=0;if(slow<.0178&&scl<1){hiT+=raw;if(hiT>10){hiT=0;tried=null;scl=Math.min(1,scl+.15);applyScale();seenF=seenT=0}}else hiT=0}}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(G.mode=='lost')return;G.mode='lost';unlock();$('endT').textContent='The picture went out';$('endP').textContent='Your browser reset its graphics. Reload to go on from this afternoon. If it happens again, choose lower graphics in the pause menu.';$('bEnd').textContent='Reload';$('bEnd').onclick=()=>location.reload();$('bEndQ').hidden=true;show('end')});
function guessTier(){if(touch)return 1;try{const gl=ren.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info'),s=e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'';if(/swiftshader|llvmpipe|basic render/i.test(s))return 0;if(/RTX|Radeon (RX|Pro)|GTX 1|GTX 9[678]|Apple|Quadro|Arc/i.test(s))return 2;if(/Intel|Iris|UHD|Graphics|Vega|GeForce|Radeon|Mali|Adreno/i.test(s))return 1}catch{}return 2}
function applyScale(){ren.setPixelRatio(Math.min(devicePixelRatio||1,Q.pr)*(gfx?1:.9)*scl);size()}
function quality(){Q=TIER[gfx];Q.lod=[.6,.8,1,1.3][gfx];[[sun,Q.s0],[sun2,Q.s1],[lamp,Q.ls]].forEach(([l,s])=>{if(l.shadow.mapSize.x!=s){l.shadow.mapSize.set(s,s);l.shadow.map?.dispose();l.shadow.map=null}});lamp.castShadow=gfx>0;for(const m of PBR){if(m.alphaTest>0)m.alphaToCoverage=Q.aa>0;m.needsUpdate=true}sfr=0;$('bQual').textContent='Graphics: '+(opt.gq<0?'Auto ('+Q.n+')':Q.n);applyScale();if(flora.length)updFlora(cam.position.x,cam.position.z,1)}
function size(){const w=innerWidth,h=innerHeight;ren.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?80:68;cam.updateProjectionMatrix();resizeGfx()}
function applyOpt(){vol=opt.vol/100;if(AC)OUT.gain.value=vol;PU.toneMappingExposure.value=opt.gam/120;$('bDiff').textContent='Difficulty: '+DIFF[opt.diff];store.set(OPT,opt)}

// ---- input
let locked=false,drag=null;
function lock(){if(touch)return;try{const p=canvas.requestPointerLock?.();p?.catch?.(()=>{})}catch{}setTimeout(()=>{if(!locked&&G.mode=='play'&&!G.dragTip){G.dragTip=1;msg('Click to capture the mouse, or hold the button and drag to look.',5)}},1500)}
function unlock(){for(const k in K)K[k]=0;joy.x=joy.y=0;try{document.exitPointerLock?.()}catch{}}
document.addEventListener('pointerlockchange',()=>{const w=locked;locked=document.pointerLockElement==canvas;if(w&&!locked&&G.mode=='play')pause()});
const turn=(x,y,s=1)=>{const k=.0022*opt.sens/100*s;P.yaw-=x*k;P.pitch=clamp(P.pitch-y*k,-1.35,1.35)};
addEventListener('mousemove',e=>{if(G.mode=='play'&&!touch&&(locked||e.buttons))turn(e.movementX,e.movementY)});
canvas.addEventListener('pointerdown',e=>{if(G.mode!='play')return;if(e.pointerType=='mouse'){if(!locked)lock();return}drag={id:e.pointerId,x:e.clientX,y:e.clientY}});
addEventListener('pointermove',e=>{if(drag&&e.pointerId==drag.id&&G.mode=='play'){turn(e.clientX-drag.x,e.clientY-drag.y,2.6);drag.x=e.clientX;drag.y=e.clientY}});for(const v of['pointerup','pointercancel'])addEventListener(v,e=>{if(drag&&e.pointerId==drag.id)drag=null});
const KM={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ArrowUp:'w',ArrowDown:'s',ArrowLeft:'left',ArrowRight:'right',ShiftLeft:'run',ShiftRight:'run',KeyE:'e',KeyC:'c',KeyF:'f',KeyQ:'q',KeyR:'r',KeyG:'g',KeyM:'m'};
addEventListener('keydown',e=>{if(e.code=='Escape'||e.code=='KeyP'){if(G.mode=='play')pause();else if(G.mode=='pause')resume();return}if(e.code=='KeyM'&&!$('map').hidden)return resume();const k=KM[e.code];if(!k||G.mode!='play')return;e.preventDefault();if(!e.repeat)act(k);K[k]=1});
addEventListener('keyup',e=>{const k=KM[e.code];if(k)K[k]=0});addEventListener('blur',()=>{if(G.mode=='play')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&G.mode=='play')pause()});addEventListener('resize',size);
if(touch){$('cap').style.bottom='58%';$('touch').hidden=false;$('kd').hidden=true;$('touch').querySelectorAll('button').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();const k=b.dataset.k;if(k=='p')return pause();if(k=='run'){K.run=!K.run;b.style.background=K.run?'#e0412b':'';return}K[k]=1;act(k)};b.onpointerup=b.onpointercancel=()=>{if(b.dataset.k!='run')K[b.dataset.k]=0}});
 const s=$('stick'),n=s.firstElementChild;s.style.pointerEvents='auto';s.style.touchAction='none';const mv=e=>{const r=s.getBoundingClientRect();let x=(e.clientX-r.left-55)/45,y=(e.clientY-r.top-55)/45;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}joy.x=x;joy.y=-y;n.style.transform=`translate(${x*35}px,${y*35}px)`};s.onpointerdown=e=>{s.setPointerCapture(e.pointerId);mv(e)};s.onpointermove=e=>{if(s.hasPointerCapture(e.pointerId))mv(e)};s.onpointerup=s.onpointercancel=()=>{joy.x=joy.y=0;n.style.transform=''}}
$('bNew').onclick=newGame;$('bCont').onclick=load;$('bHow').onclick=()=>{back='title';show('how')};$('bHow2').onclick=()=>{back='pause';show('how')};$('bHowX').onclick=()=>show(back);$('bRes').onclick=$('bRead').onclick=$('bMap').onclick=resume;$('bQuit').onclick=$('bEndQ').onclick=toTitle;$('bDiff').onclick=()=>{opt.diff=(opt.diff+1)%3;applyOpt()};$('bQual').onclick=()=>{opt.gq=opt.gq>=3?-1:opt.gq+1;gfx=opt.gq<0?guessTier():opt.gq;scl=1;guard=1;tried=null;noHelp=0;store.set(OPT,opt);quality();draw()};
for(const[i,k]of[['sSens','sens'],['sVol','vol'],['sGam','gam']]){$(i).value=opt[k];$(i).oninput=e=>{opt[k]=+e.target.value;applyOpt()}}

// ---- boot in steps, so the bar moves
let steps=0;const boot=[()=>{gfx=opt.gq<0?guessTier():clamp(opt.gq|0,0,3);if(window.TIERX!=null)gfx=TIERX;Q=TIER[gfx];noiseTex();SU.tN.value=SK.tN.value=tNoise;bakeInit(window.TEXX||(touch?512:Q.tex))},bakeCompile,...LAYER.map((_,i)=>()=>bakeLayer(i)),()=>{bakeDone();SU.tA.value=texA.texture;SU.tB.value=texB.texture},...gjobs,plantTrees,...splatJobs,()=>{buildGround();buildWater()},()=>buildAtlas(gfx&&!touch?2048:1024),buildGrass,()=>boot.push(...floraJobs(),...placeJobs(),
 ()=>{sil=buildSil();const p=PL.home;seed=77;for(let i=0;i<9;i++){const k=new Kit(),a=rr(0,TAU);if(i==4)skullG(k,1);else boneK(k,[-.16,.025,0],[.16,.03,rr(-.03,.03)],rr(.014,.022));const m=new THREE.Mesh(k.geo(),SOLID);m.position.set(p.x+.4+(i-4)*.17+rr(-.04,.04),gy(p.x+.4,p.z+5.75)+.01+(i==4?.1:0),p.z+5.72+rr(-.12,.12));m.rotation.y=i==4?Math.PI:1.3+rr(-.4,.4);m.castShadow=m.receiveShadow=true;m.visible=false;scene.add(m);laid.push(m)}},()=>{dog=buildDog();boneM=patchSurf(new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,emissive:0x7fd8a0,emissiveIntensity:.3}),{key:'bone'})},()=>{hand=buildHand();const g=new THREE.Group(),m=glassM(),k=GLASS;GLASS=m;const q=globe(g,0,0,0,1.2);GLASS=k;g.position.set(PL.home.x-1,PL.home.y+1.85,PL.home.z+5.45);scene.add(g);porch={g:q,m}},itemGeo,()=>{buildRain();paintMap();quality();applyOpt()},
 // set out one of everything, compile all shaders in parallel, then draw once so nothing stutters later
 ()=>{G.day=4;G.phase='night';G.t=.3;P.lamp=1;P.y=gy(P.x,P.z);warm=['chili','wood','flask'].map(k=>addItem(k,TV.x+1,TV.z-2));warm.push(addItem('bone',TV.x-1,TV.z-2,undefined,0));cams(.01);sil.visible=true;G.mode='caught';envi(.01);skyEnv(1);handFrame(.01);cam.updateMatrixWorld();look3(.01);updGrass(TV.x,TV.z);updFlora(TV.x,TV.z,1);
  const ps=new THREE.Scene();for(const m of[aoP,aoBl,compM,volP,volBl,downM,upM,gradeM,fxM])if(m){const q=new THREE.Mesh(fsQ.geometry,m);q.frustumCulled=false;ps.add(q)}ren.setRenderTarget(hdr2);const a=ren.compileAsync(ps,fsC);ren.setRenderTarget(hdr);cam.layers.enableAll();const b=ren.compileAsync(scene,cam);cam.layers.set(0);return Promise.race([Promise.all([a,b]),new Promise(r=>setTimeout(r,20000))])},
 ()=>{draw();warm.forEach(rmItem);P.lamp=0;G.mode='load';G.flash=0;U.wet.value=0;sfr=0})];let warm=[];
const LT=['Mixing earth, bark and plaster…','Shaping the plain…','Growing the trees and grass…','Building the rancho…','He is getting dressed…','Lighting the lamps…'];
(function next(){if(steps<boot.length){const j=boot[steps++],f=steps/Math.max(boot.length,82);$('load').lastElementChild.style.width=Math.round(f*100)+'%';$('loadT').textContent=LT[Math.min(5,f*6|0)];setTimeout(()=>Promise.resolve(j()).then(()=>setTimeout(next,0)),0)}else{$('load').hidden=true;$('menu').hidden=false;envAt=-99;toTitle();requestAnimationFrame(frame)}})();
