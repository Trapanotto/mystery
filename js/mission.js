import {transmissions} from './receiver.js';
import {traceNotes} from './trace.js';
import {echoes} from './echoes.js';
const key='reservoir.altgrund.1';
export const titles=['Kontrollstation','Pegel an der Staumauer','Ortstafel Altgrund','Tonband in der Kirche'];
const tasks=['Untersuche das Funkgerät in Werk 04','Prüfe den Pegel an der Staumauer','Lies die Ortstafel am Dorfeingang','Spiele das Tonband in der Kirche ab'];

export function mission(clues,storage){
  const discovered=new Set(),heard=new Set();
  let lit=false,order=null,answered=false,reply=null,flooded=false,reversed=false,trail=0,exposed=false,closed=false,observed=false,volatile=false;
  try{
    storage??=globalThis.localStorage;
    const saved=JSON.parse(storage.getItem(key));
    if(Array.isArray(saved?.found)){
      clues.forEach((c,i)=>c.found=saved.found[i]===true);
      for(const {plan} of echoes)if(saved.echoes?.[plan]===true)discovered.add(plan);
      for(const {khz} of transmissions)if(Array.isArray(saved.heard)&&saved.heard.includes(khz))heard.add(khz);
      flooded=heard.has(4256)&&saved.flooded===true;
      reversed=heard.has(4542)&&saved.reversed===true;
      if(flooded&&reversed&&heard.has(4417)&&[0,1].includes(saved.reply))reply=saved.reply;
      answered=reply!==null&&saved.answered===true;
      if([1,2,3].includes(saved.trail))trail=saved.trail;
      exposed=discovered.size===echoes.length&&saved.exposed===true;
      observed=clues[3].found&&saved.observed===true;
      closed=observed&&clues.every(c=>c.found)&&saved.closed===true;
      if(closed&&['ridge','village'].includes(saved.order))order=saved.order;
      lit=!!order&&saved.lit===true;
    }
  }catch{volatile=true}
  function save(){
    try{
      const echoes=Object.fromEntries([...discovered].map(plan=>[plan,true]));
      storage.setItem(key,JSON.stringify({found:clues.map(c=>!!c.found),closed,order,lit,observed,echoes,exposed,trail,reversed,flooded,reply,answered,heard:[...heard]}));
      volatile=false;
    }catch{volatile=true}
  }
  function ready(){return !closed&&observed&&clues.every(c=>c.found)}
  function target(){
    if(closed)return -1;
    if(ready())return 0;
    const missing=clues.findIndex(c=>!c.found);
    return missing<0?3:missing;
  }
  return {
    target,
    get lit(){return lit},
    lightBeacon(){
      if(!order||lit)return false;
      lit=true;save();return true;
    },
    get order(){return order},
    canDispatch(line){return line.stamped&&!order&&(ready()||closed)},
    dispatch(line,destination){
      if(!this.canDispatch(line)||!['ridge','village'].includes(destination))return false;
      order=destination;
      if(ready())this.use(0);
      else save();
      return true;
    },
    heard(entry){return heard.has(entry.khz)},
    get canWarn(){return flooded&&reversed&&heard.has(4417)},
    get answered(){return answered},
    answer(){
      if(reply===null||answered)return false;
      answered=true;save();return true;
    },
    get reply(){return reply},
    warn(choice){
      if(!this.canWarn||reply!==null||![0,1].includes(choice))return false;
      reply=choice;save();return true;
    },
    get canFlood(){return heard.has(4256)},
    get flooded(){return flooded},
    witnessFlood(){
      if(!heard.has(4256)||flooded)return false;
      flooded=true;save();return true;
    },
    get canReverse(){return heard.has(4542)},
    get reversed(){return reversed},
    decode(){
      if(!heard.has(4542)||reversed)return false;
      reversed=true;save();return true;
    },
    get received(){return heard.size},
    receive(entry){
      if(!transmissions.includes(entry)||heard.has(entry.khz))return;
      heard.add(entry.khz);save();
    },
    get trail(){return trail},
    startTrail(){if(!trail){trail=1;save()}},
    sample(){
      if(trail!==1)return false;
      trail=2;save();return true;
    },
    hasEcho(e){return discovered.has(e.plan)},
    discover(e){
      if(discovered.has(e.plan))return false;
      discovered.add(e.plan);save();return true;
    },
    get exposed(){return exposed},
    expose(){
      if(exposed||discovered.size!==echoes.length)return false;
      exposed=true;save();return true;
    },
    get echoCount(){return discovered.size},
    get closed(){return closed},
    get observed(){return observed},
    get volatile(){return volatile},
    ready,
    action(i){return i===0&&ready()?'Einsatzbericht senden':i===0&&trail===2?'Signal vorspielen':clues[i].label},
    objective(){
      if(closed)return 'Einsatz abgeschlossen · Freie Erkundung';
      if(ready())return 'Sende den Bericht am Funkgerät in Werk 04';
      const missing=clues.findIndex(c=>!c.found);
      return missing<0?'Starte das Tonband erneut und geh ins Freie':tasks[missing];
    },
    use(i){
      const relay=i===0&&trail===2;
      if(relay)trail=3;
      if(i===0&&ready()){
        closed=true;save();
        return '„Bericht empfangen, Einheit 4417. Ihre Stimme ist schon auf dem Band von 1962.“';
      }
      clues[i].found=true;save();
      return relay?traceNotes[3]:clues[i].message;
    },
    record(){
      if(observed||!clues[3].found)return false;
      observed=true;save();return true;
    },
    reset(){
      lit=false;order=null;answered=false;reply=null;flooded=reversed=false;trail=0;heard.clear();discovered.clear();
      exposed=observed=closed=false;
      clues.forEach(c=>c.found=false);save();
    }
  };
}
