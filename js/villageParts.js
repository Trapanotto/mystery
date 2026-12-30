// The near and distant roofs share position, UV and normal buffers.
// Keep both in the same pack, including all homes using that roof.
export const streets=[
  ['Haus2','Haus5','Haus9','Haus12'],
  ['Haus0','Haus4','Haus7','Haus13'],
  ['Haus1','Haus6','Haus10','Haus14'],
  ['Haus3','Haus8','Haus11']
];

export function includeAddress(part,name){
  if(part==='werk')return name==='Werk';
  if(part==='village')return name!=='Werk';
  if(part==='church')return name==='Kirche';
  return streets[Number(part.slice(6))].includes(name);
}

// Re-evaluate while waiting. Walking or returning to the gate changes
// the order without cancelling downloads that are already in flight.
export function villageQueue(houses,player){
  const parts=streets.map((names,i)=>{
    const group=names.map(name=>houses[Number(name.slice(4))]);
    return {name:'street'+i,priority:()=>Math.min(...group.map(h=>Math.hypot(h.x-player.x,h.z-player.z)))};
  });
  parts.push({name:'church',priority:()=>Math.hypot(-7-player.x,-75-player.z)});
  return parts;
}
