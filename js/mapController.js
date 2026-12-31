import {mapTouch} from './mapTouch.js';
import {drawFloor,planHouse,floorPick} from './floorplan.js';
import {plan,guidance,search} from './route.js';
import {drawMap} from './map.js';
import {heading,mapPick,grid} from './navigation.js';

export function mapController({get,world,player,log,keys,map,mapPoints,resume,state}){
  const picker=get('destinations'),bearing=get('bearing');
  let reroute=null,retryAfter=0,failedAt=null;
  let waypoint=null,points=[],route=null,guide=null,guideX,guideZ;
  let floorView=false;
  const floorButton=get('floorView');
  const paperWidth=map.width;
  if(state.lean)map.width=0;
  const {reset:resetPaper,setLocation,fit:fitRoute}=mapTouch(map,get('mapZoom'));
  function redrawMap(){
    const house=planHouse(world,player,waypoint);
    if(!house)floorView=false;
    floorButton.hidden=!house;
    floorButton.textContent=state.touch?(floorView?'Ortskarte':'Grundriss'):(floorView?'Ort · B':'Haus · B');
    floorButton.setAttribute('aria-pressed',String(floorView));
    setLocation(floorView?drawFloor(map,world,house,player,state.feet,state.yaw,waypoint,route,state.touch)
      :drawMap(map,world,player,state.yaw,log,state.tracking,waypoint,route,state.touch));
  }
  floorButton.onclick=()=>{resetPaper();floorView=!floorView;redrawMap()};
  function refreshMap(){
    points=mapPoints();
    if(waypoint?.id==='pin')points.push(waypoint);
    if(waypoint&&!points.some(p=>p.id===waypoint.id))waypoint=null;
    route=waypoint?plan(world,{x:player.x,y:state.feet,z:player.z},waypoint):null;
    guide=null;guideX=guideZ=Infinity;
    reroute=null;retryAfter=0;failedAt=null;
    // Checkpoint and story pins need navigation immediately. Wait for an
    // open map before allocating its canvas and building the picker.
    if(map.hidden)return;
    if(!map.width)map.width=paperWidth;
    picker.replaceChildren(new Option('Wegpunkt wählen',''),...points.map(p=>
      new Option(p.title+' · '+Math.round(Math.hypot(p.x-player.x,p.z-player.z))+' m',p.id)));
    picker.value=waypoint?.id??'';
    get('clearPin').disabled=!waypoint;
    redrawMap();
  }
  function pin(point){
    waypoint=point;
    refreshMap();
  }
  picker.onchange=()=>{
    const destination=points.find(p=>p.id===picker.value)??null;
    if(state.touch&&destination)floorView=false;
    pin(destination);
    if(state.touch&&waypoint){
      fitRoute([player,...(route??[]),waypoint].map(p=>({
        x:(grid.x+p.x*grid.scale)/map.width,y:(grid.y+p.z*grid.scale)/map.height
      })));
    }
  };
  get('clearPin').onclick=()=>pin(null);
  map.onclick=e=>{
    const rect=map.getBoundingClientRect();
    const x=(e.clientX-rect.left)*map.width/rect.width,y=(e.clientY-rect.top)*map.height/rect.height;
    const point=floorView?floorPick(planHouse(world,player,waypoint),x,y):mapPick(x,y,points,player);
    if(point)pin(point);
  };
  function updateBearing(){
    if(bearing.hidden===!!waypoint)bearing.hidden=!waypoint;
    if(waypoint){
      if(route&&Math.abs(player.x-guideX)+Math.abs(player.z-guideZ)>.16){
        guideX=player.x;guideZ=player.z;
        guide=guidance(world,route,player,state.feet);
      }
      if(guide||failedAt&&Math.hypot(player.x-failedAt.x,player.z-failedAt.z)>1)failedAt=null;
      if(guide)reroute=null;
      if(route&&!guide&&!failedAt&&state.t>=retryAfter){
        reroute??=search(world,{x:player.x,y:state.feet,z:player.z},waypoint);
        const result=reroute.next();
        if(result.done){
          reroute=null;
          retryAfter=state.t+2;
          if(!result.value)failedAt={x:player.x,z:player.z};
          else{
            route=result.value;
            guide=guidance(world,route,player,state.feet);
          }
        }
      }
      const direction=route&&!guide?(reroute?'Fußweg wird angepasst …':state.touch?'Karte · Fußweg neu berechnen':'M · Fußweg neu berechnen'):
        heading(player,state.yaw,waypoint,guide)+(guide?.stairs?' · '+guide.stairs:'')+(route?'':' · Luftlinie')+(keys.has('KeyQ')?' · Kurs halten':'');
      if(bearing.textContent!==direction)bearing.textContent=direction;
    }
  }
  function closeMap(){
    resetPaper();
    updateBearing();
    floorView=false;
    map.hidden=get('mapTools').hidden=true;
    if(state.lean)map.width=0;
    resume();
  }
  get('returnMap').onclick=closeMap;
  return {
    pin,refresh:refreshMap,close:closeMap,update:updateBearing,
    get waypoint(){return waypoint},
    get route(){return route},
    get guide(){return guide},
    get aim(){return waypoint&&route?guide:waypoint},
    get waiting(){return !!(waypoint&&route&&!guide)},
    open(point=waypoint){
      map.hidden=get('mapTools').hidden=false;
      pin(point);
      picker.focus({preventScroll:true});
    },
    key(e){
      if(e.code==='KeyB'&&!floorButton.hidden){e.preventDefault();floorButton.click();return}
      if(e.code==='Delete'||e.code==='Backspace'){e.preventDefault();pin(null)}
      if(/^Digit[1-4]$/.test(e.code)){e.preventDefault();pin(points[Number(e.code.at(-1))-1])}
    }
  };
}
