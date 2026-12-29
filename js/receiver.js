export const transmissions=[
  {khz:4256,source:'Pegelhaus · 22:56',text:'„Der Schieber ist verriegelt. Trotzdem steigt das Wasser an der Außenseite der Mauer hoch. Von unten nach oben.“'},
  {khz:4417,source:'Werk 04 · 23:47',text:'„Hörst du mich, Lotte? Wenn das Licht kommt, bleib am Fenster. Ich bin auf dem Film, aber ich bin noch hier im Werk.“'},
  {khz:4542,source:'Sakristei · 00:12',text:'„Wir haben die Glocke gestern abgehängt. Gerade eben hat sie wieder geschlagen. Das Band läuft jetzt rückwärts.“'}
];

export const dispatch={khz:4313,source:'Linie 4417 · 23:59',text:'„Leitstelle an Werk 04. Der Fahrer hat 312 Menschen abgesetzt. Nummer 313 sitzt noch im Bus. Lassen Sie ihn nicht ans Funkgerät.“'};
const all=[...transmissions,dispatch];
export function stations(line){return line?.punches===3?all:transmissions}
export function reception(khz,line){
  let distance=Infinity,station;
  for(const entry of stations(line)){
    const delta=Math.abs(khz-entry.khz);
    if(delta<distance){distance=delta;station=entry}
  }
  return {strength:1/(1+(distance/13)**2),station:distance<=2?station:null};
}

export function receiver(dialog,log,audio,line){
  const dial=dialog.querySelector('input'),screen=dialog.querySelector('output');
  const meter=dialog.querySelector('meter'),message=dialog.querySelector('blockquote');
  const capture=dialog.querySelector('#capture');
  function tune(){
    const khz=dial.valueAsNumber;
    const {station,strength}=reception(khz,line);
    screen.textContent=khz+' kHz';
    meter.value=strength;
    audio.tune(strength);
    dialog.querySelector('#strength').textContent=Math.round(strength*100)+' %';
    message.textContent=station?station.source+' · '+station.text:
      strength>.35?'Stimme im Rauschen · mit den Pfeiltasten fein abstimmen':'Rauschen · Frequenz langsam verschieben';
    const saved=station===dispatch?line.recorded:station&&log.heard(station);
    capture.disabled=!station||saved;
    capture.textContent=saved?'Protokolliert':'Aufzeichnen · E';
    dialog.querySelector('small').textContent='WERK 04   /   EMPFANG   '+(log.received+Number(!!line?.recorded))+' / '+stations(line).length;
  }
  dial.oninput=tune;
  capture.onclick=()=>{
    const {station}=reception(dial.valueAsNumber,line);
    if(!station||log.heard(station))return;
    if(station===dispatch){if(!line.record())return;audio.rewindBell(0)}
    else log.receive(station);
    audio.playShutter();tune();dial.focus();
  };
  return {tune,capture:()=>capture.click()};
}
