/* 간단 이동판: 교사용은 키워드, 학생용은 빈 도형 — 판서하면서 채운다
   ← → : 화면 60%씩 이동   ↑ ↓ : 위아래 화면(통치·경제 / 민족 운동·문화 / 대중 운동 / 만주 / 관내)
   1~5 : 시기 바로가기   Home/End : 처음·끝   + − 0 : 확대·축소·원래대로   끌기·휠·하단 지도 : 이동
   T : 교사용·학생용   도형 누르기 : 교사용은 연도·설명 말풍선, 학생용은 그 칸만 정답 보기
   P : 펜 켜기·끄기   C : 펜 색   Backspace : 마지막 획 지우기   Delete : 펜 모두 지우기 */
const NS='http://www.w3.org/2000/svg', AXIS_H=112, HUD=52, SIDE=124, SLOT=80, PAD=16, BAND_H=40, GAP=16;
/* 색 = 세력(누가, LEAN), 모양 = 종류(무엇이, KIND) */
const COL={R:'#1F56C9',L:'#D7301F',U:'#7B3FA8',M:'#B7791F',A:'#0E8A5F',N:'#3A3731',J:'#6B5B50'};
const TINT={R:'#E3EBFB',L:'#FCE5E0',U:'#EFE5F7',M:'#FBF0DC',A:'#DAF1E6',N:'#ECE9E4',J:'#EDE8E3'};
const DIA=24;   /* 한 시점 사건의 마름모 크기 */
const KIND={
  org:{h:62,pad:48,fs:24,rx:26},
  army:{h:62,pad:58,fs:24},
  person:{h:44,pad:40,fs:20,rx:22},
  ev:{h:58,pad:44+DIA,fs:23},
  pol:{h:56,pad:46,fs:22},
  ctx:{h:56,pad:80,fs:21},
  note:{h:40,pad:28,fs:16,rx:20},
};
const LINE={...COL};
const CMAP={blue:'R',green:'A',black:'N',gray:'N',red:'L',purple:'U'};
/* 세력 목록은 데이터 파일(LEAN·ARMY_LEAN·LEAN_NAME)에 둔다. 없으면 모두 N */
const leanOf={}, armyOf={};
if(typeof LEAN!=='undefined') for(const l in LEAN) LEAN[l].forEach(t=>leanOf[t]=l);
if(typeof ARMY_LEAN!=='undefined') for(const l in ARMY_LEAN) ARMY_LEAN[l].forEach(t=>armyOf[t]=l);
const NAMES={R:'우익·민족주의',L:'사회주의·좌익',U:'좌우 합작',M:'전 민족 운동',N:'미분류',J:'일제 정책',...(typeof LEAN_NAME!=='undefined'?LEAN_NAME:{})};
const PENS=['#111111','#E0302B','#0B47A8'];
const mk=(tag,at={},parent)=>{const e=document.createElementNS(NS,tag);for(const k in at)e.setAttribute(k,at[k]);if(parent)parent.appendChild(e);return e;};
function X(y){
  for(let i=0;i<STOPS.length-1;i++){
    const [y0,x0]=STOPS[i],[y1,x1]=STOPS[i+1];
    if(y<=y1||i===STOPS.length-2) return x0+(y-y0)*(x1-x0)/(y1-y0);
  }
}
function Xinv(x){
  for(let i=0;i<STOPS.length-1;i++){
    const [y0,x0]=STOPS[i],[y1,x1]=STOPS[i+1];
    if(x<=x1||i===STOPS.length-2) return y0+(x-x0)*(y1-y0)/(x1-x0);
  }
}
const first=STOPS[0][0], last=STOPS[STOPS.length-1][0];
const fy=y=>y<0?'기원전 '+(-y):String(y);   /* 음수 연도 = 기원전 */
document.title=TITLE+(document.body.className==='student'?' (학생용)':'');
document.getElementById('ttl').textContent=TITLE;

