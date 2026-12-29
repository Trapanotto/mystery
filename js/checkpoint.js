const key='reservoir.position.1';
const inBounds=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>-33&&x<39&&z>-98&&z<34;

// Reconstruct floor height from the current layout. Never spawn at a height
// supplied by storage, or in a wall or furnishing after a layout revision.
export function validate(world,state){
  if(!state)return null;
  const {x,z,yaw,pitch,level,house}=state;
  if(!inBounds(x,z)||!Number.isFinite(yaw)||!Number.isFinite(pitch)||
    Math.abs(pitch)>1.48||![0,1].includes(level))return null;
  const room=world.indoor(x,z);
  if((room?.id??null)!==house||level&&!room?.stairX)return null;
  const floor=world.floor(x,z)+3*level;
  const feet=world.move(x,z,x,z,floor);
  if(feet===null||!Number.isFinite(feet))return null;
  if(![[.09,0],[-.09,0],[0,.09],[0,-.09]].some(([a,b])=>world.move(x,z,x+a,z+b,feet)!==null))return null;
  return {x,z,feet,yaw:yaw%(Math.PI*2),pitch,torch:state.torch===true};
}

function restorePoint(world,pin,points){
  if(pin?.id!=='pin')return points.find(p=>p.id===pin?.id)??null;
  if(!inBounds(pin.x,pin.z))return null;
  const {x,z}=pin,room=world.indoor(x,z);
  const upper=pin.upper===true&&room?.stairX!==undefined;
  return {id:'pin',x,z,upper,title:room?.designs?'Haus '+(room.id+1)+(upper?' · OG':' · EG'):'Eigene Marke'};
}

export function checkpoint(world,storage){
  let previous='',disabled=false;
  return {
    read(points){
      try{
        storage??=globalThis.localStorage;
        const state=JSON.parse(storage.getItem(key));
        const position=validate(world,state);
        return position?{...position,waypoint:restorePoint(world,state.pin,points)}:null;
      }catch{return null}
    },
    write(player,feet,yaw,pitch,torch,waypoint){
      if(disabled)return false;
      const {x,z}=player,room=world.indoor(x,z);
      const level=Number(room?.stairX!==undefined&&feet>room.y+1.5);
      const pin=waypoint?.id==='pin'?{id:'pin',x:waypoint.x,z:waypoint.z,upper:waypoint.upper}:{id:waypoint?.id};
      const state={x,z,level,house:room?.id??null,yaw,pitch,torch,pin};
      const data=JSON.stringify(state);
      if(previous===data)return true;
      if(!validate(world,state))return false;
      try{
        storage??=globalThis.localStorage;
        storage.setItem(key,data);
        previous=data;return true;
      }catch{return false}
    },
    reset(){
      disabled=true;
      try{(storage??globalThis.localStorage).removeItem(key)}catch{}
    }
  };
}

export function locationName(world,player,feet){
  const room=world.indoor(player.x,player.z);
  if(!room)return 'Tal von Altgrund';
  if(room.designs){
    const level=world.onFlight(room,player.x,player.z)?'Treppe':feet>room.y+1.5?'Obergeschoss':'Erdgeschoss';
    return 'Haus '+(room.id+1)+' · '+level;
  }
  return player.z>0?'Werk 04':'Kirche';
}
