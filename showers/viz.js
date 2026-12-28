const VZ=(()=>{
const R=300,RH=250,DZ=380,N=8;
const C={x:60,y:140,z:50,yaw:15*Math.PI/180,F:610,CX:500,CY:385};
let co=Math.cos(C.yaw),si=Math.sin(C.yaw);
const tc=(x,y,z)=>{const dx=x-C.x,dz=z-C.z;return [dx*co-dz*si,y-C.y,dx*si+dz*co]};
const pr=q=>[C.CX+q[0]*C.F/q[2],C.CY-q[1]*C.F/q[2]];
const f1=n=>n.toFixed(1);
const clip=cs=>{const o=[];for(let i=0;i<cs.length;i++){const a=cs[i],b=cs[(i+1)%cs.length],ia=a[2]>=N,ib=b[2]>=N;if(ia)o.push(a);if(ia!==ib){const t=(N-a[2])/(b[2]-a[2]);o.push(a.map((v,k)=>v+t*(b[k]-v)))}}return o};
const P=(pts,a)=>{const c=clip(pts.map(p=>tc(...p)));return c.length<3?'':`<polygon points="${c.map(q=>pr(q).map(f1).join(',')).join(' ')}" ${a}/>`};
const seg=(a,b)=>{let p=tc(...a),q=tc(...b);if(p[2]<N&&q[2]<N)return null;if(p[2]<N){const t=(N-p[2])/(q[2]-p[2]);p=p.map((v,k)=>v+t*(q[k]-v))}else if(q[2]<N){const t=(N-q[2])/(p[2]-q[2]);q=q.map((v,k)=>v+t*(p[k]-v))}return [pr(p),pr(q)]};
const L=(a,b,at='')=>{const s=seg(a,b);return s?`<line x1="${f1(s[0][0])}" y1="${f1(s[0][1])}" x2="${f1(s[1][0])}" y2="${f1(s[1][1])}" ${at}/>`:''};
const sc=p=>C.F/tc(...p)[2];
const mid=(a,b)=>a.map((v,k)=>(v+b[k])/2);
const lerp=(A,B,D,u,v)=>A.map((a,k)=>a+u*(B[k]-a)+v*(D[k]-a));
const ring=(c,r,plane,n=22)=>[...Array(n)].map((_,i)=>{const t=i/n*Math.PI*2,a=r*Math.cos(t),b=r*Math.sin(t);return plane==='xz'?[c[0]+a,c[1],c[2]+b]:[c[0]+a,c[1]+b,c[2]]});

const FIN={chrome:{b:'#9AA2A8',h:'#F4F6F7'},black:{b:'#1C1D1E',h:'#56595C'},gold:{b:'#A8834B',h:'#F0DDB2'}};
const GL={clear:{f:'rgba(190,228,218,.16)',e:'#7FB3A6',r:.24},frost:{f:'rgba(244,247,247,.74)',e:'#A9C5BE',r:.26},smoke:{f:'rgba(48,52,54,.46)',e:'#5E6E6A',r:.14},band:{f:'rgba(190,228,218,.16)',e:'#7FB3A6',r:.24}};
const WL={
  stone:{w:'#E6DFD3',s:'#D3CABB',s2:'#DCD4C7',j:'#CABFAF',f:'#C7BCAA',fj:'#B3A792',c:'#EEE9E1',tw:60,th:120},
  concrete:{w:'#6F6C68',s:'#5D5A56',s2:'#66635F',j:'#5B5753',f:'#4C4946',fj:'#403E3B',c:'#7B7873',tw:100,th:100},
  marble:{w:'#F1EFEB',s:'#E1DED8',s2:'#E8E5E0',j:'#DAD5CD',f:'#D7D1C7',fj:'#C6BFB3',c:'#F6F4F0',tw:60,th:120,vein:'#BEB6A9'},
  terra:{w:'#C67858',s:'#B0664A',s2:'#BB6F52',j:'#AC6146',f:'#D5CABB',fj:'#C2B5A4',c:'#EAE4DB',tw:10,th:30}
};
const VEINS=[[[20,250],[48,190],[30,140],[70,60],[60,0]],[[150,250],[175,200],[160,150],[210,90],[200,30]],[[250,230],[285,170],[270,120],[300,80]]];

const shapePts=(shape,w,h)=>{
  const P=[];
  if(shape==='round'){for(let i=0;i<72;i++){const t=i/72*Math.PI*2;P.push([w/2+w/2*Math.cos(t),w/2+w/2*Math.sin(t)])}return P}
  if(shape==='oval'){for(let i=0;i<72;i++){const t=i/72*Math.PI*2;P.push([w/2+w/2*Math.cos(t),h/2+h/2*Math.sin(t)])}return P}
  if(shape==='arch'){const r=w/2,yc=Math.max(0,h-r);P.push([0,0],[w,0],[w,yc]);for(let i=1;i<36;i++){const t=i/36*Math.PI;P.push([w/2+r*Math.cos(t),yc+r*Math.sin(t)])}P.push([0,yc]);return P}
  if(shape==='soft'){const r=Math.min(w,h)*.14,c=[[w-r,r,-Math.PI/2],[w-r,h-r,0],[r,h-r,Math.PI/2],[r,r,Math.PI]];for(const [cx,cy,a0] of c)for(let i=0;i<=9;i++){const t=a0+i/9*Math.PI/2;P.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}return P}
  return [[0,0],[w,0],[w,h],[0,h]];
};
const hom=Q=>{
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=Q,sx=x0-x1+x2-x3,sy=y0-y1+y2-y3;
  let a,b,c=x0,d,e,f=y0,g=0,h=0;
  if(Math.abs(sx)<1e-9&&Math.abs(sy)<1e-9){a=x1-x0;b=x3-x0;d=y1-y0;e=y3-y0}
  else{const dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2,den=dx1*dy2-dx2*dy1||1e-9;g=(sx*dy2-dx2*sy)/den;h=(dx1*sy-sx*dy1)/den;a=x1-x0+g*x1;b=x3-x0+h*x3;d=y1-y0+g*y1;e=y3-y0+h*y3}
  return (s,t)=>{const w=g*s+h*t+1;return [(a*s+b*t+c)/w,(d*s+e*t+f)/w]};
};
const chip=(x,y,t,k)=>{const w=t.length*k*.56+20,hh=k*1.6;return `<g transform="translate(${f1(x)} ${f1(y)})"><rect x="${f1(-w/2)}" y="${f1(-hh/2)}" width="${f1(w)}" height="${f1(hh)}" rx="${f1(hh/2)}" fill="#fff" fill-opacity=".94" stroke="#1A1B19" stroke-opacity=".15"/><text text-anchor="middle" dominant-baseline="central" font-size="${f1(k)}" font-weight="500" fill="#151514">${t}</text></g>`};
const dim2=(A,B,t,k,off)=>{
  const dx=B[0]-A[0],dy=B[1]-A[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l,o=off||0;
  const a=[A[0]+nx*o,A[1]+ny*o],b=[B[0]+nx*o,B[1]+ny*o],tx=nx*8,ty=ny*8;
  const ln=`M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}M${f1(a[0]-tx)} ${f1(a[1]-ty)}L${f1(a[0]+tx)} ${f1(a[1]+ty)}M${f1(b[0]-tx)} ${f1(b[1]-ty)}L${f1(b[0]+tx)} ${f1(b[1]+ty)}`;
  return `<path d="${ln}" stroke="#fff" stroke-opacity=".85" stroke-width="5" fill="none" stroke-linecap="round"/><path d="${ln}" stroke="#1A1B19" stroke-width="1.6" fill="none"/>`+chip((a[0]+b[0])/2,(a[1]+b[1])/2,t,k);
};


const photo=(S,o)=>{
  const id=o.id||'ph',vw=o.vw,vh=o.vh,img=o.img,k=o.k||20,Fn=FIN[S.fin]||FIN.black;
  let s=`<defs><filter id="${id}fb" filterUnits="userSpaceOnUse" x="0" y="0" width="${vw}" height="${vh}"><feGaussianBlur stdDeviation="${f1(vw/110)}"/></filter><filter id="${id}mb" filterUnits="userSpaceOnUse" x="0" y="0" width="${vw}" height="${vh}"><feGaussianBlur stdDeviation="${f1(vw/600)}"/></filter><filter id="${id}sb" filterUnits="userSpaceOnUse" x="-50" y="-50" width="${vw+100}" height="${vh+100}"><feGaussianBlur stdDeviation="${f1(vw/180)}"/></filter><linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient></defs>`;
  const pp=a=>a.map(p=>p.map(f1).join(',')).join(' ');
  const len=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const bar=(a,b,w,F)=>`<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${F.b}" stroke-width="${f1(Math.max(2,w))}" stroke-linecap="round"/><line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${F.h}" stroke-width="${f1(Math.max(.8,w*.36))}" stroke-linecap="round" opacity=".85"/>`;
  let n=0;
  if(S.prod==='mirror'){
    const Q=o.Qm,w=+S.mw,h=S.ms==='round'?w:+S.mh,M=hom(Q),fw=S.mf==='none'?.5:2.6;
    const inn=shapePts(S.ms,w,h).map(([x,y])=>M(x/w,y/h));
    const out=shapePts(S.ms,w+fw*2,(S.ms==='round'?w:h)+fw*2).map(([x,y])=>M((x-fw)/w,(y-fw)/h));
    const pc=len(M(0,.5),M(1,.5))/w;
    s+=`<polygon points="${pp(out)}" transform="translate(${f1(pc*1.2)} ${f1(pc*2)})" fill="#000" opacity=".38" filter="url(#${id}sb)"/>`;
    s+=`<clipPath id="${id}mc"><polygon points="${pp(inn)}"/></clipPath>`;
    s+=`<g clip-path="url(#${id}mc)"><image href="${img}" width="${vw}" height="${vh}" transform="translate(${vw} 0) scale(-1 1)" preserveAspectRatio="none" filter="url(#${id}mb)"/><rect width="${vw}" height="${vh}" fill="#DCE6E4" opacity=".18"/><polygon points="${pp(inn)}" fill="url(#${id}m)"/></g>`;
    const MF=FIN[S.mf];
    s+=`<path d="M${pp(out).replace(/ /g,'L')}ZM${pp(inn).replace(/ /g,'L')}Z" fill-rule="evenodd" fill="${MF?MF.b:'#E3EAE8'}" stroke="${MF?MF.h:'#9FB2AD'}" stroke-opacity=".6" stroke-width="1"/>`;
    const st=[M(.1,.55),M(.38,.92),M(.48,.92),M(.2,.55)];
    s+=`<polygon points="${pp(st)}" fill="url(#${id}r)" opacity=".35"/>`;
    s+=dim2(M(0,0),M(1,0),`${w} ס״מ`,k,30);
    if(S.ms!=='round')s+=dim2(M(1,0),M(1,1),`${h} ס״מ`,k,30);
    return s;
  }
  const Q=o.Qs,W=+S.w,H=+S.h,M=hom(Q),at=(u,v)=>M(u/W,v/H),pc=(u,v)=>len(at(u,v),at(u+1,v));
  const G=S.glass;
  const panes=[],hw=[];
  const sub=(u0,u1)=>[at(u0,0),at(u1,0),at(u1,H),at(u0,H)];
  if(S.type==='corner'&&o.B)panes.push([o.B[0],Q[0],Q[3],o.B[1]]);
  if(S.type==='walkin'||(S.type==='bath'&&S.door!=='slide')){panes.push(sub(0,W));hw.push(bar(at(W,0),at(W,H),2.4*pc(W,H/2),Fn))}
  else if(S.door==='slide'){
    panes.push(sub(W/2-3,W),sub(0,W/2+3));
    hw.push(bar(at(0,H+3),at(W,H+3),2.6*pc(W/2,H),Fn),bar(at(8,S.type==='bath'?40:85),at(8,S.type==='bath'?80:125),2.2*pc(8,100),Fn),bar(at(W,0),at(W,H),2.4*pc(W,H/2),Fn));
  }else{
    const dw=W<95?W:Math.max(55,Math.min(80,Math.round(W*.45)));
    panes.push(sub(0,dw));if(dw<W){panes.push(sub(dw+.6,W));hw.push(bar(at(W,0),at(W,H),2.4*pc(W,H/2),Fn))}
    const hx=dw<W?dw:W-1;
    hw.push(bar(at(hx,18),at(hx,27),5*pc(hx,20),Fn),bar(at(hx,H-30),at(hx,H-21),5*pc(hx,H-25),Fn),bar(at(7,88),at(7,128),2.2*pc(7,100),Fn));
  }
  if(S.type==='corner'&&o.B)hw.push(bar(o.B[0],o.B[1],2.4*pc(0,H/2),Fn));
  s+=`<g filter="url(#${id}sb)" opacity=".45">${panes.map(q=>`<line x1="${f1(q[0][0])}" y1="${f1(q[0][1]+3)}" x2="${f1(q[1][0])}" y2="${f1(q[1][1]+3)}" stroke="#000" stroke-width="8"/>`).join('')}</g>`;
  for(const q of panes){
    const m=hom(q),cid=`${id}c${n++}`;
    s+=`<clipPath id="${cid}"><polygon points="${pp(q)}"/></clipPath>`;
    if(G==='frost')s+=`<g clip-path="url(#${cid})"><image href="${img}" width="${vw}" height="${vh}" preserveAspectRatio="none" filter="url(#${id}fb)"/><rect width="${vw}" height="${vh}" fill="#F4F8F7" opacity=".42"/></g>`;
    else if(G==='smoke')s+=`<polygon points="${pp(q)}" fill="#22282A" opacity=".42"/>`;
    else s+=`<polygon points="${pp(q)}" fill="#CFE8E1" opacity=".14"/>`;
    if(G==='band'){const b=[m(0,.45),m(1,.45),m(1,.7),m(0,.7)],bid=cid+'b';s+=`<clipPath id="${bid}"><polygon points="${pp(b)}"/></clipPath><g clip-path="url(#${bid})"><image href="${img}" width="${vw}" height="${vh}" preserveAspectRatio="none" filter="url(#${id}fb)"/><rect width="${vw}" height="${vh}" fill="#F4F8F7" opacity=".45"/></g>`}
    s+=`<polygon points="${pp([m(.08,.48),m(.42,.9),m(.54,.9),m(.2,.48)])}" fill="url(#${id}r)" opacity="${G==='smoke'?.25:.5}"/>`;
    s+=`<polygon points="${pp(q)}" fill="none" stroke="#8FC2B6" stroke-width="2.2" stroke-linejoin="round"/>`;
    s+=`<line x1="${f1(q[0][0])}" y1="${f1(q[0][1])}" x2="${f1(q[1][0])}" y2="${f1(q[1][1])}" stroke="#6FA295" stroke-width="3.5"/>`;
  }
  s+=hw.join('');
  s+=dim2(at(0,0),at(W,0),`${W} ס״מ`,k,32);
  s+=dim2(at(W,0),at(W,H),`${H} ס״מ`,k,32);
  return s;
};

const scene=(S,o={})=>{
  const id=o.id||'vz',Wt=WL[S.wall]||WL.stone,Fn=FIN[S.fin]||FIN.black,G=GL[S.glass]||GL.clear;
  const bath=S.type==='bath',W=+S.w,Pd=bath?75:+S.p,H=+S.h,xL=R-W,z0=DZ-Pd,hT=bath?55:0,yb=bath?hT:1,yt=yb+H;
  const ew=S.th==='6'?1.5:2.3;
  let s=`<defs><linearGradient id="${id}l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>`;

  s+=P([[0,RH,0],[R,RH,0],[R,RH,DZ],[0,RH,DZ]],`fill="${Wt.c}"`);
  s+=P([[0,0,0],[R,0,0],[R,0,DZ],[0,0,DZ]],`fill="${Wt.f}"`);
  s+=P([[0,0,0],[0,0,DZ],[0,RH,DZ],[0,RH,0]],`fill="${Wt.s}"`);
  s+=P([[R,0,0],[R,0,DZ],[R,RH,DZ],[R,RH,0]],`fill="${Wt.s2}"`);
  s+=P([[0,0,DZ],[R,0,DZ],[R,RH,DZ],[0,RH,DZ]],`fill="${Wt.w}"`);

  let j='';
  for(let x=Wt.tw;x<R;x+=Wt.tw)j+=L([x,0,DZ],[x,RH,DZ]);
  for(let y=Wt.th;y<RH;y+=Wt.th){j+=L([0,y,DZ],[R,y,DZ])+L([0,y,0],[0,y,DZ])+L([R,y,0],[R,y,DZ])}
  for(let z=DZ-Wt.tw;z>0;z-=Wt.tw)j+=L([0,0,z],[0,RH,z])+L([R,0,z],[R,RH,z]);
  s+=`<g stroke="${Wt.j}" stroke-width="1.1">${j}</g>`;
  if(Wt.vein)s+=`<g fill="none" stroke="${Wt.vein}" stroke-width="1.3" opacity=".55" stroke-linejoin="round">${VEINS.map(v=>`<polyline points="${v.map(p=>pr(tc(p[0],p[1],DZ)).map(f1).join(',')).join(' ')}"/>`).join('')}</g>`;
  let fj='';
  for(let x=60;x<R;x+=60)fj+=L([x,0,0],[x,0,DZ]);
  for(let z=DZ-60;z>0;z-=60)fj+=L([0,0,z],[R,0,z]);
  s+=`<g stroke="${Wt.fj}" stroke-width="1.1">${fj}</g>`;
  s+=`<g stroke="#000" stroke-opacity=".12" stroke-width="2.5">${L([0,0,DZ],[R,0,DZ])+L([0,0,0],[0,0,DZ])+L([R,0,0],[R,0,DZ])}</g>`;
  s+=`<g stroke="#fff" stroke-opacity=".35" stroke-width="1.5">${L([0,RH,DZ],[R,RH,DZ])+L([R,RH,0],[R,RH,DZ])+L([0,RH,0],[0,RH,DZ])}</g>`;

  if(!bath){
    s+=P([[xL,.3,z0],[R,.3,z0],[R,.3,DZ],[xL,.3,DZ]],'fill="#000" opacity=".06"');
    s+=L([xL+14,.4,DZ-9],[R-14,.4,DZ-9],'stroke="#7d7a75" stroke-width="3" stroke-linecap="round"');
  }
  if(S.type==='front'||bath){
    const xs=xL-10;
    s+=P([[xs,0,z0],[xs,0,DZ],[xs,RH,DZ],[xs,RH,z0]],`fill="${Wt.s}" stroke="${Wt.j}" stroke-width="1"`);
    s+=P([[xs,0,z0],[xL,0,z0],[xL,RH,z0],[xs,RH,z0]],`fill="${Wt.s2}" stroke="${Wt.j}" stroke-width="1"`);
  }


  if(bath){
    const a=xL,b=R,za=z0,zb=DZ;
    s+=P([[a,0,za],[b,0,za],[b,hT,za],[a,hT,za]],'fill="#F3F2EE" stroke="#D9D5CD" stroke-width="1"');
    s+=P([[a,hT,za],[b,hT,za],[b,hT,zb],[a,hT,zb]],'fill="#FBFAF8" stroke="#DDD9D2" stroke-width="1"');
    s+=P([[a+8,hT,za+8],[b-8,hT,za+8],[b-8,hT,zb-8],[a+8,hT,zb-8]],'fill="#E4E1DB"');
  }

  const bar=(a,b,cm)=>{const w=cm*sc(mid(a,b));return L(a,b,`stroke="${Fn.b}" stroke-width="${f1(w)}" stroke-linecap="round"`)+L(a,b,`stroke="${Fn.h}" stroke-width="${f1(w*.36)}" stroke-linecap="round" opacity=".85"`)};
  const disc=(c,r,plane,fill,at='')=>P(ring(c,r,plane),`fill="${fill}" ${at}`);

  const vx0=18,vx1=96,vz=DZ-46;
  s+=P([[vx0,48,vz],[vx1,48,vz],[vx1,82,vz],[vx0,82,vz]],'fill="#B9A58A" stroke="#A8937A" stroke-width="1"');
  s+=P([[vx0,82,vz],[vx1,82,vz],[vx1,82,DZ],[vx0,82,DZ]],'fill="#F4F2EE" stroke="#DDD8D0" stroke-width="1"');
  s+=L([vx0+4,65,vz],[vx1-4,65,vz],'stroke="#A8937A" stroke-width="1"');
  s+=P([[vx0,48,vz],[vx1,48,vz],[vx1,48,DZ],[vx0,48,DZ]],'fill="#000" opacity=".1"');
  s+=bar([(vx0+vx1)/2,82,DZ-6],[(vx0+vx1)/2,95,DZ-6],2)+bar([(vx0+vx1)/2,95,DZ-6],[(vx0+vx1)/2,95,DZ-17],1.8);
  const mc=[(vx0+vx1)/2,152,DZ-.8],mr=[...Array(28)].map((_,i)=>{const t=Math.PI*i/27;return [mc[0]+30*Math.cos(t),mc[1]+20+30*Math.sin(t),mc[2]]});
  const mpts=[[mc[0]+30,mc[1]-38,mc[2]],...mr,[mc[0]-30,mc[1]-38,mc[2]]];
  s+=P(mpts,'fill="#DCE6E3" stroke="'+Fn.b+'" stroke-width="'+f1(1.4*sc(mc))+'"');
  s+=P([[mc[0]-22,mc[1]-10,mc[2]-.1],[mc[0]-4,mc[1]+30,mc[2]-.1],[mc[0]+4,mc[1]+30,mc[2]-.1],[mc[0]-14,mc[1]-10,mc[2]-.1]],'fill="#fff" opacity=".5"');
  const pb=[24,0,DZ-82],k=sc(pb)*.3,q=pr(tc(...pb));
  s+=`<g transform="translate(${f1(q[0])} ${f1(q[1])}) scale(${k.toFixed(3)}) translate(-116 -660)"><path fill="#6D7B59" d="M116 574C100 530 80 490 58 470C90 480 112 518 116 574Z"/><path fill="#83916C" d="M116 574C118 510 130 470 152 440C152 490 134 530 116 574Z"/><path fill="#6D7B59" d="M116 574C140 542 170 526 198 522C178 546 150 564 116 574Z"/><path fill="#83916C" d="M116 574C106 518 110 470 120 424C132 470 128 522 116 574Z"/><path fill="#6D7B59" d="M116 574C92 556 62 548 34 550C58 564 88 574 116 574Z"/><rect fill="#BFAF97" x="58" y="568" width="116" height="10" rx="3"/><path fill="#CDBFA9" d="M62 578H170L160 660H72Z"/></g>`;
  if(S.prod==='mirror'){
    const w=+S.mw,h=S.ms==='round'?w:+S.mh,cx=150,y0=Math.min(102,RH-12-h),fw=S.mf==='none'?.5:2.6;
    const mf=FIN[S.mf]||{b:'#DCE4E2',h:'#fff'};
    const wv=Math.max(90,Math.min(130,w+20));
    s+=P([[cx-wv/2,48,DZ-46],[cx+wv/2,48,DZ-46],[cx+wv/2,80,DZ-46],[cx-wv/2,80,DZ-46]],'fill="#B9A58A" stroke="#A8937A"');
    s+=P([[cx-wv/2,80,DZ-46],[cx+wv/2,80,DZ-46],[cx+wv/2,80,DZ],[cx-wv/2,80,DZ]],'fill="#F4F2EE" stroke="#DDD8D0"');
    const out=shapePts(S.ms,w+fw*2,(S.ms==='round'?w:h)+fw*2).map(([x,y])=>[cx-(w+fw*2)/2+x,y0-fw+y,DZ-.6]);
    const inn=shapePts(S.ms,w,h).map(([x,y])=>[cx-w/2+x,y0+y,DZ-1]);
    s+=P(out.map(p=>[p[0]+1,p[1]-1.5,DZ-.2]),'fill="#000" opacity=".18"');
    s+=P(out,`fill="${mf.b}"`);
    s+=P(inn,`fill="${Wt.w}" stroke="#fff" stroke-opacity=".5"`);
    s+=P(inn,'fill="#fff" opacity=".35"');
    s+=`<rect width="1000" height="760" fill="url(#${id}l)"/><rect width="1000" height="760" fill="url(#${id}s)"/>`;
    if(o.dims){const k=o.k||20;const sA=seg([cx-w/2,y0-7,DZ-3],[cx+w/2,y0-7,DZ-3]);if(sA)s+=dim2(sA[0],sA[1],`${w} ס״מ`,k,0);if(S.ms!=='round'){const sB=seg([cx+w/2+8,y0,DZ-3],[cx+w/2+8,y0+h,DZ-3]);if(sB)s+=dim2(sB[0],sB[1],`${h} ס״מ`,k,0)}}
    return s;
  }
  const hx=bath?R-42:R-W/2,hz=bath?DZ-37:DZ-Pd/2;
  s+=disc([hx,bath?hT+42:104,DZ-.6],7.5,'xy',Fn.b)+bar([hx,bath?hT+42:104,DZ-1.4],[hx,bath?hT+53:115,DZ-1.4],2.2);
  if(bath)s+=bar([R-30,hT+22,DZ-.5],[R-30,hT+22,DZ-12],2.6);
  s+=bar([hx,RH,hz],[hx,RH-30,hz],2.2)+disc([hx,RH-30,hz],13,'xz',Fn.b,`stroke="${Fn.h}" stroke-width="1"`);

  const panes=[],hw=[];
  const pane=(A,B,Cc,D)=>panes.push([A,B,Cc,D]);
  const sideFixed=()=>{pane([xL,yb,DZ],[xL,yb,z0],[xL,yt,z0],[xL,yt,DZ]);hw.push(bar([xL,yb,DZ-1.2],[xL,yt,DZ-1.2],2.6),bar([xL,yt-7,z0+.6],[xL,yt-2,z0+.6],4))};
  if(S.type==='walkin'){
    pane([xL,yb,DZ],[xL,yb,z0],[xL,yt,z0],[xL,yt,DZ]);
    const zb=z0+Pd*.4;hw.push(bar([xL,yb,DZ-1.2],[xL,yt,DZ-1.2],2.6),bar([xL,yt-3,zb],[R,yt-3,zb],2.2));
  }else if(bath&&S.door!=='slide'){
    const Lp=Math.max(70,Math.min(90,Math.round(W*.5))),z=z0+3;
    pane([R-Lp,yb,z],[R-.5,yb,z],[R-.5,yt,z],[R-Lp,yt,z]);
    hw.push(bar([R-1.2,yb,z],[R-1.2,yt,z],2.6));
  }else if(S.door==='slide'){
    const zf=bath?z0+2:z0-3,zk=bath?z0+5:z0,h2=W/2;
    if(S.type==='corner')sideFixed();
    pane([xL+h2-3,yb,zk],[R-.5,yb,zk],[R-.5,yt,zk],[xL+h2-3,yt,zk]);
    pane([xL+.5,yb,zf],[xL+h2+3,yb,zf],[xL+h2+3,yt,zf],[xL+.5,yt,zf]);
    hw.push(bar([xL,yt+3,(zf+zk)/2],[R,yt+3,(zf+zk)/2],2.8),bar([xL+10,yt-1,zf],[xL+10,yt+4,zf],4),bar([xL+h2-8,yt-1,zf],[xL+h2-8,yt+4,zf],4),bar([xL+8,yb+(bath?40:85),zf-1.6],[xL+8,yb+(bath?80:125),zf-1.6],2.4),bar([R-1.2,yb,zk],[R-1.2,yt,zk],2.6));
  }else{
    if(S.type==='corner')sideFixed();
    const dw=W<95?W:Math.max(55,Math.min(80,Math.round(W*.45)));
    pane([xL+.5,yb,z0],[xL+dw,yb,z0],[xL+dw,yt,z0],[xL+.5,yt,z0]);
    if(dw<W){pane([xL+dw+.6,yb,z0],[R-.5,yb,z0],[R-.5,yt,z0],[xL+dw+.6,yt,z0]);hw.push(bar([R-1.2,yb,z0],[R-1.2,yt,z0],2.6))}
    const hxg=dw<W?xL+dw+.3:R-1.5;
    hw.push(bar([hxg,yb+18,z0-.8],[hxg,yb+28,z0-.8],5),bar([hxg,yt-28,z0-.8],[hxg,yt-18,z0-.8],5),bar([xL+7,yb+88,z0-3],[xL+7,yb+128,z0-3],2.4));
  }
  panes.sort((a,b)=>tc(...mid(b[0],b[2]))[2]-tc(...mid(a[0],a[2]))[2]);
  for(const [A,B,Cc,D] of panes){
    s+=P([A,B,Cc,D],`fill="${G.f}" stroke="${G.e}" stroke-width="${ew}" stroke-linejoin="round"`);
    if(S.glass==='band')s+=P([lerp(A,B,D,0,.45),lerp(A,B,D,1,.45),lerp(A,B,D,1,.7),lerp(A,B,D,0,.7)],'fill="rgba(244,247,247,.8)"');
    s+=P([lerp(A,B,D,.08,.48),lerp(A,B,D,.42,.9),lerp(A,B,D,.54,.9),lerp(A,B,D,.2,.48)],`fill="#fff" opacity="${G.r}"`);
    s+=P([lerp(A,B,D,.08,.38),lerp(A,B,D,.6,.96),lerp(A,B,D,.64,.96),lerp(A,B,D,.12,.38)],`fill="#fff" opacity="${G.r*.8}"`);
    s+=L(A,B,`stroke="${G.e}" stroke-width="${f1(ew+1.4)}"`);
  }
  s+=hw.join('');
  s+=`<rect width="1000" height="760" fill="url(#${id}l)"/><rect width="1000" height="760" fill="url(#${id}s)"/>`;

  if(o.dims){
    const k=o.k||20;
    const dim=(a,b,t)=>{const g=seg(a,b);if(!g)return '';const [A,B]=g,dx=B[0]-A[0],dy=B[1]-A[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*8,ny=dx/l*8,mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2,w=t.length*k*.56+20,h=k*1.6;
      const ln=`M${f1(A[0])} ${f1(A[1])}L${f1(B[0])} ${f1(B[1])}M${f1(A[0]-nx)} ${f1(A[1]-ny)}L${f1(A[0]+nx)} ${f1(A[1]+ny)}M${f1(B[0]-nx)} ${f1(B[1]-ny)}L${f1(B[0]+nx)} ${f1(B[1]+ny)}`;
      return `<path d="${ln}" stroke="#fff" stroke-opacity=".85" stroke-width="5" fill="none" stroke-linecap="round"/><path d="${ln}" stroke="#1A1B19" stroke-width="1.6" fill="none"/><g transform="translate(${f1(mx)} ${f1(my)})"><rect x="${f1(-w/2)}" y="${f1(-h/2)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(h/2)}" fill="#fff" fill-opacity=".94" stroke="#1A1B19" stroke-opacity=".15"/><text text-anchor="middle" dominant-baseline="central" font-size="${f1(k)}" font-weight="500" fill="#151514">${t}</text></g>`};
    const wk=S.type==='walkin',zf=wk?z0:z0-20,xd=S.type==='front'?xL-24:xL-16;
    s+=dim([xL,.5,zf],[R,.5,zf],`${W} ס״מ`);
    s+=bath?dim([R-6,yb,z0-12],[R-6,yt,z0-12],`${H} ס״מ`):dim([xd,yb,z0-8],[xd,yt,z0-8],`${H} ס״מ`);
    if(!bath)s+=dim([xd,.5,z0],[xd,.5,DZ],`${Pd} ס״מ`);
  }
  return s;
};
return {scene,photo,hom};
})();
if(typeof module!=='undefined')module.exports=VZ;
