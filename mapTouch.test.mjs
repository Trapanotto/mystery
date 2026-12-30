import assert from 'node:assert/strict';
import {movePaper,focusPaper,fitPaper} from './js/mapTouch.js';

const start={x:0,y:0,scale:1};
for(const [w,h] of [[262,288],[371,408],[800,880]]){
  const focus={x:-w*.21,y:h*.32};
  const zoom=movePaper(start,w,h,focus,focus,2.2);
  assert(Math.abs((focus.x-zoom.x)/zoom.scale-focus.x)<1e-6);
  assert(Math.abs((focus.y-zoom.y)/zoom.scale-focus.y)<1e-6);
  const edge=movePaper(zoom,w,h,focus,{x:5000,y:-5000},10);
  assert.equal(edge.scale,3.5);
  assert.equal(edge.x,1.25*w);
  assert.equal(edge.y,-1.25*h);
  const reset=movePaper(edge,w,h,focus,focus,.01);
  assert(reset.x===0&&reset.y===0&&reset.scale===1);
}

for(const scale of [1,2.5,3.5]){
  const v=focusPaper({x:.32,y:.65},300,330,scale);
  assert.equal(v.scale,Math.max(2.5,scale));
  assert(Math.abs(v.x-.18*300*v.scale)<1e-6);
  assert(Math.abs(v.y+.15*330*v.scale)<1e-6);
  const edge=focusPaper({x:0,y:1},300,330,scale);
  assert.equal(edge.x,150*(v.scale-1));
  assert.equal(edge.y,-165*(v.scale-1));
}

for(const points of [
  [{x:.3,y:.81},{x:.33,y:.75}],
  [{x:.3,y:.81},{x:.09,y:.58},{x:.44,y:.45},{x:.26,y:.17}]
]){
  const v=fitPaper(points,270,297);
  assert(v.scale>1&&v.scale<=3);
  for(const {x,y} of points){
    assert(Math.abs(v.x+(x-.5)*270*v.scale)<135);
    assert(Math.abs(v.y+(y-.5)*297*v.scale)<148.5);
  }
}