const svg=document.getElementById('board');
const defs=mk('defs',{},svg);
for(const c in LINE){
  const m=mk('marker',{id:'ah-'+c,viewBox:'0 0 12 12',refX:10,refY:6,markerWidth:20,markerHeight:20,markerUnits:'userSpaceOnUse',orient:'auto'},defs);
  mk('path',{d:'M2,1.5 L10,6 L2,10.5',fill:'none',stroke:LINE[c],'stroke-width':2.4,'stroke-linecap':'round','stroke-linejoin':'round'},m);
}
const world=mk('g',{},svg);
const bgG=mk('g',{},world), bandG=mk('g',{},world), linkG=mk('g',{},world), nodeG=mk('g',{},world), ink=mk('g',{class:'ink'},world), tipG=mk('g',{class:'tip'},world);
const side=mk('g',{class:'side'},svg);
const axis=mk('g',{class:'axis'},svg);
const corner=mk('g',{class:'corner'},svg);

function lines(parent,text,fs,cls){
  const t=mk('text',{class:cls,'font-size':fs},parent), L=String(text).split('\n'), lh=fs*1.28;
  L.forEach((s,i)=>mk('tspan',{x:0,y:(i-(L.length-1)/2)*lh+fs*.36},t).textContent=s);
  return t;
}

/* 1. 도형 만들기 (너비는 글자에 맞춤) */
const nodes=NODES.map(([k,r,s,at,t,o={}])=>{
  const K=KIND[k];
  const lean=k==='army'?'A':(r==='gov'||r==='eco')?'J':(leanOf[t]||'N');
  const g=mk('g',{class:`node k-${k} l-${lean}`},nodeG);
  const txt=lines(g,t,K.fs,'lbl');
  if(k==='ev') txt.setAttribute('transform',`translate(${DIA/2+4},0)`);
  if(k==='army'&&armyOf[t]) txt.setAttribute('transform','translate(6,0)');
  return {k,r,s,at,t,...o,K,g,txt,lean,side:armyOf[t]};
});
const bands=BANDS.map(([r,[a,b],t,o={}])=>({r,a,b,t,...o}));

function rounded(p,r=14){
  let d=`M${p[0][0]},${p[0][1]}`;
  for(let i=1;i<p.length-1;i++){
    const [ax,ay]=p[i-1],[bx,by]=p[i],[cx,cy]=p[i+1];
    const l1=Math.hypot(bx-ax,by-ay), l2=Math.hypot(cx-bx,cy-by);
    if(!l1||!l2) continue;
    const k=Math.min(r,l1/2,l2/2);
    d+=` L${bx-(bx-ax)/l1*k},${by-(by-ay)/l1*k} Q${bx},${by} ${bx+(cx-bx)/l2*k},${by+(cy-by)/l2*k}`;
  }
  const e=p[p.length-1]; return d+` L${e[0]},${e[1]}`;
}
function shape(n){
  const {k,K,w,h,g,lean}=n, a=w/2, b=h/2, c=COL[lean];
  const fill=k!=='person'&&k!=='note'?TINT[lean]:'#fff';
  const out=[];
  if(k==='army'){
    /* 군대: 모서리를 깎은 팔각형 + 안쪽 띠(좌우) */
    const q=15;
    out.push(mk('path',{d:`M${-a+q},${-b} H${a-q} L${a},${-b+q} V${b-q} L${a-q},${b} H${-a+q} L${-a},${b-q} V${-b+q} Z`}));
    if(n.side) out.push(mk('rect',{x:-a+10,y:-b+11,width:10,height:h-22,rx:3,fill:COL[n.side],class:'side-bar'}));
  }
  else if(k==='ev'){
    /* 한 시점 사건: 왼쪽 마름모가 그 해를 찍는다 */
    out.push(mk('rect',{x:-a,y:-b,width:w,height:h,rx:8}));
    const dx=-a+14+DIA/2, r=DIA/2;
    out.push(mk('path',{d:`M${dx},${-r} L${dx+r},0 L${dx},${r} L${dx-r},0 Z`,fill:c,class:'dia'}));
  }
  else if(k==='pol'){
    /* 법령·제도 공포(한 시점): 모서리 접힌 문서 */
    const f=16;
    out.push(mk('path',{d:`M${-a},${-b} H${a-f} L${a},${-b+f} V${b} H${-a} Z`}));
    out.push(mk('path',{d:`M${a-f},${-b} V${-b+f} H${a}`,fill:'none',stroke:c,'stroke-width':2.5,'stroke-linejoin':'round',class:'fold'}));
  }
  else if(k==='ctx') out.push(mk('ellipse',{rx:a,ry:b}));
  else out.push(mk('rect',{x:-a,y:-b,width:w,height:h,rx:Math.min(b,K.rx)}));
  const e=out[0];
  e.classList.add('sh');
  e.setAttribute('stroke',k==='person'||k==='ctx'?'#8A857C':k==='note'?'#9A958C':c);e.setAttribute('fill',k==='ctx'?'#FAF9F6':fill);
  out.reverse().forEach(x=>g.insertBefore(x,g.firstChild));
}

