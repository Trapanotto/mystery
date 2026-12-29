// The keys match the furniture plans on each floor, independent of house order.
export const echoes=[
  {plan:'radio',paper:[-.635,.15,.29,-.09],title:'Funkbuch',label:'Funkbuch aufschlagen',hint:'Im Haus gleich hinter der Ortstafel',
    text:'16. Oktober 1962, 23:47 Uhr. „4417 meldet freie Sicht auf den Seegrund. Habe Lotte mit der Kamera ans Fenster geschickt.“'},
  {plan:'photo',paper:[.665,.18,.25,.08],title:'Die letzte Filmrolle',label:'Filmrolle prüfen',hint:'Beim Projektor eine Häuserreihe weiter nördlich',
    text:'Auf dem letzten Bild steht jemand im trockenen Becken. Ein weißer Lichtkegel zieht seinen Schatten nach oben. Auf dem Mantel steht 4417.'},
  {plan:'library',paper:[.79,.16,.22,-.05],title:'Lottes Brief',label:'Brief am Schaukelstuhl lesen',hint:'Im Obergeschoss des Uhrmachers östlich vom Projektor',
    text:'„Vater, die Uhr geht richtig. Ich habe das Bild zweimal belichtet. Beim zweiten Mal stand die Person direkt vor unserem Fenster.“'}
];

export function nearbyEcho(room,x,z,feet){
  if(!room?.designs||Math.hypot(x-room.workX,z-room.z)>2.25)return;
  const level=Math.round((feet-room.y)/3);
  if(Math.abs(feet-room.y-level*3)>.05)return;
  return echoes.find(e=>e.plan===room.designs[level]);
}
