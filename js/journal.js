export function journalRoutes(log,tracking){
  const target=log.target();
  return [
    [...(!tracking&&target>=0?['main'+target]:[]),'sample','relay','beacon'],
    [...(log.received<3?['main0']:[]),'flood','tape','window','light','guard','clock'],
    ['radio','photo','library','exposure'],
    [...(log.lit?['bus','rear']:[]),'neg1','neg2','neg3']
  ];
}

export function journalTabs(dialog,go){
  const tabs=[...dialog.querySelectorAll('[role=tab]')];
  const pages=[...dialog.querySelectorAll('[role=tabpanel]')];
  let active=0,loadPhotos;
  function select(index,focus=true,opening=false){
    active=index;
    tabs.forEach((tab,i)=>{
      tab.tabIndex=i===active?0:-1;
      tab.setAttribute('aria-selected',String(i===active));
      pages[i].hidden=i!==active;
    });
    if(active===3&&loadPhotos&&(opening||dialog.open)){
      loadPhotos();loadPhotos=null;
    }
    if(focus)tabs[index].focus();
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>select(i);
    tab.onkeydown=e=>{
      const next={ArrowLeft:(i+3)%4,ArrowRight:(i+1)%4,Home:0,End:3}[e.key];
      if(next===undefined)return;
      e.preventDefault();select(next);
    };
  });
  return {
    select,
    prepare(points,log,tracking,photos){
      loadPhotos=photos;
      const routes=journalRoutes(log,tracking);
      pages.forEach((page,i)=>{
        const controls=page.querySelector('.routes');
        const stops=routes[i].map(id=>points.find(p=>p.id===id)).filter(Boolean);
        controls.hidden=!stops.length;
        controls.replaceChildren(...stops.map(point=>{
          const button=document.createElement('button');
          button.textContent='↗ '+point.title;
          button.setAttribute('aria-label',point.title+' auf der Karte anzeigen');
          button.onclick=()=>go(point);
          return button;
        }));
      });
      select(active,false,true);
    }
  };
}
