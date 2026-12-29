export const instructions='Doppelbelichtung · Geh im Obergeschoss des Uhrmachers ans Fenster neben dem Schaukelstuhl. Richte die Kamera nach draußen und drücke E.';
export const finding='Auf der Doppelbelichtung steht im Glas die Nummer 4417. Lotte hat deine Einheit schon 1962 vom Fenster aus gesehen.';

export function exposure(){
  let stage=0,elapsed=0;
  return {
    get stage(){return stage},
    update(room,player,yaw,pitch,dt,enabled){
      const here=enabled&&room?.designs?.[1]==='library'&&Math.abs(player.y-room.y-4.67)<.06;
      if(!here){stage=0;return null}
      if(stage===2){
        elapsed+=dt;
        if(elapsed<6)return {hint:'Doppelbelichtung · 16. Oktober 1962',opacity:.52*Math.min(1,6-elapsed)};
        stage=0;
      }
      const dx=room.workX-player.x,dz=room.z-player.z;
      const atWindow=Math.abs(dx)<1.3&&-dz>room.d/2-1.55;
      if(stage===0){
        if(!atWindow)return null;
        if(Math.cos(yaw)>-.78||Math.abs(pitch)>.65)return {hint:'Blick durchs Fenster · zum Eingang hin'};
        return {hint:'[E] Fenster belichten · 1/2',action:1};
      }
      const distance=Math.hypot(dx,dz);
      const facing=distance>.65&&(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)>.89*distance&&Math.abs(pitch)<.95;
      return {hint:facing?'[E] Schaukelstuhl belichten · 2/2':'Dreh dich zum Schaukelstuhl',action:facing?2:0,opacity:.31};
    },
    take(action){
      if(!action||action!==stage+1||stage>=2)return false;
      stage=action;elapsed=0;return true;
    }
  };
}

// Capture the composited frame before WebGL clears its drawing buffer.
// One small canvas is reused, with no extra scene or shadow renders.
export function captureFilm(source,film){
  const scale=Math.min(1,960/source.width,720/source.height);
  film.width=Math.max(1,Math.round(source.width*scale));
  film.height=Math.max(1,Math.round(source.height*scale));
  const ctx=film.getContext('2d');
  ctx.filter="sepia(.85) contrast(1.25)";
  ctx.drawImage(source,0,0,film.width,film.height);
  ctx.filter="none";
  ctx.translate(film.width*.72,film.height*.32);
  ctx.scale(-1,1);
  ctx.font='bold '+Math.round(film.height*.07)+'px monospace';
  ctx.fillStyle='#ffedc1';
  ctx.strokeStyle='#24170f';ctx.lineWidth=3;
  ctx.strokeText('4417',0,0);
  ctx.shadowColor='#ffb474';ctx.shadowBlur=9;
  ctx.fillText('4417',0,0);
}
