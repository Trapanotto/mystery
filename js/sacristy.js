export const sacristyHint='Am Altar mit R das Band rückwärts starten. Antworte mit den Pfeiltasten in umgekehrter Reihenfolge.';
export const sacristyAnswer='Unter dem Glockenschlag ist Lottes Stimme zu hören. „Der See ist kein Grab. Er ist die Aufnahme. Jedes Mal, wenn ihr sie abspielt, kommt das Wasser zurück.“';

export function reverseTape(random=Math.random){
  let pattern=[],heard=0,matched=0,timer=0,playing=false;
  const arrow=side=>side<0?'←':'→';
  return {
    get active(){return playing},
    start(){
      pattern=Array.from({length:5},()=>random()<.5?-1:1);
      // Always distinguish the reversed sequence from the original.
      pattern[4]=-pattern[0];
      heard=matched=0;timer=.35;playing=true;
    },
    stop(){playing=false},
    tick(dt){
      if(!playing||heard===pattern.length)return 0;
      timer-=dt;
      if(timer>0)return 0;
      timer=.95;
      return pattern[heard++];
    },
    answer(side){
      if(!playing||heard<pattern.length)return;
      if(side!==pattern[pattern.length-1-matched]){matched=0;return 'retry'}
      if(++matched===pattern.length){playing=false;return 'done'}
      return 'match';
    },
    prompt(){
      const shown=pattern.slice(0,heard).map(arrow).join(' ');
      if(heard<pattern.length)return 'Rücklauf · '+shown;
      return shown+' · Umgekehrt mit ← → · '+matched+'/5 · R neu starten';
    }
  };
}
