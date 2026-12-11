import assert from 'node:assert/strict';
import test from 'node:test';
import {buildLineage,route} from '../assets/lineage/layout.js';
import japan from '../assets/lineage/sample-japan.js';

const board=buildLineage(japan);
const node=name=>board.NODES.find(n=>n[4]===name);
const boxes=board.NODES.map(([, row,slot,at,name,{id,w}])=>{
 const [y0,x0]=board.STOPS.findLast(s=>s[0]<=at),[y1,x1]=board.STOPS.find(s=>s[0]>at);
 const l=x0+(at-y0)*(x1-x0)/(y1-y0),cy=slot*80;
 return {id,name,row,slot,l,r:l+w,cy,t:cy-31,b:cy+31};
});

test('a straight succession keeps one height',()=>{
 const chain=['의열단','황푸 군관 학교 입교','조선 혁명 간부 학교','민족 혁명당'].map(node);
 assert.equal(new Set(chain.map(n=>n[2])).size,1);
});
test('activities of one group never share a height',()=>{
 assert.equal(new Set(['김익상 의거','김상옥 의거','나석주 의거'].map(n=>node(n)[2])).size,3);
});
test('boxes do not overlap',()=>{
 for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1))
  assert.ok(a.row!==b.row||a.slot!==b.slot||a.r<=b.l+1||b.r<=a.l+1,a.name+' / '+b.name);
});
test('no arrow passes behind another box',()=>{
 const find=id=>boxes.find(box=>box.id===id);
 const hidden=[];
 for(const link of board.LINKS){
  const from=find(link.f),to=find(link.t);
  const points=route(from,to,link.merging);
  for(let i=1;i<points.length;i++){
   const [[ax,ay],[bx,by]]=[points[i-1],points[i]];
   for(const box of boxes)if(box!==from&&box!==to&&box.row===from.row&&
    Math.max(ax,bx)>box.l+1&&Math.min(ax,bx)<box.r-1&&Math.max(ay,by)>box.t+1&&Math.min(ay,by)<box.b-1)
    hidden.push(`${from.name} → ${to.name} : ${box.name}`);
  }
 }
 assert.deepEqual(hidden,[]);
});
test('an unknown name in a link is reported',()=>{
 assert.throws(()=>buildLineage([{label:'x',items:'가|1920|단체|',links:'가|계승|나'}]),/나/);
});
