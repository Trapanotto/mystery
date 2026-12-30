import * as T from '../vendor/three.js';

export const notices=[
  ['Backstube','Mehlsäcke, Ofenschieber','Der Ofen war noch warm. Unter dem Blech lagen drei Fahrscheine für den letzten Bus.'],
  ['Schreibstube','Schreibmaschine, Kohlepapier','Die Liste zählt 312 Namen. Ganz unten steht in Bleistift eine weitere Zeile ohne Namen.'],
  ['Funker','Empfänger, Ersatzröhren','Um 23:47 rief jemand die leere Wohnung an. Das Funkbuch blieb aufgeschlagen.'],
  ['Apotheke','Waage, Verbandskasten','Die Schlüssel für den Verbandsraum sind beim Fahrer. Er will erst los, wenn die Uhr wieder läuft.'],
  ['Salon','Grammophon, Plattenkoffer','Die Nadel blieb in der letzten Rille stehen. Im Trichter klebte ein nasser Fahrschein.'],
  ['Klavierlehrer','Notenständer, Metronom','Der Flügel passt nicht durch die Tür. Auf dem Deckel sind drei Abdrücke kleiner, nasser Hände.'],
  ['Schneiderei','Garnrollen, Schnittmuster','Ein Mantel hängt noch zur Abholung bereit. In das Futter hat jemand die Nummer 4417 genäht.'],
  ['Lichtbildatelier','Projektor, Filmdosen','Die letzte Rolle fehlt. Auf der leeren Spule steht in weißer Kreide „Rückfahrt“.'],
  ['Uhrmacher','Pendel, Federwerk','Um 23:47 standen alle Uhren still. Nur oben hörte ich das Ticken aus einem Briefumschlag.'],
  ['Waschhaus','Zinkwanne, Wäschekorb','In der Wanne schwimmt ein Papierschiff. Es ist aus der letzten Seite der Fahrgastliste gefaltet.'],
  ['Werkstatt','Schraubstock, Bohrer','Den Bus gestern repariert. Der Kilometerzähler zeigt heute wieder denselben Stand wie vor der Fahrt.'],
  ['Lesestube','Zeitungen, Leihkarten','Die Zeitung von morgen lag schon im Kasten. Auf dem Titelbild fährt der Bus hinunter ins Wasser.'],
  ['Töpferei','Tonkrüge, Glasuren','Fünfzehn Tassen für den Fahrer gebrannt. Jeden Morgen bringt er dieselbe zerbrochene zurück.'],
  ['Gasthaus','Besteck, Tischtücher','Ein Gast hat mit einem Fahrschein bezahlt. Er trug den Mantel des Mannes, der die Häuser versiegelt.'],
  ['Lehrerwohnung','Globus, Landkarten','Um 23:47 kam der Bus zurück. Hinter der beschlagenen Scheibe saß ich selbst.']
];
const key='reservoir.notices.1';
export function register(store){
  const found=new Set();
  try{
    store??=globalThis.localStorage;
    for(const id of JSON.parse(store.getItem(key))??[])if(Number.isInteger(id)&&notices[id])found.add(id);
  }catch{}
  function save(){try{store.setItem(key,JSON.stringify([...found]))}catch{}}
  return {
    found,
    read(id){if(!found.has(id)&&notices[id]){found.add(id);save()}},
    reset(){found.clear();save()},
    next(houses,player){
      let best=Infinity,point;
      for(const house of houses){
        if(found.has(house.id))continue;
        const {x,z}=locationFor(house);
        const distance=Math.hypot(player.x-x,player.z-z);
        if(distance>=best)continue;
        best=distance;
        point={x,z:z-.85,id:'pin',title:'Räumung '+number(house.id)};
      }
      return point;
    },
    render(panel,current){
      const list=panel.querySelector('div');
      panel.querySelector('summary').textContent='Räumungsakten · '+found.size+' / '+notices.length;
      list.replaceChildren();
      const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;list.append(el)};
      if(found.size===notices.length)add('p','Nachtrag · Die Handschrift auf allen fünfzehn Zetteln ist dieselbe. Unter der letzten Unterschrift lässt sich die Dienstnummer 4417 entziffern.');
      else add('p','In jedem Wohnhaus hängt innen neben der Haustür ein Räumungszettel. Drehe dich zum Ausgang und lies ihn mit E.');
      for(const i of [...found].reverse().sort((a,b)=>Number(b===current)-Number(a===current))){
        const [title,items,note]=notices[i];
        add('h3',number(i)+' · '+title);
        add('small','Zurückgelassen · '+items);
        add('p','„'+note+'“');
      }
    }
  };
}
const number=id=>String(id+1).padStart(2,'0');
export function locationFor(r){
  return {x:r.x-r.side*1.064,y:r.y+1.56,z:r.z+r.d/2-.144};
}
export function findNotice(room,player,yaw,pitch){
  if(room?.id===undefined||!notices[room.id])return;
  const p=locationFor(room),dx=p.x-player.x,dy=p.y-player.y,dz=p.z-player.z;
  const d=Math.hypot(dx,dy,dz);
  const facing=dy*Math.sin(pitch)-(dx*Math.sin(yaw)+dz*Math.cos(yaw))*Math.cos(pitch);
  if(dz>0&&d<2.15&&facing>d*.86)return room.id;
}

