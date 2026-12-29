// The scene pass starts in the second target. Keep depth and multisampling
// there only. GTAO can change the swap count, so restore roles every frame.
export function configureBuffers(composer,ao,bloom,initial){
  const scene=composer.renderTarget2,screen=composer.renderTarget1;
  screen.samples=0;
  for(const target of [screen,ao.gtaoRenderTarget,ao.pdRenderTarget,bloom.renderTargetBright,
    ...bloom.renderTargetsHorizontal,...bloom.renderTargetsVertical])target.depthBuffer=false;
  let config=initial;
  // Composer normally grows every pass to full resolution before downscaling.
  // Forward only its final dimensions so resizing doesn't allocate twice.
  const sizeAO=ao.setSize.bind(ao),sizeBloom=bloom.setSize.bind(bloom);
  const scale=(n,s)=>Math.max(1,Math.floor(n*s));
  ao.setSize=(x,y)=>sizeAO(scale(x,config.aoScale),scale(y,config.aoScale));
  bloom.setSize=(x,y)=>sizeBloom(Math.max(32,scale(x,config.bloom)),Math.max(32,scale(y,config.bloom)));
  return {
    prepare(){
      composer.readBuffer=scene;
      composer.writeBuffer=screen;
    },
    resize(w,h,next){
      config=next;
      if(scene.samples!==config.samples){
        scene.dispose();
        scene.samples=config.samples;
      }
      ao.enabled=config.ao;
      bloom.enabled=config.bloom>0;
      composer.setSize(scale(w,config.ratio),scale(h,config.ratio));
    }
  };
}

export function summarize(intervals){
  const sorted=intervals.slice().sort((a,b)=>a-b);
  const elapsed=sorted.reduce((total,ms)=>total+ms,0);
  return {fps:1000*sorted.length/elapsed,p95:sorted[Math.ceil(.95*sorted.length)-1]};
}

// Read a previous GPU sample only when ready. At most one query is pending.
export function frameMeter(renderer,panel,checkbox){
  const info=renderer.info,intervals=[];
  let last=0,elapsed=0,gl,ext,pending,gpu,active=false,next=0,original;
  function reset(){
    last=elapsed=next=0;gpu=undefined;intervals.length=0;
    if(pending)gl.deleteQuery(pending);
    pending=null;
    panel.textContent='Messung läuft …';
  }
  function toggle(enabled){
    if(enabled===active)return;
    active=enabled;
    checkbox.checked=enabled;
    panel.hidden=!enabled;
    if(enabled){
      original=info.autoReset;
      info.autoReset=false;
      gl=renderer.getContext();
      ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    }else info.autoReset=original;
    reset();
  }
  checkbox.onchange=()=>toggle(checkbox.checked);
  return {
    toggle:()=>toggle(!active),reset,
    begin(now){
      if(!active)return;
      info.reset();
      if(last&&now>last){intervals.push(now-last);elapsed+=now-last}
      last=now;
      if(!ext)return;
      if(pending){
        const ready=gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE);
        const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT);
        if(!ready&&!invalid)return;
        gpu=invalid?undefined:gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6;
        gl.deleteQuery(pending);pending=null;
      }
      if(now>=next){
        pending=gl.createQuery();
        if(!pending)return;
        gl.beginQuery(ext.TIME_ELAPSED_EXT,pending);
        next=now+500;
        return true;
      }
    },
    end(query,quality,ao){
      if(!active)return;
      if(query)gl.endQuery(ext.TIME_ELAPSED_EXT);
      if(elapsed<750)return;
      const {fps,p95}=summarize(intervals),canvas=renderer.domElement;
      const {calls,triangles}=info.render;
      const mode={speed:'Leistung',auto:'Auto',detail:'Details'}[quality];
      panel.textContent=[
        fps.toFixed(1)+' FPS · P95 '+p95.toFixed(1)+' ms',
        mode+' · '+canvas.width+' × '+canvas.height,
        'GTAO '+(ao.enabled?ao.width+' × '+ao.height:'aus'),
        'GPU '+(gpu===undefined?(ext?'…':'nicht messbar'):gpu.toFixed(1)+' ms'),
        calls+' Aufrufe · '+Math.round(triangles/1000)+' Tsd. Dreiecke'
      ].join('\n');
      elapsed=0;intervals.length=0;
    }
  };
}
