import * as T from '../vendor/three.js';
import {zoomFor} from './viewfinder.js';

export const negatives=[
  {id:'neg1',title:'Foto · Werk 04',x:5,z:29,target:new T.Vector3(5,.71,20.18),name:'Werkschild',note:'Auf der Rückseite steht „Letzte Schicht, 16. Oktober“. Darunter vier Unterschriften.'},
  {id:'neg2',title:'Foto · Altgrund',x:11,z:-32,target:new T.Vector3(11,-4,-44.84),name:'Ortstafel',note:'Am Rand des Negativs ist eine fünfte Unterschrift zu lesen. „Lotte, Lichtbildnerin.“'},
  {id:'neg3',title:'Foto · Turmuhr',x:-6,z:-50,target:new T.Vector3(-7,5,-71.38),name:'Turmuhr',note:'Neben der Uhr steht in derselben Handschrift „Die sechste Person bleibt hinter der Kamera.“'}
];

export function shotGuide(camera,album){
  for(const shot of negatives){
    if(album.negative(shot.id)||Math.hypot(shot.x-camera.position.x,shot.z-camera.position.z)>3)continue;
    camera.updateMatrixWorld();
    const p=shot.target.clone().applyMatrix4(camera.matrixWorldInverse);
    const back=p.z>=0;
    if(!back)p.applyMatrix4(camera.projectionMatrix);
    const hint=back?'Umdrehen':Math.abs(p.x)>.17?(p.x>0?'Weiter rechts →':'← Weiter links'):
      Math.abs(p.y)>.19?(p.y>0?'↑ Höher':'↓ Tiefer'):zoomFor(camera.fov)<1.99?'Auf 2× zoomen':'';
    return {shot,ready:!hint,text:shot.name+' · '+(hint||'[P] Auslösen')};
  }
  return null;
}

export function contactSheet(album,section){
  const [summary,strip,story]=section.children;
  const found=negatives.filter(n=>album.negative(n.id));
  summary.textContent='Die sechste Person · Fotos '+found.length+' / 3';
  strip.replaceChildren(...negatives.map((shot,i)=>{
    const photo=album.negative(shot.id);
    const frame=document.createElement('figure'),label=document.createElement('figcaption');
    label.textContent='0'+(i+1)+' / '+shot.name;
    if(photo){
      const img=new Image();img.src=photo.image;img.alt=shot.name;
      frame.append(img);
    }else{
      const blank=document.createElement('span');blank.textContent='?';frame.append(blank);
    }
    frame.append(label);return frame;
  }));
  story.replaceChildren();
  const line=text=>{const p=document.createElement('p');p.textContent=text;story.append(p)};
  if(found.length<3)line('Wähle auf der Karte ein Fotoziel. Öffne dort mit C den Sucher, zoome auf mindestens 2× und fotografiere das Motiv mit P.');
  for(const n of found)line(n.name+' · '+n.note);
  if(found.length===3)line('Im Gegenlicht fügen sich die drei Randnotizen zu einer Widmung. „Für Einheit 4417. Danke, dass du uns morgen fotografiert hast.“');
}
