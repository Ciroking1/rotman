// Realistic 3D bathroom visualizer for showers and mirrors (three.js r160, local copy in ./lib).
import * as THREE from 'three';
import {OrbitControls} from './lib/OrbitControls.js';
import {RoomEnvironment} from './lib/RoomEnvironment.js';
import {Reflector} from './lib/Reflector.js';
import {RectAreaLightUniformsLib} from './lib/RectAreaLightUniformsLib.js';

const R=300,RH=250,DZ=380;                       // room in cm: width, height, depth (back wall)
const V=(x,y,z)=>new THREE.Vector3(x/100,y/100,-z/100);   // cm, depth away from viewer -> three.js metres

// ---------- seeded random ----------
let seed=7;
const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

// ---------- procedural tile textures ----------
const ST={
  stone:{wall:{cols:4,rows:2,tw:60,th:120,px:256,base:[226,219,206],vary:.035,grout:[204,196,183],gw:4,noise:9,clouds:.07,rough:.42},
         floor:{cols:3,rows:3,tw:60,th:60,px:320,base:[196,186,169],vary:.05,grout:[170,160,142],gw:5,noise:10,clouds:.06,rough:.62}},
  concrete:{wall:{cols:2,rows:2,tw:100,th:100,px:512,base:[116,113,108],vary:.035,grout:[96,93,89],gw:3,noise:13,clouds:.16,rough:.78},
         floor:{cols:3,rows:3,tw:60,th:60,px:320,base:[80,77,73],vary:.04,grout:[62,60,57],gw:4,noise:10,clouds:.1,rough:.7}},
  marble:{wall:{cols:4,rows:2,tw:60,th:120,px:256,base:[243,241,237],vary:.012,grout:[222,217,209],gw:3,noise:5,clouds:.04,veins:1,rough:.16},
         floor:{cols:3,rows:3,tw:60,th:60,px:320,base:[220,214,204],vary:.025,grout:[198,191,179],gw:4,noise:6,clouds:.04,veins:1,rough:.3}},
  terra:{wall:{cols:10,rows:4,tw:10,th:30,px:100,base:[196,118,86],vary:.1,grout:[231,221,205],gw:4,noise:8,clouds:0,rough:.22,glaze:1},
         floor:{cols:3,rows:3,tw:60,th:60,px:320,base:[214,203,188],vary:.04,grout:[190,178,160],gw:5,noise:8,clouds:.05,rough:.58}}
};
const rgb=(c,d=0)=>`rgb(${c.map(v=>Math.max(0,Math.min(255,Math.round(v*(1+d))))).join(',')})`;
function tileTex(o,aniso){
  const tw=o.px,th=Math.round(o.px*o.th/o.tw),W=o.cols*tw,H=o.rows*th;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const bv=document.createElement('canvas');bv.width=W;bv.height=H;const b=bv.getContext('2d');
  g.fillStyle=rgb(o.grout);g.fillRect(0,0,W,H);b.fillStyle='#000';b.fillRect(0,0,W,H);
  const gw=o.gw/2;
  for(let j=0;j<o.rows;j++)for(let i=0;i<o.cols;i++){
    const d=(rnd()-.5)*2*o.vary,x=i*tw+gw,y=j*th+gw,w=tw-2*gw,h=th-2*gw;
    g.fillStyle=rgb(o.base,d);g.fillRect(x,y,w,h);
    if(o.glaze){const gr=g.createLinearGradient(x,y,x+w,y+h);gr.addColorStop(0,'rgba(255,255,255,.10)');gr.addColorStop(.5,'rgba(255,255,255,0)');gr.addColorStop(1,'rgba(0,0,0,.08)');g.fillStyle=gr;g.fillRect(x,y,w,h)}
    b.fillStyle='#fff';b.fillRect(x,y,w,h);
  }
  const wrap=f=>{for(const dx of [-W,0,W])for(const dy of [-H,0,H])f(dx,dy)};
  if(o.clouds){
    g.save();g.beginPath();for(let j=0;j<o.rows;j++)for(let i=0;i<o.cols;i++)g.rect(i*tw+gw,j*th+gw,tw-2*gw,th-2*gw);g.clip();
    for(let n=0;n<46;n++){const x=rnd()*W,y=rnd()*H,r=(.08+rnd()*.3)*Math.max(W,H),dark=rnd()<.5,a=o.clouds*(.4+rnd()*.6);
      wrap((dx,dy)=>{const gr=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r);gr.addColorStop(0,dark?`rgba(0,0,0,${a})`:`rgba(255,255,255,${a})`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x+dx-r,y+dy-r,2*r,2*r)})}
    g.restore();
  }
  if(o.veins){
    g.save();g.beginPath();for(let j=0;j<o.rows;j++)for(let i=0;i<o.cols;i++)g.rect(i*tw+gw,j*th+gw,tw-2*gw,th-2*gw);g.clip();
    for(let n=0;n<(o.vn||9);n++){const pts=[];let x=rnd()*W,y=0;const sx=(rnd()-.5)*W*(o.vs||.5);for(let k=0;k<7;k++){pts.push([x,y]);x+=sx/6+(rnd()-.5)*W*.12;y+=H/6}
      const lw=.6+rnd()*2.2,a=.12+rnd()*.28;
      wrap((dx,dy)=>{g.beginPath();g.moveTo(pts[0][0]+dx,pts[0][1]+dy);for(let k=1;k<pts.length-1;k++){const mx=(pts[k][0]+pts[k+1][0])/2,my=(pts[k][1]+pts[k+1][1])/2;g.quadraticCurveTo(pts[k][0]+dx,pts[k][1]+dy,mx+dx,my+dy)}
        g.strokeStyle=`rgba(${o.vc||'120,112,100'},${a*(o.va||1)})`;g.lineWidth=lw*(o.vw||1);g.shadowColor=`rgba(${o.vc||'120,112,100'},.5)`;g.shadowBlur=3;g.stroke()})}
    g.restore();
  }
  const im=g.getImageData(0,0,W,H),dt=im.data,nz=o.noise;
  for(let k=0;k<dt.length;k+=4){const v=(Math.random()-.5)*nz;dt[k]+=v;dt[k+1]+=v;dt[k+2]+=v}
  g.putImageData(im,0,0);
  const map=new THREE.CanvasTexture(cv),bump=new THREE.CanvasTexture(bv);
  for(const t of [map,bump]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso}
  map.colorSpace=THREE.SRGBColorSpace;
  return {map,bump,bw:o.cols*o.tw/100,bh:o.rows*o.th/100,rough:o.rough};
}
function planarUV(geo,bw,bh){
  const p=geo.attributes.position,n=geo.attributes.normal,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i),ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz);
    let u,v;
    if(ax>=ay&&ax>=az){u=nx>0?-z:z;v=y}else if(az>=ay){u=nz>0?x:-x;v=y}else{u=x;v=ny>0?-z:z}
    uv[i*2]=u/bw;uv[i*2+1]=v/bh;
  }
  geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));return geo;
}
function woodTex(aniso){
  const W=512,H=512,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  g.fillStyle='#b49b7c';g.fillRect(0,0,W,H);
  for(let i=0;i<140;i++){const x=rnd()*W,a=.04+rnd()*.09,w=1+rnd()*4;g.strokeStyle=rnd()<.5?`rgba(90,62,36,${a})`:`rgba(255,240,215,${a})`;g.lineWidth=w;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+(rnd()-.5)*30,H*.33,x+(rnd()-.5)*30,H*.66,x+(rnd()-.5)*20,H);g.stroke()}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;return t;
}