let W=0,H=0,rowPos={},viewTops=[],FIT_H=0,pinEnd=0,pinG=null,pinSide=null;
function layout(){
  nodes.forEach(n=>{n.w=n.w||Math.max(110,Math.ceil(n.txt.getBBox().width)+n.K.pad);n.h=n.h||n.K.h;shape(n);});
  let top=AXIS_H, maxR=X(last)+120;
  ROWS.forEach(R=>{
    /* 띠: 시기 띠는 첫 줄, 나머지는 겹치지 않게 줄 쌓기 */
    const mine=bands.filter(b=>b.r===R.id), periods=mine.filter(b=>b.period), rest=mine.filter(b=>!b.period).sort((p,q)=>p.a-q.a);
    let y=top+PAD;
    periods.forEach(b=>b.y=y); if(periods.length) y+=BAND_H+4;
    const lanes=[];
    rest.forEach(b=>{let li=lanes.findIndex(e=>e<=X(b.a)-4);if(li<0){lanes.push(0);li=lanes.length-1;}lanes[li]=X(b.b);b.y=y+li*BAND_H;});
    y+=lanes.length*BAND_H+(mine.length?6:0);
    const slotTop=y;
    /* 도형: 연도 위치에 두고, 위아래로 겹치는 도형이 있으면 오른쪽으로 민다 */
    const placed=[];
    nodes.filter(n=>n.r===R.id).sort((p,q)=>p.at-q.at).forEach(n=>{
      n.cy=slotTop+SLOT/2+n.s*SLOT;
      let l=X(n.at); const want=l;
      for(let moved=true;moved;){moved=false;
        placed.forEach(o=>{if(Math.abs(o.cy-n.cy)<(o.h+n.h)/2+2&&l<o.cx+o.w/2+GAP&&l+n.w>o.cx-o.w/2-GAP){l=o.cx+o.w/2+GAP;moved=true;}});
      }
      if(l-want>40) console.warn('밀림',Math.round(l-want),n.t);
      n.cx=l+n.w/2; placed.push(n);
      n.g.setAttribute('transform',`translate(${n.cx},${n.cy})`);
      maxR=Math.max(maxR,l+n.w+60);
    });
    const bottom=slotTop+R.slots*SLOT+PAD;
    rowPos[R.id]={top,bottom,slotTop};
    top=bottom+4;
  });
  W=Math.ceil(maxR); H=top+40;
  /* 배경: 줄 구분선, 칸 구분선, 연도 안내선 */
  mk('rect',{x:-5000,y:-5000,width:W+10000,height:H+10000,fill:'#fff'},bgG);
  MAJOR.forEach(y=>mk('line',{x1:X(y),y1:AXIS_H,x2:X(y),y2:H,class:'guide'},bgG));
  ROWS.forEach((R,ri)=>{
    const P=rowPos[R.id];
    if(ri) mk('line',{x1:-5000,y1:P.top-2,x2:W+5000,y2:P.top-2,class:'rowdiv'},bgG);
    (R.subs||[]).forEach(([,a],i)=>{if(i){const y=P.slotTop+a*SLOT-4;mk('line',{x1:0,y1:y,x2:W,y2:y,class:'subdiv'},bgG);}});
  });
  /* 띠 */
  bands.forEach(b=>{
    const x0=X(b.a), x1=X(b.b), g=mk('g',{class:'band '+(b.period?'period':'long')+' r-'+b.r},bandG);
    const bh=BAND_H-8, my=b.y+bh/2;
    if(b.period) mk('rect',{x:x0,y:b.y,width:x1-x0,height:bh,rx:6,class:'bsh'},g);
    else{
      /* 기간 막대: 양 끝 굵은 막대로 시작·끝을 표시 */
      mk('rect',{x:x0,y:b.y+2,width:x1-x0,height:bh-4,rx:3,class:'bsh'},g);
      mk('rect',{x:x0,y:b.y-2,width:6,height:bh+4,rx:2,class:'bcap'},g);
      mk('rect',{x:x1-6,y:b.y-2,width:6,height:bh+4,rx:2,class:'bcap'},g);
    }
    if(!b.period&&b.yr){const e=mk('text',{class:'byr',x:x1-14,y:my+5},g);e.textContent=String(b.yr).split(/[–-]/)[1]?'~'+String(b.yr).split(/[–-]/)[1]:'';}
    const t=mk('text',{class:'blbl',x:x0+14,y:my+7},g); t.textContent=b.t;
    Object.assign(b,{g,txt:t,x0,x1,tw:t.getComputedTextLength()});
  });
  /* 연결선 */
  const box=id=>{const n=nodes.find(n=>n.id===id); if(!n){console.warn('오류 연결 id 없음: '+id); throw new Error('연결 id 없음: '+id);} return {l:n.cx-n.w/2,r:n.cx+n.w/2,t:n.cy-n.h/2,b:n.cy+n.h/2,cx:n.cx,cy:n.cy};};
  LINKS.forEach(L=>{
    let p;
    if(L.pts) p=L.pts(box);
    else{
      const A=box(L.f), B=box(L.t);
      if(!L.v&&Math.abs(A.cy-B.cy)<4) p=[[A.r,A.cy],[B.l,B.cy]];
      else if(L.v||B.l<A.r+30){
        const x=Math.max(Math.max(A.l,B.l)+24,Math.min(Math.min(A.r,B.r)-24,(A.cx+B.cx)/2));
        p=B.t>A.b?[[x,A.b],[x,B.t]]:[[x,A.t],[x,B.b]];
      }
      else{const mx=Math.min(A.r+26,(A.r+B.l)/2);p=[[A.r,A.cy],[mx,A.cy],[mx,B.cy],[B.l,B.cy]];}
    }
    /* 계보선 색 = 출발한 세력 */
    const src=L.f&&nodes.find(n=>n.id===L.f);
    const c=L.c?CMAP[L.c]:src?src.lean:'N', at={class:'link'+(L.dash?' dash':''),stroke:LINE[c]};
    if(L.a!==0){
      const e=p[p.length-1], q=p[p.length-2], len=Math.hypot(e[0]-q[0],e[1]-q[1])||1;
      p[p.length-1]=[e[0]-(e[0]-q[0])/len*4,e[1]-(e[1]-q[1])/len*4];
      at['marker-end']=`url(#ah-${c})`;
    }
    at.d=rounded(p); mk('path',at,linkG);
  });
  /* 왼쪽 줄 이름 */
  mk('rect',{x:0,y:-5000,width:SIDE,height:H+10000,class:'sidebg'},side);
  ROWS.forEach(R=>{
    const P=rowPos[R.id], hasSub=!!R.subs, lw=hasSub?54:SIDE-12;
    mk('rect',{x:6,y:P.top+4,width:lw,height:P.bottom-P.top-8,rx:8,class:'slab'},side);
    lines(mk('g',{transform:`translate(${6+lw/2},${(P.top+P.bottom)/2})`},side),R.lab,hasSub?17:19,'slabt');
    (R.subs||[]).forEach(([t,a,b])=>{
      const y0=P.slotTop+a*SLOT, y1=P.slotTop+(b+1)*SLOT-6;
      mk('rect',{x:66,y:y0,width:SIDE-72,height:y1-y0,rx:6,class:'ssub'},side);
      lines(mk('g',{transform:`translate(${66+(SIDE-72)/2},${(y0+y1)/2})`},side),t,14,'ssubt');
    });
  });
  /* 연도 축 */
  mk('rect',{x:-5000,y:0,width:W+10000,height:AXIS_H,class:'axbg'},axis);
  mk('line',{x1:X(first),y1:62,x2:X(last),y2:62,class:'rail'},axis);
  for(let y=first;y<=last;y++){
    const x=X(y), major=MAJOR.includes(y), gap=Math.min(X(y+1)-x,x-X(y-1));
    if(!major&&gap<4) continue;   /* 크게 줄인 구간은 눈금 생략 */
    mk('line',{x1:x,y1:major?50:55,x2:x,y2:62,class:'tk'},axis);
    if(major) mk('text',{x,y:44,class:'yr major'},axis).textContent=fy(y);
    else if(gap>=70) mk('text',{x,y:50,class:'yr'},axis).textContent=fy(y);
  }
  WORLD.forEach(([y,t])=>mk('text',{x:X(y),y:18,class:'wev'},axis).textContent=`${t} (${fy(y)})`);
  WORLD_MAJOR.forEach(([y,t])=>{mk('circle',{cx:X(y),cy:62,r:6,class:'wdot'},axis);mk('text',{x:X(y),y:92,class:'wev major'},axis).textContent=t;});
  mk('rect',{x:0,y:0,width:SIDE,height:AXIS_H,class:'axbg'},corner);
  lines(mk('g',{transform:`translate(${SIDE/2},${AXIS_H/2})`},corner),(typeof CORNER==='string'?CORNER:'연표'),19,'slabt');
  /* 위아래 화면: 가장 높은 화면이 꽉 차게 배율을 정한다 */
  /* 맨 위 줄 고정: ROWS[0].pin 이 참이면 그 줄(정권 띠 등)을 연도 축 아래에 붙여 두고, VIEWS 에는 넣지 않는다 */
  const PR=ROWS[0]&&ROWS[0].pin?ROWS[0]:null;
  pinEnd=PR?rowPos[PR.id].bottom+4:AXIS_H;
  if(PR){
    const P=rowPos[PR.id];
    pinG=mk('g',{class:'pin'},svg); pinSide=mk('g',{class:'pinside'},svg);
    mk('rect',{x:-5000,y:P.top-2,width:W+10000,height:P.bottom-P.top+4,fill:'#fff'},pinG);
    mk('line',{x1:-5000,y1:P.bottom+2,x2:W+5000,y2:P.bottom+2,class:'rowdiv'},pinG);
    bands.filter(b=>b.r===PR.id).forEach(b=>{b.pin=true;pinG.appendChild(b.g);});
    nodes.filter(n=>n.r===PR.id).forEach(n=>{n.pin=true;pinG.appendChild(n.g);});
    mk('rect',{x:0,y:P.top-2,width:SIDE,height:P.bottom-P.top+4,class:'sidebg'},pinSide);
    mk('rect',{x:6,y:P.top+4,width:SIDE-12,height:P.bottom-P.top-8,rx:8,class:'slab'},pinSide);
    lines(mk('g',{transform:`translate(${SIDE/2},${(P.top+P.bottom)/2})`},pinSide),PR.lab,19,'slabt');
    svg.insertBefore(pinG,axis); svg.insertBefore(pinSide,axis);
  }
  viewTops=VIEWS.map(([,ids])=>rowPos[ids[0]].top-pinEnd);
  FIT_H=Math.max(...VIEWS.map(([,ids])=>rowPos[ids[ids.length-1]].bottom-rowPos[ids[0]].top))+pinEnd+6;
  buildMap();
}

