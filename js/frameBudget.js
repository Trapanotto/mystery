import {UnsignedByteType} from '../vendor/three.js';

// When the lens reads the scene directly the renderer never binds the
// intermediate target. Switching from detail disposes its old HDR storage.
export function directLens(config){
  return !!(config.lean&&config.simpleLens&&!config.ao&&!config.bloom);
}

// The scene pass starts in the second target. Keep depth and multisampling
// there only. GTAO can change the swap count, so restore roles every frame.
export function configureBuffers(composer,ao,bloom,initial){
  const scene=composer.renderTarget2,screen=composer.renderTarget1;
  screen.samples=0;
  screen.depthBuffer=false;
  let config=initial;
  const scale=(n,s)=>Math.max(1,Math.floor(n*s));
  if(ao&&bloom){
    for(const target of [ao.gtaoRenderTarget,ao.pdRenderTarget,bloom.renderTargetBright,
      ...bloom.renderTargetsHorizontal,...bloom.renderTargetsVertical])target.depthBuffer=false;
    // Apply the final scaled dimensions on the first resize.
    const sizeAO=ao.setSize.bind(ao),sizeBloom=bloom.setSize.bind(bloom);
    ao.setSize=(x,y)=>sizeAO(scale(x,config.aoScale),scale(y,config.aoScale));
    bloom.setSize=(x,y)=>sizeBloom(Math.max(32,scale(x,config.bloom)),Math.max(32,scale(y,config.bloom)));
  }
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
      // Keep a low-cost fallback for a separate display pass without effects.
      const type=config.lean&&!config.ao&&!config.bloom?UnsignedByteType:scene.texture.type;
      if(screen.texture.type!==type){
        screen.dispose();
        screen.texture.type=type;
      }
      if(ao){
        ao.enabled=config.ao;
        if(config.ao)ao.updateGtaoMaterial?.({samples:config.ultra?16:8});
      }
      if(bloom)bloom.enabled=config.bloom>0;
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
    end(query,quality,ao,effective){
      if(!active)return;
      if(query)gl.endQuery(ext.TIME_ELAPSED_EXT);
      if(elapsed<750)return;
      const {fps,p95}=summarize(intervals),canvas=renderer.domElement;
      const {calls,triangles}=info.render;
      const names={speed:'Leistung',auto:'Auto',detail:'Details',ultra:'Ultra'};
      const mode=quality==='auto'&&effective&&effective!=='auto'?'Auto / '+names[effective]:names[quality];
      panel.textContent=[
        fps.toFixed(1)+' FPS · P95 '+p95.toFixed(1)+' ms',
        mode+' · '+canvas.width+' × '+canvas.height,
        'GTAO '+(ao?.enabled?ao.width+' × '+ao.height:'aus'),
        'GPU '+(gpu===undefined?(ext?'…':'nicht messbar'):gpu.toFixed(1)+' ms'),
        calls+' Aufrufe · '+Math.round(triangles/1000)+' Tsd. Dreiecke'
      ].join('\n');
      elapsed=0;intervals.length=0;
    }
  };
}

// Keep nearly square texels across phone rotations without increasing the
// pixel budget on square tablets. Resize only when the projection changes.
export function mirrorSize(aspect,lean){
  const ratio=Math.max(.4,Math.min(2.5,aspect));
  const pixels=lean?256*144:320*180;
  return [Math.floor(Math.sqrt(pixels*ratio)),Math.floor(Math.sqrt(pixels/ratio))];
}
