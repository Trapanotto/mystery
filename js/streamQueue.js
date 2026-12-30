// Separate lanes prevent a glTF waiting for its own textures from blocking
// those textures. A slot covers download through installation, not just fetch.
export function streamQueue(frame){
  const limits={model:2,image:2};
  const active={model:0,image:0};
  const pending=[],steps=[];
  let scheduled=false;
  function wake(){
    if(!scheduled&&(steps.length||pending.some(job=>active[job.kind]<limits[job.kind]))){
      scheduled=true;
      frame(run);
    }
  }
  function run(){
    scheduled=false;
    // Run one parse, upload or installation per turn. Never await a step
    // here: a parser can itself enqueue image work.
    let job=steps.shift();
    if(!job){
      let next=-1,score=Infinity;
      for(let i=0;i<pending.length;i++){
        const item=pending[i];
        if(active[item.kind]>=limits[item.kind])continue;
        const rank=item.priority();
        if(rank<score){score=rank;next=i}
      }
      if(next<0)return;
      job=pending.splice(next,1)[0];
      active[job.kind]++;
    }
    Promise.resolve().then(job.task).then(job.resolve,job.reject).finally(()=>{
      if(job.kind)active[job.kind]--;
      wake();
    });
    wake();
  }
  return (kind,task,priority=()=>0)=>new Promise((resolve,reject)=>{
    (kind?pending:steps).push({kind,task,priority,resolve,reject});
    wake();
  });
}

// A new animation tick is required between jobs. Yield the tick itself
// to the game and input handlers before starting the background task.
export const enqueue=streamQueue(run=>requestAnimationFrame(()=>setTimeout(run,0)));