/* 2. 말풍선 (교사용): 연도와 설명 */
function tipOf(el){
  const n=nodes.find(n=>n.g===el);
  if(n) return {key:n,yr:n.yr,d:n.d,cx:n.cx,top:n.cy-n.h/2+(n.pin?panY:0),bot:n.cy+n.h/2+(n.pin?panY:0)};
  const b=bands.find(b=>b.g===el);
  if(b) return {key:b,yr:b.yr,d:b.d,cx:(Math.max(b.x0,panX+SIDE)+Math.min(b.x1,panX+viewW()))/2,top:b.y+(b.pin?panY:0),bot:b.y+BAND_H-8+(b.pin?panY:0)};
}
function showTip(T){
  const same=T&&tipG._k===T.key;
  tipG.innerHTML=''; tipG._k=null;
  if(!T||same) return;
  const rows=[T.yr!=null?String(T.yr):'',...(T.d||'').split('\n')].filter(Boolean);
  if(!rows.length) return;
  tipG._k=T.key;
  const g=mk('g',{},tipG), bg=mk('rect',{rx:10,class:'tipbg'},g), t=mk('text',{class:'tipt'},g);
  rows.forEach((s,i)=>{const sp=mk('tspan',{x:0,dy:i?28:0},t);sp.textContent=s;if(!i&&T.yr!=null)sp.setAttribute('class','tipyr');});
  const bb=t.getBBox(), w=bb.width+32, h=bb.height+20;
  bg.setAttribute('x',-16); bg.setAttribute('y',bb.y-10); bg.setAttribute('width',w); bg.setAttribute('height',h);
  const y=T.top-h-12>panY+pinEnd+6?T.top-h-12:T.bot+12;
  const x=Math.max(panX+SIDE+8,Math.min(T.cx-w/2,panX+viewW()-w-8));
  g.setAttribute('transform',`translate(${x+16},${y-bb.y+10})`);
}