function sheenTex(base){
  const W=256,H=512,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  g.fillStyle=base;g.fillRect(0,0,W,H);
  g.save();g.filter='blur(10px)';
  for(const [x,w,a] of [[.18,.16,.55],[.5,.06,.4],[.72,.1,.3]]){g.fillStyle=`rgba(255,255,255,${a})`;g.beginPath();g.moveTo(W*x,H);g.lineTo(W*(x+w),H);g.lineTo(W*(x+w+.55),0);g.lineTo(W*(x+.55),0);g.closePath();g.fill()}
  g.restore();
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t;
}

// ---------- mirror outlines (cm, origin at bottom-left) ----------
export function shapePts(shape,w,h){
  const P=[];
  if(shape==='round'){for(let i=0;i<72;i++){const t=i/72*Math.PI*2;P.push([w/2+w/2*Math.cos(t),w/2+w/2*Math.sin(t)])}return P}
  if(shape==='oval'){for(let i=0;i<72;i++){const t=i/72*Math.PI*2;P.push([w/2+w/2*Math.cos(t),h/2+h/2*Math.sin(t)])}return P}
  if(shape==='arch'){const r=w/2,yc=Math.max(0,h-r);P.push([0,0],[w,0],[w,yc]);for(let i=1;i<36;i++){const t=i/36*Math.PI;P.push([w/2+r*Math.cos(t),yc+r*Math.sin(t)])}P.push([0,yc]);return P}
  if(shape==='soft'){const r=Math.min(w,h)*.14,c=[[w-r,r,-Math.PI/2],[w-r,h-r,0],[r,h-r,Math.PI/2],[r,r,Math.PI]];for(const [cx,cy,a0] of c)for(let i=0;i<=9;i++){const t=a0+i/9*Math.PI/2;P.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}return P}
  return [[0,0],[w,0],[w,h],[0,h]];
}

// ---------- engine ----------
let renderer,scene,camera,controls,env,room,dyn,styleNow='',mats,host,chips,labels=[],ready=false,S0=null,camKey='',lastS=null;

function mk(){
  renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.82;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();scene.background=new THREE.Color('#d9d4cc');
  const pm=new THREE.PMREMGenerator(renderer);env=pm.fromScene(new RoomEnvironment(renderer),.04).texture;scene.environment=env;pm.dispose();
  camera=new THREE.PerspectiveCamera(64,1000/760,.05,30);
  const an=renderer.capabilities.getMaxAnisotropy();
  const metal=(c,m,r)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r});
  const glassBase={metalness:0,transmission:1,ior:1.5,thickness:.008,specularIntensity:.55,envMapIntensity:.22,attenuationColor:new THREE.Color('#bfe3d9'),attenuationDistance:.45};
  const bandMap=(()=>{const c=document.createElement('canvas');c.width=4;c.height=128;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,4,128);g.fillStyle='#fff';g.fillRect(0,Math.round(128*.3),4,Math.round(128*.25));const t=new THREE.CanvasTexture(c);return t})();
  mats={
    fin:{chrome:metal('#eceef0',1,.1),black:metal('#1c1d1e',.45,.5),gold:metal('#caa46a',1,.3)},
    glass:{
      clear:new THREE.MeshPhysicalMaterial({map:sheenTex('#c9e6dd'),metalness:0,roughness:.02,transparent:true,opacity:.3,depthWrite:false,envMapIntensity:.9,specularIntensity:1}),
      frost:new THREE.MeshPhysicalMaterial({...glassBase,color:'#f6faf9',roughness:.5}),
      smoke:new THREE.MeshPhysicalMaterial({map:sheenTex('#2a3032'),metalness:0,roughness:.03,transparent:true,opacity:.55,depthWrite:false,envMapIntensity:.9,specularIntensity:1}),
      band:new THREE.MeshPhysicalMaterial({...glassBase,color:'#f2fbf8',roughness:.55,roughnessMap:bandMap})
    },
    ceramic:new THREE.MeshPhysicalMaterial({color:'#fbfaf7',roughness:.18,clearcoat:.5,clearcoatRoughness:.2}),
    plaster:new THREE.MeshStandardMaterial({color:'#f1eee9',roughness:.92}),
    counter:new THREE.MeshStandardMaterial({color:'#efece6',roughness:.35}),
    wood:new THREE.MeshStandardMaterial({map:woodTex(an),roughness:.62}),
    leaf:new THREE.MeshStandardMaterial({color:'#5d7150',roughness:.65,side:THREE.DoubleSide}),
    leaf2:new THREE.MeshStandardMaterial({color:'#74875f',roughness:.65,side:THREE.DoubleSide}),
    pot:new THREE.MeshStandardMaterial({color:'#cbbda7',roughness:.9}),
    soil:new THREE.MeshStandardMaterial({color:'#3b3129',roughness:1}),
    drain:metal('#8a8781',1,.35),
    lamp:new THREE.MeshStandardMaterial({color:'#fff',emissive:'#fff7ea',emissiveIntensity:3}),
    edge:metal('#dfe6e4',1,.08),
    line:new THREE.LineBasicMaterial({color:'#1a1b19'}),
    gedge:new THREE.LineBasicMaterial({color:'#6fa597',transparent:true,opacity:.9}),
    shadowGap:new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:.18,depthWrite:false}),
    aniso:an
  };
  const sun=new THREE.DirectionalLight('#fff3e3',2.3);sun.position.set(.6,2.45,-.6);sun.target.position.set(2.2,0,-3.3);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.1,far:8});sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;
  scene.add(sun,sun.target);
  const fill=new THREE.PointLight('#fff1dc',4,0,2);fill.position.set(2.2,2.3,-2.6);scene.add(fill);
  dyn=new THREE.Group();scene.add(dyn);
}

