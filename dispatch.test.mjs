import assert from 'node:assert/strict';
import {mission} from './js/mission.js';
import {layout} from './js/layout.js';
for(const closed of [true,false]){
  const storage={getItem(){return this.data??null},setItem(k,v){this.data=v}};
  const start=()=>mission(layout().clues,storage);
  const log=start(),line={stamped:true};
  const choice=closed?'ridge':'village';
  assert.equal(log.dispatch(line,choice),false);
  for(let i=0;i<4;i++)log.use(i);
  log.record();
  if(closed)log.use(0);
  assert.equal(log.dispatch({stamped:false},choice),false);
  assert.equal(log.dispatch(line,'invalid'),false);
  assert.equal(log.closed,closed);
  assert.equal(log.dispatch(line,choice),true);
  assert.equal(log.closed,true);
  const loaded=start();
  assert.equal(loaded.order,choice);
  assert.equal(loaded.dispatch(line,'village'),false);
  loaded.reset();
  assert.equal(start().order,null);
}
