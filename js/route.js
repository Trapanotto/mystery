// Weighted A* runs synchronously on the map or incrementally during play. Every edge uses the same X/Z
// collision order and floor transitions as walking, including stairs.
export function traverse(world,from,x,z){
  const steps=Math.max(1,Math.ceil(Math.hypot(x-from.x,z-from.z)/.16));
  let a=from.x,b=from.z,y=from.y;
  for(let i=1;i<=steps;i++){
    const nx=from.x+(x-from.x)*i/steps,nz=from.z+(z-from.z)*i/steps;
    y=world.move(a,b,nx,b,y);
    if(y===null)return null;
    y=world.move(nx,b,nx,nz,y);
    if(y===null)return null;
    a=nx;b=nz;
  }
  return y;
}

function push(queue,node){
  let i=queue.length;
  while(i){
    const p=(i-1)>>1;
    if(queue[p].score<=node.score)break;
    queue[i]=queue[p];i=p;
  }
  queue[i]=node;
}
function pop(queue){
  const first=queue[0],last=queue.pop();
  if(!queue.length)return first;
  let i=0;
  while(i*2+1<queue.length){
    let k=i*2+1;
    if(k+1<queue.length&&queue[k+1].score<queue[k].score)k++;
    if(queue[k].score>=last.score)break;
    queue[i]=queue[k];i=k;
  }
  queue[i]=last;
  return first;
}

const dirs=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]];
export function plan(world,start,point){
  return search(world,start,point,Infinity).next().value;
}

export function* search(world,start,point,budget=32){
  const room=world.indoor(point.x,point.z);
  const upper=point.upper===true||point.id==='library'||point.id==='exposure';
  const radius=point.id==='exposure'?.52:point.id==='window'?.8:point.id==='pin'?.85:1.55;
  const queue=[],visited=new Set(),best=new Map();
  const cellKey=(x,z)=>((Math.round((x-start.x)*2)+150)*280+Math.round((z-start.z)*2)+270)*2;
  function enqueue(x,z,y,prev,cell,r){
    const key=cell+Number(!!r&&y>r.y+1.5);
    if(visited.has(key))return;
    const cost=prev?prev.cost+Math.hypot(x-prev.x,z-prev.z,y-prev.y):0;
    if(cost>=(best.get(key)??Infinity))return;
    best.set(key,cost);
    const remaining=Math.hypot(point.x-x,point.z-z);
    const priority=upper&&room&&y<room.y+2.95&&!world.onFlight(room,x,z)?
      Math.hypot(room.stairX-x,room.z+1.85-z):remaining;
    push(queue,{x,y,z,key,prev,cost,score:cost+priority*1.45,remaining});
  }
  enqueue(start.x,start.z,start.y,null,cellKey(start.x,start.z),world.indoor(start.x,start.z));
  function settled(key,lowerBound){
    return visited.has(key)||(best.get(key)??Infinity)<lowerBound;
  }
  while(queue.length&&visited.size<4500){
    const p=pop(queue);
    if(visited.has(p.key))continue;
    if(visited.size&&visited.size%budget===0)yield;
    visited.add(p.key);
    const r=world.indoor(p.x,p.z);
    if(p.remaining<radius&&r===room&&
      (!r||Math.abs(p.y-r.y-(upper?3:0))<.05)&&!world.onFlight(r,p.x,p.z)){
      const path=[];
      for(let node=p;node;node=node.prev)path.push({x:node.x,y:node.y,z:node.z,left:p.cost-node.cost});
      return path.reverse();
    }
    for(const [dx,dz] of dirs){
      const x=p.x+dx*.5,z=p.z+dz*.5;
      // Reject only edges that cannot improve either reachable floor.
      // Horizontal distance bounds the 3D cost even on ramps and stairs.
      const cell=cellKey(x,z),next=world.indoor(x,z);
      const lowerBound=p.cost+(dx&&dz?Math.SQRT1_2:.5)-1e-9;
      if(settled(cell,lowerBound)&&(!next||settled(cell+1,lowerBound)))continue;
      const y=traverse(world,p,x,z);
      if(y!==null)enqueue(x,z,y,p,cell,next);
    }
  }
  return null;
}

export function guidance(world,path,player,feet){
  let nearest=0,distance=Infinity;
  for(let i=0;i<path.length;i++){
    const p=path[i],d=(player.x-p.x)**2+(feet-p.y)**2+(player.z-p.z)**2;
    if(d<distance){distance=d;nearest=i}
  }
  const start={x:player.x,y:feet,z:player.z};
  for(let i=Math.min(path.length-1,nearest+5);i>=Math.max(0,nearest-3);i--){
    const p=path[i];
    if(distance>16)break;
    const y=traverse(world,start,p.x,p.z);
    if(y===null||Math.abs(p.y-y)>.05)continue;
    const left=p.left+Math.hypot(player.x-p.x,player.z-p.z,feet-y);
    let stairs='';
    for(let j=nearest;j<=Math.min(path.length-1,nearest+7);j++){
      const q=path[j],room=world.indoor(q.x,q.z);
      if(room?.stairX!==undefined&&world.onFlight(room,q.x,q.z)){
        stairs=path[Math.min(j+1,path.length-1)].y>path[Math.max(0,j-1)].y?'Treppe ↑ OG':'Treppe ↓ EG';
        break;
      }
    }
    return {x:p.x,z:p.z,left,nearest,stairs};
  }
  return null;
}