function buildRoom(style){
  if(room){scene.remove(room);room.traverse(o=>{if(o.geometry)o.geometry.dispose()});room.userData.dispose&&room.userData.dispose()}
  seed=style.length*977+13;
  const s=ST[style]||ST.stone,wt=tileTex(s.wall,mats.aniso),ft=tileTex(s.floor,mats.aniso);
  const wm=new THREE.MeshStandardMaterial({map:wt.map,bumpMap:wt.bump,bumpScale:1.2,roughness:wt.rough,envMapIntensity:.75});
  const fm=new THREE.MeshStandardMaterial({map:ft.map,bumpMap:ft.bump,bumpScale:1.5,roughness:ft.rough,envMapIntensity:.7});
  room=new THREE.Group();room.userData={wm,wt,dispose(){for(const t of [wt.map,wt.bump,ft.map,ft.bump])t.dispose();wm.dispose();fm.dispose()}};
  const plane=(w,h,rot,pos,mat,uv)=>{const g=new THREE.PlaneGeometry(w,h);rot(g);g.translate(...pos);if(uv)planarUV(g,uv.bw,uv.bh);const m=new THREE.Mesh(g,mat);m.receiveShadow=true;room.add(m);return m};
  const r=R/100,h=RH/100,d=DZ/100;
  plane(r,h,g=>g,[r/2,h/2,-d],wm,wt);
  plane(d,h,g=>g.rotateY(Math.PI/2),[0,h/2,-d/2],wm,wt);
  plane(d,h,g=>g.rotateY(-Math.PI/2),[r,h/2,-d/2],wm,wt);
  plane(r,h,g=>g.rotateY(Math.PI),[r/2,h/2,0],mats.plaster);
  plane(r,d,g=>g.rotateX(-Math.PI/2),[r/2,0,-d/2],fm,ft);
  plane(r,d,g=>g.rotateX(Math.PI/2),[r/2,h,-d/2],mats.plaster);
  for(const [x,z] of [[95,150],[205,250],[95,320]]){const g=new THREE.CircleGeometry(.045,32);g.rotateX(Math.PI/2);g.translate(x/100,h-.002,-z/100);room.add(new THREE.Mesh(g,mats.lamp))}
  scene.add(room);styleNow=style;
}

// ---------- geometry helpers (all in cm) ----------
function box(x0,x1,y0,y1,z0,z1,mat,o={}){
  const g=new THREE.BoxGeometry(Math.abs(x1-x0)/100,Math.abs(y1-y0)/100,Math.abs(z1-z0)/100);
  g.translate((x0+x1)/200,(y0+y1)/200,-(z0+z1)/200);if(o.uv)planarUV(g,o.uv.bw,o.uv.bh);
  const m=new THREE.Mesh(g,mat);m.castShadow=o.cast!==false;m.receiveShadow=true;dyn.add(m);return m;
}
function bar(a,b,r,mat){
  const A=V(...a),B=V(...b),dir=B.clone().sub(A),len=dir.length();
  const g=new THREE.CylinderGeometry(r/100,r/100,len,18);const m=new THREE.Mesh(g,mat);
  m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
  m.castShadow=true;dyn.add(m);return m;
}
function disc(c,r,t,mat,axis){
  const g=new THREE.CylinderGeometry(r/100,r/100,t/100,40);if(axis==='z')g.rotateX(Math.PI/2);
  const m=new THREE.Mesh(g,mat);m.position.copy(V(...c));m.castShadow=true;dyn.add(m);return m;
}
function edges(m){const e=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),mats.gedge);e.renderOrder=3;dyn.add(e)}
function pane(x0,x1,y0,y1,z,t,mat){const m=box(x0,x1,y0,y1,z-t/2,z+t/2,mat,{cast:false});m.renderOrder=2;edges(m);return m}
function paneX(x,y0,y1,z0,z1,t,mat){const m=box(x-t/2,x+t/2,y0,y1,z0,z1,mat,{cast:false});m.renderOrder=2;edges(m);return m}
function dimLine(a,b,text){
  const A=V(...a),B=V(...b),g=new THREE.BufferGeometry().setFromPoints([A,B]);dyn.add(new THREE.Line(g,mats.line));
  const d=B.clone().sub(A).normalize(),up=Math.abs(d.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0),n=new THREE.Vector3().crossVectors(d,up).normalize().multiplyScalar(.035);
  for(const P of [A,B]){const t=new THREE.BufferGeometry().setFromPoints([P.clone().add(n),P.clone().sub(n)]);dyn.add(new THREE.Line(t,mats.line))}
  labels.push({p:A.clone().add(B).multiplyScalar(.5),text});
}

