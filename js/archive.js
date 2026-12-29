import {negatives} from './negatives.js';
// Keep compressed previews separate from mission data so photo quota failures
// cannot prevent the player from finishing the investigation.
const key='reservoir.photos.1';
const valid=p=>typeof p?.image==='string'&&p.image.length<=240000&&
  /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(p.image)&&/^\d\d:\d\d:\d\d$/.test(p.time);

export function archive(storage){
  const series={};
  let glass=null,sighting=null,evidence=null,photos=[],volatile=false;
  try{
    storage??=globalThis.localStorage;
    const saved=JSON.parse(storage.getItem(key));
    for(const {id} of negatives)if(valid(saved?.series?.[id]))series[id]=saved.series[id];
    if(valid(saved?.glass))glass=saved.glass;
    if(valid(saved?.sighting))sighting=saved.sighting;
    if(valid(saved?.evidence))evidence=saved.evidence;
    if(Array.isArray(saved?.photos))photos=saved.photos.filter(valid).slice(0,4);
  }catch{volatile=true}
  function save(){
    try{
      if(!photos.length&&!glass&&!evidence&&!sighting&&!Object.keys(series).length)storage.removeItem(key);
      else storage.setItem(key,JSON.stringify({glass,evidence,photos,sighting,series}));
      volatile=false;
    }catch{volatile=true}
  }
  return {
    get volatile(){return volatile},
    negative(id){return series[id]},
    get entries(){return [glass,sighting,evidence,...negatives.map(n=>series[n.id]),...photos].filter(Boolean)},
    get glass(){return glass},
    get sighting(){return sighting},
    isEvidence(p){return p===evidence},
    add(image,time,special=false,optics=''){
      const entry={image,time,optics};
      if(negatives.some(n=>n.id===special))series[special]=entry;
      else if(special==='glass')glass=entry;
      else if(special==='flight')sighting=entry;
      else if(special)evidence=entry;
      else photos=[entry,...photos].slice(0,4);
      save();
    },
    reset(){for(const {id} of negatives)delete series[id];photos=[];glass=sighting=evidence=null;save()}
  };
}

export function preview(source){
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,720/source.width,540/source.height);
  canvas.width=Math.max(1,Math.round(source.width*scale));
  canvas.height=Math.max(1,Math.round(source.height*scale));
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  const jpeg=canvas.toDataURL('image/jpeg',.76);
  if(jpeg.length<=240000)return jpeg;
  // Highly textured scenes can exceed the per-print budget.
  canvas.width=Math.ceil(canvas.width/2);
  canvas.height=Math.ceil(canvas.height/2);
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.7);
}

export function showArchive(album,section){
  const entries=album.entries;
  section.hidden=!entries.length;
  if(!entries.length)return;
  const [summary,photo,caption,controls]=section.children;
  const [prev,download,next]=controls.children;
  summary.textContent='Fotoarchiv · '+entries.length+(album.volatile?' · Nur in dieser Sitzung':'');
  let index=0;
  function show(i){
    index=(i+entries.length)%entries.length;
    const item=entries[index];
    photo.src=download.href=item.image;
    const shot=negatives.find(n=>album.negative(n.id)===item);
    photo.alt=item===album.glass?'Linie 4417 · Abdruck im Glas':shot?shot.name:item===album.sighting?'Nadir · Überflug mit Lichtstrahl':album.isEvidence(item)?'Doppelbelichtung beim Uhrmacher':'Aufnahme aus Altgrund';
    caption.textContent=(index+1)+' / '+entries.length+' · '+photo.alt+' · '+item.time+(typeof item.optics==='string'&&item.optics?' · '+item.optics:'');
    download.download='Altgrund-'+item.time.replaceAll(':','-')+'-'+index+'.jpg';
  }
  prev.disabled=next.disabled=entries.length===1;
  prev.onclick=()=>show(index-1);
  next.onclick=()=>show(index+1);
  show(0);
}