function paintSheet(canvas,id){
  // Allocate on first entry. The opaque paper covers the previous notice.
  if(canvas.width!==384){canvas.width=384;canvas.height=512}
  const c=canvas.getContext('2d'),[title,items,note]=notices[id];
  c.save();
  let seed=4417+id;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const paper=c.createLinearGradient(0,0,55,512);
  ['#b29a73','#eddcb6','#d9c497','#efdfbd','#ab8355'].forEach((v,i)=>paper.addColorStop(i*.25,v));
  c.fillStyle=paper;c.fillRect(0,0,384,512);
  c.fillStyle='#47271620';
  for(let i=0;i<6800;i++)c.fillRect(rnd()*384,rnd()*512,rnd()*3,rnd()*2);
  c.strokeStyle='#47331e';c.strokeRect(18,28,348,450);
  c.fillStyle='#7b2619';c.font='bold 21px monospace';
  c.fillText('ALTGRUND   /   16.X.62',32,63);
  c.fillStyle='#33261f';c.font='bold 36px serif';c.fillText('RÄUMUNG  '+number(id),30,109);
  c.fillRect(30,125,320,3);c.font='bold 26px monospace';c.fillText(title,32,167,315);
  c.font='18px monospace';c.fillText(items,32,198,318);
  c.fillStyle='#243853';c.font='italic 22px serif';
  let line='',y=246;
  for(const word of note.split(' ')){
    if(c.measureText(line+word).width>310){c.fillText(line,32,y);line='';y+=28}
    line+=word+' ';
  }
  c.fillText(line,32,y);
  c.translate(254,426);c.rotate(-.1-rnd()*.23);
  c.strokeStyle=c.fillStyle='#862116cb';c.lineWidth=4;
  c.strokeRect(-88,-25,176,50);c.font='bold 26px monospace';c.fillText('GESPERRT',-63,8);
  c.resetTransform();
  for(let i=0;i<55;i++){c.fillStyle='#66301225';c.beginPath();c.arc(rnd()*384,512-rnd()**3*105,rnd()*11,0,Math.PI*2);c.fill()}
  for(const [x,y,r,color] of [[193,18,11,'#3b2418a8'],[192,14,8,'#241c19'],[190,11,4,'#a98a68']]){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  c.restore();
}

// Reuse one curved sheet. Only the inner face of the entrance is readable.
export function doorNotices(scene,illuminate){
  const geometry=new T.PlaneGeometry(.278,.371,10,16),p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),v=.5-p.getY(i)/.371;
    p.setZ(i,.003*Math.sin(x*39)*v+.036*v**8*(.65+3*x));
  }
  geometry.computeVertexNormals();
  const map=new T.CanvasTexture(document.createElement('canvas'));map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({map,roughness:.94}));
  mesh.visible=false;mesh.receiveShadow=true;scene.add(mesh);illuminate.attach(mesh);
  let last;
  return room=>{
    mesh.visible=room?.id!==undefined;
    if(!mesh.visible||room===last)return;
    last=room;
    paintSheet(map.image,room.id);map.needsUpdate=true;
    mesh.position.copy(locationFor(room));mesh.rotation.set(0,Math.PI,(room.id%5-2)*.025,'YXZ');
  };
}