/* 3. 보기 상태 */
let z=1,s=1,panX=0,panY=0,anim=null;
const viewW=()=>innerWidth/s, viewH=()=>(innerHeight-HUD)/s;
function clamp(){
  panX=Math.max(0,Math.min(panX,Math.max(0,W-viewW())));
  panY=Math.max(0,Math.min(panY,Math.max(0,H-viewH())));
}
function curView(){let v=0;viewTops.forEach((t,i)=>{if(panY>=Math.min(t,H-viewH())-10)v=i;});return v;}
const nowEl=document.getElementById('now');
function render(){
  if(!W) return;
  clamp();
  world.setAttribute('transform',`translate(${-panX*s},${-panY*s}) scale(${s})`);
  axis.setAttribute('transform',`translate(${-panX*s},0) scale(${s})`);
  side.setAttribute('transform',`translate(0,${-panY*s}) scale(${s})`);
  if(pinG){pinG.setAttribute('transform',`translate(${-panX*s},0) scale(${s})`);pinSide.setAttribute('transform',`scale(${s})`);}
  corner.setAttribute('transform',`scale(${s})`);
  svg.classList.toggle('stuck',panY>2);
  /* 띠 이름이 화면 왼쪽 밖으로 나가지 않게 */
  const vl=panX+SIDE+14;
  bands.forEach(b=>b.txt.setAttribute('x',Math.max(b.x0+14,Math.min(vl,b.x1-b.tw-14))));
  const win=map.querySelector('.win');
  if(win){win.style.left=(panX/W*100)+'%';win.style.width=(Math.min(1,viewW()/W)*100)+'%';}
  const yr=Math.floor(Xinv(panX+SIDE+(viewW()-SIDE)/2));
  nowEl.textContent=VIEWS[curView()][0]+(document.body.className==='teacher'?` · ${fy(yr)}년 무렵`:'');
}
function rescale(){if(FIT_H){s=(innerHeight-HUD)/FIT_H*z;render();}}
function goTo(x,y=panY){
  cancelAnimationFrame(anim);
  const x0=panX,y0=panY,t0=performance.now(),D=450;
  const tx=Math.max(0,Math.min(x,W-viewW())), ty=Math.max(0,Math.min(y,Math.max(0,H-viewH())));
  const step=t=>{const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);panX=x0+(tx-x0)*e;panY=y0+(ty-y0)*e;render();if(k<1)anim=requestAnimationFrame(step);};
  anim=requestAnimationFrame(step);
}
function vmove(d){const v=Math.max(0,Math.min(VIEWS.length-1,curView()+d));goTo(panX,viewTops[v]);}
function zoom(f){if(!FIT_H)return;const cx=panX+viewW()/2;z=Math.max(0.4,Math.min(3,z*f));s=(innerHeight-HUD)/FIT_H*z;panX=cx-viewW()/2;render();}
const yearX=y=>X(y)-SIDE-30;

