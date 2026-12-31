import {glassHint,glassNote} from './rearGlass.js';
import {finding as beaconFinding} from './churchSignal.js';
import {punchPoint,punchFinding,punchHint} from './timeclock.js';
import {railPoint,railHint,railFinding} from './guardSignal.js';
import {stop as busPoint} from './lastBus.js';
import {contactSheet} from './negatives.js';
import {lightNote} from './answerLight.js';
import {windowNote} from './windowSignal.js';
import {floodHint,floodFinding} from './flood.js';
import {sacristyHint,sacristyAnswer} from './sacristy.js';
import {stations,dispatch} from './receiver.js';
import {traceNotes} from './trace.js';
import {showArchive} from './archive.js';
import {instructions,finding} from './exposure.js';
import {documentSheet} from './documents.js';
import {echoes} from './echoes.js';
import {titles} from './mission.js';


export function renderJournal({get,files,records,reading,notice,showRoute,bus,log,mapPoints,nextPassenger,world,player,tracking,album,pages}){
  files.render(records,reading?notice:undefined);
  get('busRoute').hidden=!files.found.size;
  get('busRoute').onclick=()=>showRoute(busPoint);
  const line=bus.line;
  const caseNote=line.stamped?punchFinding+(log.order?'':' Sende mit E am Funkgerät in Werk 04 den Fahrbefehl, sobald der Einsatzbericht fertig ist.'):line.traced?railFinding+' '+punchHint:railHint;
  const caseTarget=line.stamped?mapPoints()[0]:line.traced?punchPoint:line.recorded?railPoint:nextPassenger()??mapPoints()[0];
  get('ticket').hidden=!line.ticket;
  get('punches').textContent='4 '+[...'313'].map((c,i)=>i<line.punches?c:'○').join(' ')+' kHz';
  get('returnNote').textContent=line.recorded?caseNote:nextPassenger()?
    'Auf der Straße zum Werk warten drei Fahrgäste. Schalte die Lampe aus und zeige ihnen den Fahrschein.':
    'Am Funkgerät in Werk 04 mit R die Frequenz vom Fahrschein einstellen und mit E aufzeichnen.';
  const routeButton=get('returnRoute');
  routeButton.hidden=!!log.order;
  routeButton.textContent='↗ '+caseTarget.title;
  routeButton.onclick=()=>showRoute(caseTarget);
  const nextFile=files.next(world.houses,player),button=get('nextNotice');
  button.hidden=!nextFile;
  if(nextFile){
    button.textContent='↗ '+nextFile.title+' auf der Karte';
    button.onclick=()=>showRoute(nextFile);
  }
  if(reading){records.open=true;pages.select(0,false)}
  get('entries').replaceChildren(...world.clues.map((clue,i)=>{
    const item=document.createElement('li'),heading=document.createElement('b');
    heading.textContent=titles[i];
    item.append(heading,clue.found?clue.message:'Noch nicht untersucht');
    if(!clue.found)item.className='missing';
    return item;
  }));
  const receipt=get('receipt');
  receipt.hidden=!log.order;
  receipt.textContent=log.order==='ridge'?
    '00:06 · PASSHÖHE　/　„Drei ausgestiegen. Der Wagen kommt leer zurück.“ Im Rauschen zählt jemand die Blinkzeichen am Kirchplatz. Bei vier reißt die Verbindung ab.':
    '00:06 · KIRCHPLATZ　/　„Wir haben sie. Vier an Bord.“ Dann Wasser, dicht am Mikrofon. Auf der nächsten Aufnahme klopfen vier Hände gegen Glas.';
  if(log.order)receipt.append(' Ruf die Linie 4417 an der Haltestelle und prüfe die Fenster. '+(log.lit?beaconFinding(log.order):' Rechts am Kirchenportal blinkt ein Schaltkasten. Bring alle vier Lampen zum Leuchten.'));
  get('outcome').textContent=log.closed?'„Bericht empfangen, Einheit 4417. Ihre Stimme ist schon auf dem Band von 1962.“':
    (log.observed?'Überflug aufgezeichnet. ':'')+get('objective').textContent;
  const messages=get('messages');
  messages.open=true;
  const transmissions=stations(line),received=log.received+Number(line.recorded);
  get('radioHelp').hidden=received===transmissions.length;
  messages.hidden=!world.clues[0].found&&!received&&!line.ticket;
  messages.querySelector('summary').textContent='Kurzwelle · '+received+' / '+transmissions.length;
  messages.querySelector('div').replaceChildren(...transmissions.map(entry=>{
    const p=document.createElement('p');
    p.textContent=log.heard(entry)?entry.khz+' kHz · '+entry.source+' · '+entry.text:'R in Werk 04 · Suche zwischen '+(entry.khz-20)+' und '+(entry.khz+20)+' kHz';
    if(entry===dispatch)p.textContent=line.recorded?'4313 kHz · '+entry.source+' · '+entry.text+' '+caseNote:'Fahrschein 313 · 4313 kHz · In Werk 04 aufzeichnen';
    if(entry.khz===4417&&log.heard(entry))p.append(' · '+windowNote(log)+' '+lightNote(log));
    if(entry.khz===4256&&log.canFlood)p.append(' · '+(log.flooded?floodFinding:floodHint));
    if(entry.khz===4542&&log.canReverse)p.append(' · '+(log.reversed?sacristyAnswer:sacristyHint));
    return p;
  }));
  get('echoes').open=true;
  get('echoTitle').textContent='Lottes Film · Optional · '+log.echoCount+'/'+echoes.length;
  get('exposureNote').hidden=log.echoCount!==echoes.length;
  get('exposureNote').textContent=log.exposed?finding+' Wiederholbar am Fenster.':instructions;
  get('echoNotes').replaceChildren(...echoes.map(e=>{
    const note=document.createElement('p'),title=document.createElement('b');
    title.textContent=e.title;
    note.append(title,log.hasEcho(e)?e.text:e.hint);
    if(log.hasEcho(e)){
      const view=document.createElement('details'),toggle=document.createElement('summary');
      toggle.textContent='Fundstück ansehen';
      view.append(toggle);
      view.ontoggle=()=>{
        if(!view.open)return;
        view.append(documentSheet(e));
        view.ontoggle=null;
      };
      const entry=document.createElement('div');
      entry.append(note,view);
      return entry;
    }
    return note;
  }));
  get('flightTask').hidden=!world.clues[3].found&&!log.trail;
  get('flightTask').textContent=log.trail?
    'Nadir · '+traceNotes[log.trail]:
    'Optional · Fotografiere den Flugkörper bei aktivem Lichtstrahl. Halte die Sicht frei. Das Tonband in der Kirche startet den Überflug erneut.';
  get('glassNote').hidden=!log.lit;
  get('glassNote').textContent=album.glass?glassNote(log.order):glassHint;
  if(log.lit)receipt.append(' '+get('glassNote').textContent);
  get('saved').textContent=log.volatile?'Speichern nicht verfügbar':'Hinweise lokal gespeichert';
  pages.prepare(mapPoints(),log,tracking,()=>{
    contactSheet(album,get('series'));
    if(!album.entries.length)get('series').open=true;
    showArchive(album,get('archive'));
  });
}
