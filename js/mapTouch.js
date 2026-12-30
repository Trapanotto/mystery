// The paper is transformed in CSS. Picking still uses its current client
// rectangle, so the town and both floor plans share one coordinate system.
export function movePaper(view,width,height,from,to,factor){
  const scale=Math.max(1,Math.min(3.5,view.scale*factor));
  const ratio=scale/view.scale;
  const clamp=(n,size)=>Math.sign(n)*Math.min(Math.abs(n),size*(scale-1)/2);
  return {scale,x:clamp(to.x+(view.x-from.x)*ratio,width),
    y:clamp(to.y+(view.y-from.y)*ratio,height)};
}

export function focusPaper(point,width,height,scale){
  const from={x:(point.x-.5)*width,y:(point.y-.5)*height};
  return movePaper({x:0,y:0,scale:1},width,height,from,{x:0,y:0},Math.max(2.5,scale));
}

// Use the full walking path, including detours around buildings. Leave
// space around its endpoints for the position arrow and destination ring.
export function fitPaper(points,width,height){
  let left=1,right=0,top=1,bottom=0;
  for(const {x,y} of points){
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  const from={x:(left+right-1)*width/2,y:(top+bottom-1)*height/2};
  const scale=1/Math.max(right-left+.105,bottom-top+.105,1/3);
  return movePaper({x:0,y:0,scale:1},width,height,from,{x:0,y:0},scale);
}

export function mapTouch(map,tools){
  const locate=tools.querySelector('[data-zoom="locate"]');
  let location;
  function setLocation(point){
    location=point;
    locate.disabled=!point;
  }
  locate.onclick=()=>{
    if(!location)return;
    view=focusPaper(location,map.offsetWidth,map.offsetHeight,view.scale);
    paint();
  };
  const pointers=new Map(),centre={x:0,y:0};
  let view,rect,dragged=false;
  const minus=tools.querySelector('[data-zoom="out"]'),plus=tools.querySelector('[data-zoom="in"]');
  function paint(){
    map.style.transform='translate(-50%,-50%) translate('+view.x+'px,'+view.y+'px) scale('+view.scale+')';
    minus.disabled=view.scale<=1;
    plus.disabled=view.scale>=3.5;
  }
  function reset(){
    pointers.clear();view={x:0,y:0,scale:1};paint();
  }
  function zoom(factor){
    view=movePaper(view,map.offsetWidth,map.offsetHeight,centre,centre,factor);
    paint();
  }
  minus.onclick=()=>zoom(1/1.5);
  plus.onclick=()=>zoom(1.5);
  tools.querySelector('[data-zoom="reset"]').onclick=reset;
  function pair(){
    const [a,b]=pointers.values();
    if(!b)return {x:a.x,y:a.y,d:1};
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  function position(e){return {x:e.clientX-rect.x,y:e.clientY-rect.y}}
  map.addEventListener('pointerdown',e=>{
    if(!pointers.size){
      const box=map.getBoundingClientRect();
      rect={x:box.left+box.width/2-view.x,y:box.top+box.height/2-view.y,
        w:box.width/view.scale,h:box.height/view.scale};
      dragged=false;
    }
    if(pointers.size>=2)return;
    if(pointers.size)dragged=true;
    map.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,position(e));
  });
  map.addEventListener('pointermove',e=>{
    const start=pointers.get(e.pointerId);
    if(!start)return;
    const next=position(e);
    if(!dragged&&Math.hypot(next.x-start.x,next.y-start.y)<6)return;
    dragged=true;
    const from=pair();
    pointers.set(e.pointerId,next);
    const to=pair();
    view=movePaper(view,rect.w,rect.h,from,to,to.d/from.d);
    paint();
  });
  // Browsers can deliver a synthetic click after a drag or a pinch.
  map.addEventListener('click',e=>{if(dragged)e.stopImmediatePropagation()},true);
  for(const type of ['lostpointercapture','pointerup','pointercancel'])
    map.addEventListener(type,e=>pointers.delete(e.pointerId));
  window.addEventListener('resize',reset);
  reset();
  function fit(points){
    view=fitPaper(points,map.offsetWidth,map.offsetHeight);
    paint();
  }
  return {reset,setLocation,fit};
}