/* 4. 하단 지도 */
const map=document.getElementById('map');
function buildMap(){
  map.innerHTML=SECTIONS.map(([a,b,t],i)=>`<div class="seg s${i}" style="left:${X(a)/W*100}%;width:${(X(Math.min(b,last))-X(a))/W*100}%">${i+1} ${t}</div>`).join('')+'<div class="win"></div>';
}
function mapJump(ev){const r=map.getBoundingClientRect();panX=(ev.clientX-r.left)/r.width*W-viewW()/2;render();}
let mapDrag=false;
map.addEventListener('pointerdown',e=>{mapDrag=true;map.setPointerCapture(e.pointerId);cancelAnimationFrame(anim);mapJump(e);});
map.addEventListener('pointermove',e=>{if(mapDrag)mapJump(e);});
map.addEventListener('pointerup',()=>mapDrag=false);

/* 5. 펜 */
let pen=false,penC=0,stroke=null;
const penBtn=document.getElementById('pen'), colBtn=document.getElementById('pcol');
function setPen(on){pen=on;penBtn.classList.toggle('on',on);svg.classList.toggle('penmode',on);}
function setCol(i){penC=i%PENS.length;colBtn.style.background=PENS[penC];}
const wpt=e=>{const r=svg.getBoundingClientRect();return [((e.clientX-r.left)/s+panX).toFixed(1),((e.clientY-r.top)/s+panY).toFixed(1)];};
penBtn.onclick=()=>setPen(!pen);
colBtn.onclick=()=>{setCol(penC+1);setPen(true);};
const undo=()=>ink.lastChild&&ink.lastChild.remove();
document.getElementById('undo').onclick=undo;
document.getElementById('clear').onclick=()=>{if(ink.childNodes.length&&confirm('펜 글씨를 모두 지울까요?'))ink.innerHTML='';};