function vanity(cx,w,S){
  const x0=cx-w/2,x1=cx+w/2,zf=DZ-46;
  box(x0,x1,48,80,zf,DZ-.5,mats.wood);
  box(x0-1,x1+1,80,83,zf-2,DZ-.5,mats.counter);
  const bg=new THREE.SphereGeometry(.17,40,20,0,Math.PI*2,Math.PI/2,Math.PI/2);bg.scale(1,.62,1);
  const bowl=new THREE.Mesh(bg,new THREE.MeshPhysicalMaterial({color:'#fbfaf7',roughness:.15,clearcoat:.5,side:THREE.DoubleSide}));
  bowl.position.copy(V(cx,83+10.5,DZ-25));bowl.castShadow=true;dyn.add(bowl);
  const f=mats.fin[S.fin]||mats.fin.black;
  bar([cx,83,DZ-6],[cx,112,DZ-6],1.1,f);bar([cx,111,DZ-6],[cx,111,DZ-18],1,f);
}
function mirror(cx,y0,w,h,shape,frame,S){
  const pts=shapePts(shape,w,h),sh=new THREE.Shape(pts.map(([x,y])=>new THREE.Vector2((x-w/2)/100,y/100)));
  const geo=new THREE.ShapeGeometry(sh,24);
  const pr=renderer.getPixelRatio(),host_w=(host&&host.clientWidth)||1000;
  const rf=new Reflector(geo,{clipBias:.003,textureWidth:Math.round(host_w*pr*.6),textureHeight:Math.round(host_w*pr*.6*h/w),color:0xc8d0cf});
  rf.position.copy(V(cx,y0,DZ-2.2));dyn.add(rf);
  const gap=new THREE.Mesh(new THREE.ShapeGeometry(sh,24),mats.shadowGap);gap.position.copy(V(cx+.6,y0-1.6,DZ-.3));gap.scale.set(1.01,1.01,1);dyn.add(gap);
  const fw=frame==='none'?.5:2.6,outer=shapePts(shape,w+fw*2,(shape==='round'?w:h)+fw*2);
  const os=new THREE.Shape(outer.map(([x,y])=>new THREE.Vector2((x-(w+fw*2)/2)/100,(y-fw)/100)));
  os.holes.push(new THREE.Path(pts.map(([x,y])=>new THREE.Vector2((x-w/2)/100,y/100))));
  const eg=new THREE.ExtrudeGeometry(os,{depth:(frame==='none'?.6:2.8)/100,bevelEnabled:frame!=='none',bevelThickness:.003,bevelSize:.003,bevelSegments:2,curveSegments:24});
  const fm=new THREE.Mesh(eg,frame==='none'?mats.edge:(mats.fin[frame]||mats.fin.black));fm.position.copy(V(cx,y0,DZ-.4));fm.castShadow=true;dyn.add(fm);
}
function plant(){
  const px=28,pz=DZ-80;
  const pot=new THREE.Mesh(new THREE.CylinderGeometry(.15,.115,.32,32),mats.pot);pot.position.copy(V(px,16,pz));pot.castShadow=pot.receiveShadow=true;dyn.add(pot);
  const soil=new THREE.Mesh(new THREE.CircleGeometry(.14,24).rotateX(-Math.PI/2),mats.soil);soil.position.copy(V(px,30.5,pz));dyn.add(soil);
  const lf=new THREE.Shape();lf.moveTo(0,0);lf.bezierCurveTo(.05,.18,.045,.42,0,.62);lf.bezierCurveTo(-.045,.42,-.05,.18,0,0);
  const lg=new THREE.ShapeGeometry(lf,12);
  for(let i=0;i<9;i++){const m=new THREE.Mesh(lg,i%2?mats.leaf:mats.leaf2);m.position.copy(V(px,30,pz));m.rotation.order='YXZ';m.rotation.y=i/9*Math.PI*2+.3;m.rotation.x=-(.18+(i%3)*.16);m.scale.setScalar(.75+(i%4)*.12);m.castShadow=true;dyn.add(m)}
}

function bathroom(S,zt){
  const f=mats.fin[S.fin]||mats.fin.black,x0=R;
  const prof=[[0,0],[13,0],[17,6],[19,15],[19.5,22],[19,26],[0,26]].map(([a,b])=>new THREE.Vector2(a/100,b/100));
  const bowl=new THREE.Mesh(new THREE.LatheGeometry(prof,48),mats.ceramic);bowl.scale.set(1.45,1,1);bowl.position.copy(V(x0-30,20,zt));bowl.castShadow=bowl.receiveShadow=true;dyn.add(bowl);
  const back=box(x0-20,x0,20,46,zt-18,zt+18,mats.ceramic);
  const lid=new THREE.Mesh(new THREE.CylinderGeometry(.185,.185,.022,48),mats.ceramic);lid.scale.set(1.45,1,1);lid.position.copy(V(x0-30,47.2,zt));lid.castShadow=true;dyn.add(lid);
  box(x0-.8,x0,96,111,zt-12,zt+12,f);box(x0-1.1,x0-.8,98,109,zt-.3,zt+.3,mats.counter,{cast:false});
  const zr=zt-58;
  if(zr>40){
    for(const z of [zr-26,zr+26])bar([x0-6,40,z],[x0-6,150,z],1.2,f);
    for(let y=48;y<=144;y+=12)bar([x0-6,y,zr-26],[x0-6,y,zr+26],.8,f);
    for(const z of [zr-26,zr+26])for(const y of [48,144])bar([x0-6,y,z],[x0,y,z],.7,f);
    const tw=new THREE.MeshStandardMaterial({color:'#e8e1d6',roughness:1});
    box(x0-9.5,x0-2.5,92,128,zr-20,zr+20,tw);box(x0-11,x0-4,102,126,zr-20,zr+20,new THREE.MeshStandardMaterial({color:'#cfc3b1',roughness:1}));
  }
  bar([x0-1,72,zt+30],[x0-11,72,zt+30],.6,f);
  const roll=new THREE.Mesh(new THREE.CylinderGeometry(.058,.058,.1,32),new THREE.MeshStandardMaterial({color:'#f6f4ef',roughness:.95}));roll.rotation.x=Math.PI/2;roll.rotation.z=Math.PI/2;roll.position.copy(V(x0-6.5,72,zt+30));roll.castShadow=true;dyn.add(roll);
}

