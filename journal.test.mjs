import assert from 'node:assert/strict';
import {journalRoutes} from './js/journal.js';
import {mission} from './js/mission.js';
import {layout} from './js/layout.js';
import {transmissions} from './js/receiver.js';
import {echoes} from './js/echoes.js';
import {destinations} from './js/navigation.js';
import {negatives} from './js/negatives.js';

const world=layout(),log=mission(world.clues,{getItem(){return null},setItem(){}});
function links(tracking=false){
  const available=[...destinations(world,log),...negatives];
  return journalRoutes(log,tracking).map(ids=>ids.filter(id=>available.some(p=>p.id===id)));
}
assert.deepEqual(links(),[['main0'],['main0'],['radio','photo','library'],['neg1','neg2','neg3']]);
log.use(0);
assert.deepEqual(links()[0],['main1']);
assert.deepEqual(links(true)[0],[]);
for(const entry of transmissions)log.receive(entry);
assert.deepEqual(links()[1],['flood','tape']);
log.witnessFlood();log.decode();
assert.deepEqual(links()[1],['window']);
log.warn(1);
assert.deepEqual(links()[1],['light']);
log.answer();
assert.deepEqual(links()[1],[]);
for(const e of echoes)log.discover(e);
assert.deepEqual(links()[2],['exposure']);
log.expose();
assert.deepEqual(links()[2],[]);
log.startTrail();
assert(links()[0].includes('sample'));
log.sample();
assert(links()[0].includes('relay'));
console.log('Journal links follow active objectives and completed discoveries');

// Selecting the photo tab after a shutter event must not load hidden
// previews. Open the archive once per journal session, including re-entry.
const {journalTabs}=await import('./js/journal.js');
const tabs=Array.from({length:4},()=>({setAttribute(){},focus(){}}));
const panels=tabs.map(()=>({querySelector:()=>({replaceChildren(){}})}));
const dialog={open:false,querySelectorAll:q=>q==='[role=tab]'?tabs:panels};
const journal=journalTabs(dialog,()=>{});
let loads=0;
const prepare=()=>journal.prepare([],log,false,()=>loads++);
prepare();
journal.select(3,false);
assert.equal(loads,0);
prepare();
assert.equal(loads,1);
dialog.open=true;
tabs[0].onclick();tabs[3].onclick();
assert.equal(loads,1);
tabs[1].onclick();
dialog.open=false;
prepare();
dialog.open=true;
tabs[1].onkeydown({key:'End',preventDefault(){}});
assert.equal(loads,2);