/* 6. 끌기·누르기 */
let drag=null;
svg.addEventListener('pointerdown',e=>{
  cancelAnimationFrame(anim); svg.setPointerCapture(e.pointerId);
  if(pen){const [x,y]=wpt(e);stroke={el:mk('path',{d:`M${x},${y}`,stroke:PENS[penC]},ink),d:`M${x},${y}`};return;}
  drag={x:e.clientX,y:e.clientY,px:panX,py:panY,moved:false,hit:e.target.closest('.node,.band')};
  svg.classList.add('drag');
});
svg.addEventListener('pointermove',e=>{
  if(stroke){const [x,y]=wpt(e);stroke.d+=` L${x},${y}`;stroke.el.setAttribute('d',stroke.d);return;}
  if(!drag) return;
  const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)>6) drag.moved=true;
  panX=drag.px-dx/s; panY=drag.py-dy/s; render();
});
function endPointer(){
  if(stroke){stroke=null;return;}
  if(drag&&!drag.moved){
    const h=drag.hit;
    if(!h) showTip(null);
    else if(document.body.className==='student') h.classList.toggle('show');
    else showTip(tipOf(h));
  }
  drag=null; svg.classList.remove('drag');
}
svg.addEventListener('pointerup',endPointer); svg.addEventListener('pointercancel',endPointer);
svg.addEventListener('wheel',e=>{
  e.preventDefault(); cancelAnimationFrame(anim);
  if(e.ctrlKey){zoom(e.deltaY<0?1.1:1/1.1);return;}
  if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)) panX+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)/s;
  else panY+=e.deltaY/s;
  render();
},{passive:false});

/* 7. 키·버튼 */
addEventListener('keydown',e=>{
  const k=e.key;
  if(k==='ArrowRight'||k==='PageDown'||k===' ') goTo(panX+viewW()*0.6);
  else if(k==='ArrowLeft'||k==='PageUp') goTo(panX-viewW()*0.6);
  else if(k==='ArrowDown') vmove(1);
  else if(k==='ArrowUp') vmove(-1);
  else if(k==='Home') goTo(0);
  else if(k==='End') goTo(W);
  else if(/^[1-9]$/.test(k)&&SECTIONS[+k-1]) goTo(yearX(SECTIONS[+k-1][0]));
  else if(k==='+'||k==='=') zoom(1.2);
  else if(k==='-'||k==='_') zoom(1/1.2);
  else if(k==='0'){z=1;rescale();}
  else if(k==='t'||k==='T') toggleMode();
  else if(k==='p'||k==='P') setPen(!pen);
  else if(k==='c'||k==='C'){setCol(penC+1);setPen(true);}
  else if(k==='Backspace') undo();
  else if(k==='Delete') document.getElementById('clear').click();
  else if(k==='Escape'){setPen(false);showTip(null);}
  else return;
  e.preventDefault();
});
document.getElementById('prev').onclick=()=>goTo(panX-viewW()*0.6);
document.getElementById('next').onclick=()=>goTo(panX+viewW()*0.6);
document.getElementById('up').onclick=()=>vmove(-1);
document.getElementById('down').onclick=()=>vmove(1);
document.getElementById('zin').onclick=()=>zoom(1.2);
document.getElementById('zout').onclick=()=>zoom(1/1.2);
const modeEl=document.getElementById('mode');
function setMode(m){
  document.body.className=m; modeEl.textContent=m==='teacher'?'교사용':'학생용';
  document.querySelectorAll('.show').forEach(g=>g.classList.remove('show')); showTip(null); render();
}
function toggleMode(){setMode(document.body.className==='teacher'?'student':'teacher');}
modeEl.onclick=toggleMode;