function build(S){
  for(const c of [...dyn.children]){dyn.remove(c);if(c.isReflector&&c.dispose)c.dispose();else if(c.geometry)c.geometry.dispose()}
  labels=[];
  if(styleNow!==S.wall)buildRoom(S.wall);
  const f=mats.fin[S.fin]||mats.fin.black,G=mats.glass[S.glass]||mats.glass.clear,t=S.th==='6'?.6:.8;
  const wt=room.userData.wt,wm=room.userData.wm;
  plant();
  if(S.prod==='mirror'){
    bathroom(S,240);
    const shape=S.ms,w=+S.mw,h=shape==='round'?w:+S.mh,cx=150,y0=Math.min(102,RH-12-h);
    vanity(cx,Math.max(90,Math.min(130,w+20)),S);
    mirror(cx,y0,w,h,shape,S.mf,S);
    dimLine([cx-w/2,y0-7,DZ-3],[cx+w/2,y0-7,DZ-3],`${w} ס״מ`);
    if(shape!=='round')dimLine([cx+w/2+8,y0,DZ-3],[cx+w/2+8,y0+h,DZ-3],`${h} ס״מ`);
    return {target:V(cx,y0+h/2-14,DZ)};
  }
  vanity(57,78,S);
  mirror(57,118,50,70,'arch',S.fin,S);
  const bath=S.type==='bath',W=+S.w,Pd=bath?75:+S.p,H=+S.h,xL=R-W,z0=DZ-Pd,hT=bath?55:0,yb=bath?hT:1,yt=yb+H;
  bathroom(S,Math.min(DZ-Pd-58,250));
  if(!bath){const mat=new THREE.MeshStandardMaterial({color:'#d9cfc1',roughness:1});box(R-W/2-38,R-W/2+38,0,1.2,z0-58,z0-8,mat,{cast:false})}
  if(!bath)box(xL+14,R-14,0,.5,DZ-12,DZ-6,mats.drain,{cast:false});
  if(S.type==='front'||bath)box(xL-10,xL,0,RH,z0,DZ,wm,{uv:wt});
  if(bath){
    box(xL,R,0,hT,z0,z0+7,mats.ceramic);box(xL,R,0,hT,DZ-7,DZ,mats.ceramic);box(xL,xL+7,0,hT,z0+7,DZ-7,mats.ceramic);box(R-7,R,0,hT,z0+7,DZ-7,mats.ceramic);
    box(xL+7,R-7,18,21,z0+7,DZ-7,mats.ceramic);
    bar([R-30,hT+22,DZ-.5],[R-30,hT+22,DZ-13],1.3,f);
  }
  const hx=bath?R-42:R-W/2,hz=bath?DZ-37:DZ-Pd/2,my=bath?hT+42:104;
  disc([hx,my,DZ-.5],7.5,1,f,'z');bar([hx,my,DZ-1.2],[hx,my+11,DZ-1.2],1,f);
  bar([hx,RH,hz],[hx,RH-30,hz],1,f);disc([hx,RH-30.6,hz],13,1.2,f);
  const prof=(x,z)=>box(x-1,x+1,yb,yt,z-1.2,z+1.2,f);
  const sideFixed=()=>{paneX(xL,yb,yt,z0,DZ-1,t,G);box(xL-1.2,xL+1.2,yb,yt,DZ-2.4,DZ,f);box(xL-1.6,xL+1.6,yt-7,yt-2,z0-1,z0+1,f)};
  if(S.type==='walkin'){
    paneX(xL,yb,yt,z0,DZ-1,t,G);box(xL-1.2,xL+1.2,yb,yt,DZ-2.4,DZ,f);
    const zb=z0+Pd*.4;bar([xL,yt-4,zb],[R,yt-4,zb],1,f);
  }else if(bath&&S.door!=='slide'){
    const Lp=Math.max(70,Math.min(90,Math.round(W*.5))),z=z0+3.5;
    pane(R-Lp,R-1,yb,yt,z,t,G);prof(R-1,z);
  }else if(S.door==='slide'){
    const zf=bath?z0+2:z0-3,zk=bath?z0+5:z0,h2=W/2;
    if(S.type==='corner')sideFixed();
    pane(xL+h2-3,R-1,yb,yt,zk,t,G);pane(xL+.5,xL+h2+3,yb,yt,zf,t,G);
    bar([xL,yt+3,(zf+zk)/2],[R,yt+3,(zf+zk)/2],1.3,f);
    for(const x of [xL+10,xL+h2-8])disc([x,yt+.5,zf],2.4,1.2,f,'z');
    bar([xL+8,yb+(bath?40:85),zf-2.2],[xL+8,yb+(bath?80:125),zf-2.2],1.1,f);
    for(const v of [bath?44:89,bath?76:121])bar([xL+8,yb+v,zf-2.2],[xL+8,yb+v,zf],.5,f);
    prof(R-1,zk);
  }else{
    if(S.type==='corner')sideFixed();
    const dw=W<95?W:Math.max(55,Math.min(80,Math.round(W*.45)));
    pane(xL+.5,xL+dw,yb,yt,z0,t,G);
    if(dw<W){pane(xL+dw+.6,R-1,yb,yt,z0,t,G);prof(R-1,z0)}
    const hxg=dw<W?xL+dw+.3:R-1.5;
    for(const v of [yb+18,yt-30])box(hxg-2.5,hxg+2.5,v,v+9,z0-1.6,z0+1.6,f);
    bar([xL+7,yb+88,z0-2.4],[xL+7,yb+128,z0-2.4],1.1,f);
    for(const v of [yb+92,yb+124])bar([xL+7,v,z0-2.4],[xL+7,v,z0],.5,f);
  }
  const wk=S.type==='walkin',zf=wk?z0:z0-20,xd=S.type==='front'?xL-24:xL-16;
  dimLine([xL,.6,zf],[R,.6,zf],`${W} ס״מ`);
  if(bath)dimLine([R-6,yb,z0-12],[R-6,yt,z0-12],`${H} ס״מ`);else{dimLine([xd,yb,z0-8],[xd,yt,z0-8],`${H} ס״מ`);dimLine([xd,.6,z0],[xd,.6,DZ],`${Pd} ס״מ`)}
  return {target:V(bath?R-W/2:R-W/2,bath?100:105,bath?DZ-40:DZ-Pd/2)};
}

