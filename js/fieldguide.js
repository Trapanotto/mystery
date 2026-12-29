const key='reservoir.guide.1';

export function fieldGuide(storage){
  let enabled=true,moved=false,read=false;
  try{
    storage??=globalThis.localStorage;
    const saved=JSON.parse(storage.getItem(key));
    enabled=saved?.enabled!==false;
    moved=saved?.moved===true;
    read=saved?.read===true;
  }catch{}
  function save(){
    try{storage.setItem(key,JSON.stringify({enabled,moved,read}))}catch{}
  }
  return {
    get enabled(){return enabled},
    setEnabled(value){enabled=value;save()},
    restarted(){read=moved=false;save()},
    walked(){if(!moved){moved=true;save()}},
    journal(){if(!read){read=true;save()}},
    hint({started,radio,near,station,route,detour}){
      if(!enabled||read&&radio||detour)return '';
      if(radio)return '04 / 04   J · Lies den Funkspruch im Einsatzprotokoll.';
      if(near)return '03 / 04   E · Höre den ersten Funkspruch ab.';
      if(station)return '03 / 04   Geh durch die Seitentür zum Schreibtisch.';
      if(!started&&!moved)return '01 / 04   Schau dich mit den Pfeiltasten um oder klicke ins Bild für die Maus.';
      if(!moved)return '02 / 04   Gehe mit W A S D zum beleuchteten Werk.';
      if(route)return '02 / 04   Halte Q zum Ausrichten und folge dem Pfeil mit W.';
      return '02 / 04   G · Zeige den Weg zum Funkgerät auf der Karte.';
    }
  };
}