/* 8. 범례 (L 키) */
const legend=document.getElementById('legend');
const sw=(k,l)=>{const s=`<svg width="46" height="26" viewBox="-23 -13 46 26">`, c=COL[l];
  if(k==='army') return s+`<path d="M-15,-11 H15 L21,-5 V5 L15,11 H-15 L-21,5 V-5 Z" fill="${TINT.A}" stroke="${COL.A}" stroke-width="3.5"/>${l!=='A'?`<rect x="-17" y="-6" width="5" height="12" rx="1.5" fill="${c}"/>`:''}</svg>`;
  if(k==='ev') return s+`<rect x="-21" y="-11" width="42" height="22" rx="4" fill="${TINT[l]}" stroke="${c}" stroke-width="2"/><path d="M-12,-8 L-4,0 L-12,8 L-20,0 Z" fill="${c}"/></svg>`;
  if(k==='pol') return s+`<path d="M-20,-11 H12 L20,-3 V11 H-20 Z" fill="${TINT[l]}" stroke="${c}" stroke-width="2.5"/></svg>`;
  if(k==='band') return s+`<rect x="-21" y="-6" width="42" height="12" fill="${TINT.J}" stroke="${c}" stroke-width="1.5"/><rect x="-22" y="-9" width="4" height="18" fill="${c}"/><rect x="18" y="-9" width="4" height="18" fill="${c}"/></svg>`;
  return s+`<rect x="-21" y="-11" width="42" height="22" rx="11" fill="${TINT[l]}" stroke="${c}" stroke-width="3"/></svg>`;};
/* 판에 실제로 쓰인 세력만 보인다 */
const used=new Set(nodes.map(n=>n.lean)), sides=new Set(nodes.map(n=>n.side).filter(Boolean));
const item=(k,l,t)=>`<span>${sw(k,l)}${t}</span>`;
legend.innerHTML='<b>'+(typeof LEAN_TITLE!=='undefined'?LEAN_TITLE:'색 = 세력')+'</b>'
  +['R','L','U','M','N'].filter(l=>used.has(l)).map(l=>item(l==='M'?'ev':'org',l,NAMES[l])).join('')
  +(used.has('A')?item('army','A','군대 (초록)'):'')
  +['R','L'].filter(l=>sides.has(l)).map(l=>item('army',l,l==='R'?'우익 계열 군대':'좌익 계열 군대')).join('')
  +(used.has('J')?item('pol','J',NAMES.J):'')
  +'<b>모양 = 종류</b>'+item('org','R','단체·정당')+item('ev','R','한 시점 사건')+item('pol','J','법령·제도 공포')
  +(bands.some(b=>!b.period)?item('band','J','유지 기간 정책'):'');
document.getElementById('lg').onclick=()=>legend.classList.toggle('off');
addEventListener('keydown',e=>{if(e.key==='l'||e.key==='L')legend.classList.toggle('off');});
addEventListener('resize',rescale);
setCol(0); setMode(document.body.className||'teacher');
(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>{
  const q=new URLSearchParams(location.search);
  if(q.get('z')) z=+q.get('z');
  layout(); rescale();
  if(q.get('year')) panX=yearX(+q.get('year'));
  if(q.get('view')&&viewTops[+q.get('view')-1]!=null) panY=viewTops[+q.get('view')-1];
  render();
  if(q.get('tip')){const n=nodes.find(n=>n.id===q.get('tip'));if(n)showTip(tipOf(n.g));}
});
