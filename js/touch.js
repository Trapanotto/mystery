// Thumb displacement in CSS pixels. The outer ring engages sprint.
export function stickVector(dx,dy,radius){
  const length=Math.hypot(dx,dy),fraction=Math.min(1,length/radius);
  const speed=Math.max(0,Math.min(1,(fraction-.12)/.58));
  return {x:dx*speed/(length||1),z:dy*speed/(length||1),sprint:fraction>.9};
}

export function touchGuide(text){
  if(text.startsWith('01 /'))return 'Links bewegen · Im Bild wischen zum Umsehen';
  if(text.includes('W A S D'))return 'Ziehe den Stick zum beleuchteten Werk. Am Rand sprintest du.';
  if(text.includes('Halte Q'))return 'Halte den Kompass und schiebe den Stick nach oben.';
  if(text.includes('G ·'))return 'Tippe oben auf das Zielkreuz für den Weg zum Funkgerät.';
  if(text.startsWith('04 /'))return 'Öffne das Protokoll über das Buchsymbol.';
  if(text.includes('E ·'))return 'Tippe auf Aktion, um den Funkspruch abzuhören.';
  return text;
}

export function touchControls(canvas,{ready,begin,look,press,release}){
  const panel=document.getElementById('touchPad'),stick=document.getElementById('walkPad');
  const knob=stick.firstElementChild,indicator=stick.lastElementChild,buttons=panel.querySelectorAll('button');
  const lamp=panel.querySelector('[data-code=KeyF]'),extra=document.getElementById('touchExtra');
  const arrows=document.getElementById('touchArrows'),digits=document.getElementById('touchDigits');
  const align=panel.querySelector('[data-code=KeyQ]');
  let move,view,hold,enabled=false,lastPrompt,lastLit,lastReverse,lastScan;
  const state={x:0,z:0,sprint:false,reset,update,get enabled(){return enabled}};
  function enable(){
    if(enabled)return;
    enabled=true;
    document.body.classList.add('touch');
    panel.hidden=false;
  }
  if(matchMedia('(pointer: coarse)').matches)enable();
  function clearStick(){
    state.x=state.z=0;state.sprint=false;move=null;
    knob.style.transform=indicator.style.transform='';
    stick.classList.remove('running');
  }
  function reset(){
    clearStick();view=null;hold=null;release('KeyQ');
    align.classList.remove('held');
  }
  function start(e){
    if(!ready()||e.pointerType==='mouse'&&!enabled)return;
    enable();e.preventDefault();begin();
    const id=e.pointerId;
    if(e.currentTarget===stick){
      if(move)return;
      const rect=stick.getBoundingClientRect();
      move={id,x:rect.left+rect.width/2,y:rect.top+rect.height/2,r:rect.width*.4};
    }else{
      if(view)return;
      view={id,x:e.clientX,y:e.clientY};
    }
    e.currentTarget.setPointerCapture(id);
    drag(e);
  }
  function drag(e){
    if(!ready())return;
    if(e.pointerId===move?.id){
      const dx=e.clientX-move.x,dy=e.clientY-move.y;
      const vector=stickVector(dx,dy,move.r);
      Object.assign(state,vector);
      const scale=.76*Math.min(1,move.r/(Math.hypot(dx,dy)||1));
      knob.style.transform='translate('+dx*scale+'px,'+dy*scale+'px)';
      indicator.style.transform=vector.x||vector.z?'rotate('+Math.atan2(vector.x,-vector.z)+'rad)':'';
      stick.classList.toggle('running',state.sprint);
    }else if(e.pointerId===view?.id){
      look(e.clientX-view.x,e.clientY-view.y);
      view.x=e.clientX;view.y=e.clientY;
    }
  }
  function end(e){
    if(e.pointerId===move?.id)clearStick();
    if(e.pointerId===view?.id)view=null;
    if(e.pointerId===hold){
      release('KeyQ');hold=null;align.classList.remove('held');
    }
  }
  for(const el of [canvas,stick]){
    el.addEventListener('pointerdown',start);
    el.addEventListener('pointermove',drag);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,end);
  for(const type of ['blur','resize','pagehide'])window.addEventListener(type,reset);
  for(const button of buttons){
    const code=button.dataset.code;
    if(code==='KeyQ'){
      button.onpointerdown=e=>{
        if(!ready()||hold!=null)return;
        e.preventDefault();button.setPointerCapture(e.pointerId);hold=e.pointerId;
        button.classList.add('held');begin();press(code);
      };
    }else button.onclick=()=>{
      if(!ready())return;
      begin();press(code);release(code);
    };
  }
  function update(prompt,lit,reverse,scan){
    if(!enabled||prompt===lastPrompt&&lit===lastLit&&reverse===lastReverse&&scan===lastScan)return;
    lastPrompt=prompt;lastLit=lit;lastReverse=reverse;lastScan=scan;
    const secondary=prompt.includes('[R]')||prompt.includes('R beenden')||reverse;
    const direction=prompt.includes('←')&&prompt.includes('→')||reverse;
    const numbers=prompt.includes('1–4');
    panel.classList.toggle('tracking',scan);
    lamp.setAttribute('aria-pressed',String(lit));
    extra.hidden=!secondary;
    arrows.hidden=!direction;
    digits.hidden=!numbers;
    extra.textContent=reverse?'R · Neu':prompt.includes('R beenden')?'R · Ende':
      prompt.includes('Kurzwelle')?'R · Funk':prompt.includes('Flutung')?'R · Flutung':'R · Rücklauf';
  }
  return state;
}
