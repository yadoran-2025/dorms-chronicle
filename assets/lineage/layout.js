// Lineage first: a successor stays on its predecessor's height, splits fan out,
// merges meet in the middle, and a group's activities hang beside it.
const KIND={단체:'org',군대:'army',사건:'ev'};
const LEAN={우익:'R',좌익:'L',합작:'U'};
const RANK={계승:0,통합:1,분열:2,산하:3,활동:4};
const LINE_GAP=56, YEAR_MIN=70, BOX_GAP=20;
const rows=text=>text.trim().split('\n').map(line=>line.split('|').map(s=>s.trim()));
const label=name=>name.replace(/#\d+$/,'');
const width=(name,kind)=>Math.round(Math.max(110,[...label(name)].reduce((n,c)=>n+23*(c.charCodeAt(0)>127?1:.62),0)+(kind==='ev'?68:56)));

export function parseRegion(region){
 const items=rows(region.items).map(([name,year,kind,color])=>({name,year:Number(year),kind:KIND[kind]||'org',lean:LEAN[color]||''}));
 const byName=new Map(items.map(i=>[i.name,i]));
 const links=rows(region.links).map(([from,type,to])=>{
  if(!byName.has(from)||!byName.has(to))throw Error(`표에 없는 이름입니다: ${byName.has(from)?to:from}`);
  return {from,type,to};
 });
 return {items,byName,links};
}

// Left edges: a box sits at its year, but never closer than one arrow to its predecessor.
function placeAcross(regions){
 const all=regions.flatMap(r=>r.items.map(item=>({item,region:r})));
 for(const {item} of all)item.w=width(item.name,item.kind);
 const years=[...new Set(all.map(a=>a.item.year))];
 const first=Math.min(...years),last=Math.max(...years);
 const stops=[];
 let start=140,floor=140;
 for(let year=first;year<=last;year++){
  start=Math.max(start,floor);
  stops.push([year,start]);
  const waiting=all.filter(a=>a.item.year===year);
  let latest=start;
  while(waiting.length){
   const next=waiting.findIndex(a=>!a.region.links.some(l=>l.to===a.item.name&&a.region.byName.get(l.from).x===undefined&&waiting.some(w=>w.item.name===l.from&&w.region===a.region)));
   const {item,region}=waiting.splice(Math.max(next,0),1)[0];
   const before=region.links.filter(l=>l.to===item.name).map(l=>region.byName.get(l.from)).filter(p=>p.x!==undefined);
   item.x=Math.max(start,...before.map(p=>p.x+p.w+LINE_GAP));
   latest=Math.max(latest,item.x);
  }
  floor=latest+(latest>start?60:0);
  start+=YEAR_MIN;
 }
 stops.push([last+1,Math.max(start,...all.map(a=>a.item.x+a.item.w+60))]);
 return stops;
}

function components({items,links}){
 const parent=new Map(items.map(i=>[i.name,i.name]));
 const root=n=>parent.get(n)===n?n:root(parent.get(n));
 for(const l of links)parent.set(root(l.from),root(l.to));
 const groups=new Map();
 for(const item of items){
  const key=root(item.name);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(item);
 }
 return [...groups.values()];
}

const touches=(spans,from,to,gap)=>(spans||[]).some(([a,b])=>from<b+gap&&to>a-gap);
const add=(map,slot,span)=>map.set(slot,[...(map.get(slot)||[]),span]);
const BEND=26;

// Where an arrow turns: just after the source when it branches, just before the target when lines merge.
export const bendAt=(from,to,merging)=>merging?Math.max(from.r+8,to.l-BEND):Math.min(from.r+BEND,(from.r+to.l)/2);

// The stretches of an arrow, as [slot, left, right].
function arrow(parent,child,slot,merging){
 const start=parent.item.x+parent.item.w,end=child.x;
 if(parent.slot===slot)return [[slot,start,end]];
 const bend=bendAt({r:start},{l:end},merging);
 const lines=[[parent.slot,start,bend],[slot,bend,end]];
 for(let s=Math.min(parent.slot,slot)+1;s<Math.max(parent.slot,slot);s++)lines.push([s,bend,bend]);
 return lines;
}

// Boxes may not cover each other or an arrow, and an arrow may not pass behind a box.
const free=(boxes,lines,slot,item,arrows)=>
 !touches(boxes.get(slot),item.x,item.x+item.w,BOX_GAP)&&!touches(lines.get(slot),item.x,item.x+item.w,4)&&
 arrows.every(([s,a,b])=>!touches(boxes.get(s),a+2,b-2,2));

function placeDown(region){
 const allBoxes=new Map(),allLines=new Map();
 let height=0;
 for(const group of components(region)){
  const boxes=new Map(),lines=new Map(),done=new Map();
  let roots=0;
  // The lineage is laid first; activities then fill the space around its lines.
  const activity=item=>region.links.some(l=>l.to===item.name&&l.type==='활동');
  for(const item of [...group].sort((a,b)=>activity(a)-activity(b)||a.x-b.x||group.indexOf(a)-group.indexOf(b))){
   const into=region.links.filter(l=>l.to===item.name&&done.has(l.from));
   const merging=into.length>1;
   let want,side=1;
   if(!into.length){want=roots*2;roots++;}
   else if(merging){
    want=Math.round(into.reduce((n,l)=>n+done.get(l.from).slot,0)/into.length);
   }else{
    const [{from,type}]=into,before=done.get(from);
    const family=region.links.filter(l=>l.from===from).sort((a,b)=>RANK[a.type]-RANK[b.type]);
    const splits=family.filter(l=>l.type==='분열');
    side=before.side;
    if(type==='분열'&&splits.length>1&&splits.length===family.length){
     const index=splits.findIndex(l=>l.to===item.name);
     const offset=splits.length===2?(index?1:-1):index-Math.floor(splits.length/2);
     want=before.slot+offset;side=Math.sign(offset)||1;
    }else if(type==='활동'){
     // Each activity gets its own height, so two never read as cause and result.
     const index=family.filter(l=>l.type==='활동').findIndex(l=>l.to===item.name);
     want=before.slot+side*(index+1);
    }else want=before.slot+(family[0].to===item.name?0:side);
   }
   const arrowsAt=slot=>into.flatMap(l=>arrow(done.get(l.from),item,slot,merging));
   let slot=want;
   for(let step=1;step<40&&!free(boxes,lines,slot,item,arrowsAt(slot));step++)
    slot=want+(step%2?side:-side)*Math.ceil(step/2);
   add(boxes,slot,[item.x,item.x+item.w]);
   for(const [s,a,b] of arrowsAt(slot))add(lines,s,[a,b]);
   done.set(item.name,{slot,side,item});
  }
  const used=[...boxes.keys(),...lines.keys()];
  const low=Math.min(...used);
  const fits=shift=>{
   const move=slot=>slot-low+shift;
   return [...boxes].every(([slot,spans])=>spans.every(([a,b])=>
     !touches(allBoxes.get(move(slot)),a,b,BOX_GAP)&&!touches(allBoxes.get(move(slot)-1),a,b,BOX_GAP)&&!touches(allLines.get(move(slot)),a,b,4)))&&
    [...lines].every(([slot,spans])=>spans.every(([a,b])=>!touches(allBoxes.get(move(slot)),a+2,b-2,2)));
  };
  let shift=0;
  while(!fits(shift))shift++;
  for(const [slot,spans] of boxes)for(const span of spans)add(allBoxes,slot-low+shift,span);
  for(const [slot,spans] of lines)for(const span of spans)add(allLines,slot-low+shift,span);
  for(const {slot,item} of done.values()){item.slot=slot-low+shift;height=Math.max(height,item.slot+1);}
 }
 return height;
}

export function route(from,to,merging){
 if(Math.abs(from.cy-to.cy)<4)return [[from.r,from.cy],[to.l,to.cy]];
 const x=bendAt(from,to,merging);
 return [[from.r,from.cy],[x,from.cy],[x,to.cy],[to.l,to.cy]];
}

export function buildLineage(config){
 const regions=config.map(r=>({...r,...parseRegion(r)}));
 const stops=placeAcross(regions);
 const yearAt=x=>{
  let i=0;
  while(i<stops.length-2&&x>stops[i+1][1])i++;
  const [y0,x0]=stops[i],[y1,x1]=stops[i+1];
  return y0+(x-x0)*(y1-y0)/(x1-x0);
 };
 const ROWS=[],NODES=[],LINKS=[],lean={R:[],L:[],U:[],M:[]},army={R:[],L:[]};
 regions.forEach((region,r)=>{
  const slots=placeDown(region);
  ROWS.push({id:'r'+r,lab:region.label,slots});
  const id=name=>`r${r}:${name}`;
  for(const item of region.items){
   const how=region.links.filter(l=>l.to===item.name).map(l=>`${label(l.from)} → (${l.type})`);
   NODES.push([item.kind,'r'+r,item.slot,yearAt(item.x),label(item.name),{id:id(item.name),w:item.w,yr:item.year,d:how.join('\n')}]);
   if(item.lean)(item.kind==='army'?army:lean)[item.lean]?.push(label(item.name));
  }
  for(const l of region.links){
   const merging=region.links.filter(o=>o.to===l.to).length>1;
   const f=id(l.from),t=id(l.to);
   LINKS.push({f,t,merging,...(l.type==='활동'?{dash:1}:{}),pts:B=>route(B(f),B(t),merging)});
  }
 });
 const first=stops[0][0],last=stops.at(-1)[0];
 const MAJOR=[];
 for(let y=first;y<last;y++)if(y%5===0)MAJOR.push(y);
 return {TITLE:'일제 강점기 단체 계보',CORNER:'단체\n계보',STOPS:stops.map(([y,x])=>[y,Math.round(x)]),MAJOR,WORLD:[],
  WORLD_MAJOR:[],SECTIONS:[[first,1920,'1910년대'],[1920,1931,'1920년대'],[1931,1937,'1930년대'],[1937,last,'전시 체제기']],
  ROWS,VIEWS:ROWS.map(r=>[r.lab.replace('\n',' '),[r.id]]),BANDS:[],NODES,LINKS,
  LEAN:lean,LEAN_NAME:{R:'우익·민족주의',L:'사회주의·좌익',U:'좌우 합작',N:'사건'},ARMY_LEAN:army};
}
