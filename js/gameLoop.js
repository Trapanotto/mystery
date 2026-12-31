// One outstanding callback at most. A dialog, hidden tab or lost WebGL
// context parks the loop until its owner explicitly wakes it.
export function gameLoop(blocked,draw,schedule=requestAnimationFrame){
  let previous,scheduled=false,running=false;
  function wake(){
    if(!running||scheduled||blocked())return;
    scheduled=true;
    schedule(frame);
  }
  function frame(now){
    scheduled=false;
    if(blocked()){previous=undefined;return}
    const ms=previous===undefined?0:Math.max(0,now-previous);
    previous=now;
    draw(Math.min(.06,ms/1000),ms,now);
    wake();
  }
  return {
    start(){running=true;wake()},
    resume(){previous=undefined;wake()}
  };
}