const camPos=S=>S.prod==='mirror'?new THREE.Vector3(1.32,1.45,-1.45):new THREE.Vector3(.6,1.42,-.5);
function placeCamera(t,keep,S){
  camera.position.copy(camPos(S||lastS||{}));
  controls.target.copy(t);
  if(!keep){camera.lookAt(t)}
  controls.update();
  const az=controls.getAzimuthalAngle();
  controls.minAzimuthAngle=az-.55;controls.maxAzimuthAngle=az+.4;
}
function clampCam(){
  const p=camera.position;p.x=Math.min(R/100-.15,Math.max(.12,p.x));p.y=Math.min(RH/100-.12,Math.max(.35,p.y));p.z=Math.min(-.08,Math.max(-DZ/100+.6,p.z));
}
function placeChips(){
  if(!chips)return;
  const w=host.clientWidth,h=host.clientHeight;
  chips.innerHTML='';
  for(const l of labels){const q=l.p.clone().project(camera);if(q.z>1||q.x<-1.1||q.x>1.1||q.y<-1.1||q.y>1.1)continue;
    const d=document.createElement('span');d.className='dz-chip';d.textContent=l.text;d.style.transform=`translate(${((q.x+1)/2*w).toFixed(1)}px,${((1-q.y)/2*h).toFixed(1)}px) translate(-50%,-50%)`;chips.appendChild(d)}
}
let raf=0;
function draw(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;if(!host)return;renderer.render(scene,camera);placeChips()})}
function size(){if(!host)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw()}

