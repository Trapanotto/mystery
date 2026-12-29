// A single paper original per address supplies the tabletop and the journal.
const sheets=new Map();
export function documentSheet(e){
  if(sheets.has(e.plan))return sheets.get(e.plan);
  const canvas=document.createElement('canvas');
  canvas.width=720;canvas.height=432;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',e.title+' · '+e.text);
  const c=canvas.getContext('2d'),letter=e.plan==='library',film=e.plan==='photo';
  const wash=c.createLinearGradient(0,0,720,420);
  wash.addColorStop(0,'#c8ae80');wash.addColorStop(.38,'#eee2c3');wash.addColorStop(1,'#d4bf93');
  c.fillStyle=wash;c.fillRect(0,0,720,432);
  c.fillStyle='#79412320';
  let seed=4417;
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  for(let i=0;i<16000;i++)c.fillRect(random()*720,random()*432,random()*2,random()*2);
  c.fillStyle='#8f3425';c.fillRect(0,0,18,432);
  c.font='bold 24px monospace';
  c.fillText(letter?'ALTGRUND   /   PRIVAT':film?'SCHMALFILM   /   8 mm':'WERK 04   /   FUNKBUCH',54,62);
  c.fillText('16. X. 1962',518,62);
  c.fillStyle='#6c5e4755';c.fillRect(54,84,620,2);
  for(let y=157;y<380;y+=51)c.fillRect(54,y,620,1);
  c.fillStyle=letter?'#263d57':'#32312b';
  c.font=letter?'italic 30px Georgia':'25px monospace';
  let line='',y=146;
  for(const word of e.text.split(' ')){
    if(c.measureText(line+word).width>612){
      c.fillText(line,54,y);line='';y+=51;
    }
    line+=word+' ';
  }
  c.fillText(line,54,y);
  if(film){
    c.fillStyle='#302622';c.fillRect(53,330,337,70);
    c.fillStyle='#b1976c';
    for(let i=0;i<17;i++)for(const y of [334,389])c.fillRect(59+i*19,y,10,7);
    for(let i=0;i<5;i++)c.fillRect(60+i*65,347,59,36);
  }
  c.translate(562,360);c.rotate(-.12);
  c.strokeStyle=c.fillStyle='#883423cc';c.lineWidth=3;
  c.strokeRect(-104,-29,208,57);c.textAlign='center';
  c.font=letter?'italic 34px Georgia':'bold 26px monospace';
  c.fillText(letter?'Lotte':film?'ROLLE 03':'23 : 47',0,9);
  sheets.set(e.plan,canvas);
  return canvas;
}