// ---------- cinematic hero scene ----------
function dropTex(){
  const N=1024,h=document.createElement('canvas');h.width=h.height=N;const g=h.getContext('2d');
  g.fillStyle='#000';g.fillRect(0,0,N,N);
  const drop=(x,y,r,sy)=>{const gr=g.createRadialGradient(x,y-r*.2,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.7,'rgba(200,200,200,.8)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.save();g.translate(x,y);g.scale(1,sy);g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.restore()};
  for(let i=0;i<1500;i++){const y=Math.pow(rnd(),.7)*N;drop(rnd()*N,y,2.5+rnd()*rnd()*13,1+rnd()*.5)}
  for(let i=0;i<34;i++){const x=rnd()*N,y0=rnd()*N*.7,len=60+rnd()*260;g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=3+rnd()*4;g.lineCap='round';g.beginPath();g.moveTo(x,y0);g.bezierCurveTo(x+(rnd()-.5)*8,y0+len*.4,x+(rnd()-.5)*8,y0+len*.7,x+(rnd()-.5)*6,y0+len);g.stroke();drop(x,y0+len,3+rnd()*3,1.3)}
  const H=g.getImageData(0,0,N,N).data,nm=new ImageData(N,N),D=nm.data,at=(x,y)=>H[(((y+N)%N)*N+((x+N)%N))*4]/255;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=(at(x+1,y)-at(x-1,y))*3.2,dy=(at(x,y+1)-at(x,y-1))*3.2,l=Math.hypot(dx,dy,1),i=(y*N+x)*4;D[i]=(-dx/l*.5+.5)*255;D[i+1]=(dy/l*.5+.5)*255;D[i+2]=(1/l*.5+.5)*255;D[i+3]=255}
  const nc=document.createElement('canvas');nc.width=nc.height=N;nc.getContext('2d').putImageData(nm,0,0);
  const a=document.createElement('canvas');a.width=a.height=N;const ag=a.getContext('2d');
  const fog=ag.createLinearGradient(0,N,0,0);fog.addColorStop(0,'#e6e6e6');fog.addColorStop(.22,'#7a7a7a');fog.addColorStop(.45,'#4a4a4a');fog.addColorStop(1,'#444');ag.fillStyle=fog;ag.fillRect(0,0,N,N);
  ag.globalCompositeOperation='lighter';ag.globalAlpha=.55;ag.drawImage(h,0,0);
  const t1=new THREE.CanvasTexture(nc),t2=new THREE.CanvasTexture(a);return {normal:t1,alpha:t2};
}
function heroScene(){
  RectAreaLightUniformsLib.init();
  const sc=new THREE.Scene();sc.background=new THREE.Color('#0d0c0b');
  const an=mats.aniso,disp=[];
  const keep=x=>{disp.push(x);return x};
  seed=4242;
  const marble=tileTex({cols:2,rows:1,tw:120,th:240,px:512,base:[30,29,28],vary:.06,grout:[22,21,20],gw:2,noise:7,clouds:.11,veins:1,vn:7,vs:1.7,vc:'214,196,158',va:1.6,vw:1.1,rough:.12},an);
  const cem=tileTex({cols:2,rows:2,tw:100,th:100,px:512,base:[74,70,66],vary:.02,grout:[70,66,62],gw:1,noise:12,clouds:.2,rough:.85},an);
  const flo=tileTex({cols:2,rows:4,tw:120,th:60,px:512,base:[40,38,36],vary:.04,grout:[28,27,26],gw:3,noise:8,clouds:.12,rough:.2},an);
  for(const t of [marble,cem,flo])keep(t.map),keep(t.bump);
  const M=(o)=>keep(new THREE.MeshStandardMaterial(o));
  const mMarble=M({map:marble.map,bumpMap:marble.bump,bumpScale:.8,roughness:.14,envMapIntensity:.35});
  const mCem=M({map:cem.map,roughness:.9,envMapIntensity:.25});
  const mFloor=M({map:flo.map,bumpMap:flo.bump,bumpScale:1,roughness:.28,envMapIntensity:.3,transparent:true,opacity:.86});
  const gold=M({color:'#d2ab6e',metalness:1,roughness:.22,envMapIntensity:1.3});
  const add=(g,m,o={})=>{keep(g);const x=new THREE.Mesh(g,m);if(o.uv)planarUV(g,o.uv.bw,o.uv.bh);x.castShadow=o.cast!==false;x.receiveShadow=o.recv!==false;sc.add(x);return x};
  const W=2.4,H=2.6,Dp=3.0,Zf=1.2;
  const pl=(w,h,f,uv,m)=>{const g=new THREE.PlaneGeometry(w,h);f(g);return add(g,m,{uv,cast:false})};
  const L=Dp+Zf;
  pl(W,H,g=>g.translate(W/2,H/2,-Dp),marble,mMarble);
  pl(L,H,g=>{g.rotateY(-Math.PI/2);g.translate(W,H/2,(Zf-Dp)/2)},marble,mMarble);
  pl(L,H,g=>{g.rotateY(Math.PI/2);g.translate(0,H/2,(Zf-Dp)/2)},cem,mCem);
  pl(W,L,g=>{g.rotateX(Math.PI/2);g.translate(W/2,H,(Zf-Dp)/2)},null,M({color:'#1a1918',roughness:.95}));
  const fr=new Reflector(keep(new THREE.PlaneGeometry(W,L)),{clipBias:.003,textureWidth:1024,textureHeight:1024,color:0x5a5754});fr.rotation.x=-Math.PI/2;fr.position.set(W/2,0,(Zf-Dp)/2);sc.add(fr);disp.push({dispose:()=>fr.dispose()});
  pl(W,L,g=>{g.rotateX(-Math.PI/2);g.translate(W/2,.002,(Zf-Dp)/2)},flo,mFloor);
  const strip=add(keep(new THREE.BoxGeometry(.012,2.3,.012)),M({color:'#fff',emissive:'#ffcf8f',emissiveIntensity:3}),{cast:false});strip.position.set(W-.008,1.25,-Dp+.008);
  const ra=new THREE.RectAreaLight('#ffc98a',26,.04,2.3);ra.position.set(W-.05,1.25,-Dp+.05);ra.lookAt(W-1.2,1.25,-Dp+1.1);sc.add(ra);
  const ra2=new THREE.RectAreaLight('#ffd6a0',10,1.3,.04);ra2.position.set(1.75,H-.02,-Dp+.08);ra2.lookAt(1.75,0,-Dp+.08);sc.add(ra2);
  const ls=add(keep(new THREE.BoxGeometry(1.3,.015,.02)),M({color:'#fff',emissive:'#ffd8a8',emissiveIntensity:5}),{cast:false});ls.position.set(1.75,H-.01,-Dp+.05);
  const sp=new THREE.SpotLight('#fff1dc',70,6,.5,.85,2);sp.position.set(1.7,H-.05,-2.05);sp.target.position.set(1.75,0,-2.4);sp.castShadow=true;sp.shadow.mapSize.set(2048,2048);sp.shadow.bias=-.0004;sc.add(sp,sp.target);
  const sp2=new THREE.SpotLight('#ffe9cc',30,7,.75,.9,2);sp2.position.set(.6,H-.05,-.6);sp2.target.position.set(1.4,.8,-1.75);sc.add(sp2,sp2.target);
  sc.add(new THREE.HemisphereLight('#3b3631','#0c0b0a',.7));
  const dt=dropTex();keep(dt.normal);keep(dt.alpha);
  const glass=keep(new THREE.MeshPhysicalMaterial({color:'#e3f3ee',metalness:0,roughness:.03,transparent:true,opacity:.5,alphaMap:dt.alpha,normalMap:dt.normal,normalScale:new THREE.Vector2(2.4,2.4),depthWrite:false,envMapIntensity:1.4,specularIntensity:1,clearcoat:1,clearcoatRoughness:.04}));
  const gx0=1.02,gx1=W-.012,gz=-1.78,gy0=.012,gy1=2.06,gw=gx1-gx0,gh=gy1-gy0;
  const gp=add(keep(new THREE.BoxGeometry(gw,gh,.01)),glass,{cast:false,recv:false});gp.position.set((gx0+gx1)/2,(gy0+gy1)/2,gz);gp.renderOrder=2;
  const edgeM=M({color:'#6f9e91',roughness:.12,metalness:0,envMapIntensity:1.2});
  add(keep(new THREE.BoxGeometry(.008,gh,.011)),edgeM,{cast:false}).position.set(gx0,(gy0+gy1)/2,gz);
  add(keep(new THREE.BoxGeometry(gw,.008,.011)),edgeM,{cast:false}).position.set((gx0+gx1)/2,gy1,gz);
  add(keep(new THREE.BoxGeometry(gw,.008,.011)),edgeM,{cast:false}).position.set((gx0+gx1)/2,gy0,gz);
  add(keep(new THREE.BoxGeometry(.028,gh,.03)),gold).position.set(W-.014,(gy0+gy1)/2,gz);
  const bar=(a2,b2,r)=>{const A=new THREE.Vector3(...a2),B=new THREE.Vector3(...b2),d=B.clone().sub(A),m=add(keep(new THREE.CylinderGeometry(r,r,d.length(),20)),gold);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m};
  bar([gx0+.35,gy1-.03,gz],[gx0+.35,gy1-.03,-Dp],.011);
  bar([1.75,H,-2.38],[1.75,H-.22,-2.38],.012);
  const head=add(keep(new THREE.CylinderGeometry(.16,.16,.012,48)),gold);head.position.set(1.75,H-.226,-2.38);
  add(keep(new THREE.BoxGeometry(1.1,.006,.05)),gold,{cast:false}).position.set(1.75,.003,-Dp+.12);
  const mixer=add(keep(new THREE.CylinderGeometry(.07,.07,.012,40)),gold);mixer.rotation.x=Math.PI/2;mixer.position.set(1.3,1.1,-Dp+.006);
  bar([1.3,1.1,-Dp+.02],[1.3,1.2,-Dp+.06],.008);
  const wp=[];for(let i=0;i<170;i++){const a3=rnd()*Math.PI*2,r=Math.sqrt(rnd())*.14,x=1.75+Math.cos(a3)*r,z=-2.38+Math.sin(a3)*r,y0=H-.24-rnd()*.06,y1=Math.max(0,rnd()*1.7),xx=x+(rnd()-.5)*.03;wp.push(x,y0,z,xx,y1,z+(rnd()-.5)*.03)}
  const wg=keep(new THREE.BufferGeometry());wg.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));
  sc.add(new THREE.LineSegments(wg,keep(new THREE.LineBasicMaterial({color:'#e6f2ff',transparent:true,opacity:.28}))));
  const mc=document.createElement('canvas');mc.width=mc.height=256;const mg=mc.getContext('2d'),gr=mg.createRadialGradient(128,128,0,128,128,128);gr.addColorStop(0,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');mg.fillStyle=gr;mg.fillRect(0,0,256,256);
  const mist=keep(new THREE.MeshBasicMaterial({map:keep(new THREE.CanvasTexture(mc)),transparent:true,depthWrite:false,opacity:.3}));
  for(const [x,y,z,s2] of [[1.8,.3,-2.3,1.5],[1.6,.85,-2.55,1.3],[2,1.45,-2.6,1.1]]){const q=add(keep(new THREE.PlaneGeometry(s2,s2*.7)),mist,{cast:false,recv:false});q.position.set(x,y,z);q.lookAt(.3,1.3,.5);q.renderOrder=1}
  const wood=M({map:mats.wood.map,roughness:.5,color:'#a07a52'});
  for(let i=0;i<7;i++)add(keep(new THREE.BoxGeometry(.065,.025,.4)),wood).position.set(1.9+i*.072,.45,-2.72);
  for(const [x,z] of [[1.92,-2.56],[2.34,-2.56],[1.92,-2.88],[2.34,-2.88]])add(keep(new THREE.BoxGeometry(.035,.44,.035)),wood).position.set(x,.22,z);
  const tw=M({color:'#ebe5da',roughness:.97});
  for(const [y,dz] of [[.49,0],[.535,.02]])add(keep(new THREE.BoxGeometry(.3,.04,.26)),tw).position.set(2.13,y,-2.72+dz);
  const vase=add(keep(new THREE.LatheGeometry([[0,0],[.06,0],[.085,.08],[.07,.2],[.035,.27],[.04,.3],[0,.3]].map(([x,y])=>new THREE.Vector2(x,y)),40)),M({color:'#c9c2b6',roughness:.6}));vase.position.set(.42,0,-2.6);
  const stem=M({color:'#4f5d3a',roughness:.8,side:THREE.DoubleSide});
  for(let i=0;i<5;i++){const lf=new THREE.Shape();lf.moveTo(0,0);lf.bezierCurveTo(.03,.25,.02,.5,0,.75);lf.bezierCurveTo(-.02,.5,-.03,.25,0,0);const m=add(keep(new THREE.ShapeGeometry(lf,10)),stem);m.position.set(.42,.28,-2.6);m.rotation.order='YXZ';m.rotation.y=i*1.3;m.rotation.x=-.25-(i%2)*.15;}
  const cam=new THREE.PerspectiveCamera(48,1000/760,.05,30);cam.position.set(.2,1.34,.9);cam.lookAt(1.52,1.08,-2.1);
  return {sc,cam,dispose(){for(const d of disp)d&&d.dispose&&d.dispose()}};
}

export const RZ3={
  ok:true,
  mount(el,chipEl){
    host=el;chips=chipEl;el.prepend(renderer.domElement);renderer.domElement.style.cssText='display:block;width:100%;height:100%;touch-action:none';
    if(!controls){controls=new OrbitControls(camera,renderer.domElement);Object.assign(controls,{enablePan:false,minDistance:1.3,maxDistance:3.8,minPolarAngle:.95,maxPolarAngle:1.72,rotateSpeed:.6,zoomSpeed:.8});
      controls.addEventListener('change',()=>{clampCam();draw()});
      new ResizeObserver(size).observe(el)}
    size();
  },
  update(S,{resetView}={}){
    lastS=S;const r=build(S),key=S.prod+'|'+S.type;
    if(resetView||key!==camKey){placeCamera(r.target,false,S);camKey=key}else{controls.target.copy(r.target);controls.update()}
    draw();
  },
  resetView(){if(S0)this.update(S0,{resetView:true})},
  remember(S){S0=S},
  hero(w,h){
    const hs=heroScene(),pr=renderer.getPixelRatio(),exp=renderer.toneMappingExposure,keepHost=host;host=null;
    hs.cam.aspect=w/h;hs.cam.updateProjectionMatrix();hs.sc.environment=env;
    renderer.setPixelRatio(1);renderer.setSize(w,h,false);renderer.toneMappingExposure=1.15;
    renderer.render(hs.sc,hs.cam);const url=renderer.domElement.toDataURL('image/jpeg',.92);
    renderer.toneMappingExposure=exp;renderer.setPixelRatio(pr);hs.dispose();host=keepHost;if(host)size();
    return url;
  },
  still(S,w,h,type='image/jpeg'){
    const keepHost=host;host=null;
    build(S);const cam=camera.clone();cam.fov=64;cam.aspect=w/h;cam.updateProjectionMatrix();
    cam.position.copy(camPos(S));const t=S.prod==='mirror'?V(150,132,DZ):V(R-S.w/2,105,DZ-(S.type==='bath'?40:S.p/2));cam.lookAt(t);
    const pr=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(w,h,false);
    renderer.render(scene,cam);const url=renderer.domElement.toDataURL(type,.9);
    renderer.setPixelRatio(pr);host=keepHost;
    if(lastS)build(lastS);
    if(host)size();
    return url;
  }
};

try{
  mk();
  ready=true;
  window.RZ3=RZ3;
  window.dispatchEvent(new Event('rz3ready'));
}catch(e){
  window.RZ3={ok:false,error:String(e)};
  window.dispatchEvent(new Event('rz3fail'));
}
