import {temperatures} from './houseLamps.js';
import * as T from '../vendor/three.js';

// A tile of tiny glass beads and slower, elongated drops. RG encodes
// surface slope, B the bead silhouette and A an evaporating water trail.
export function waterTile(random){
  const n=256,bytes=new Uint8Array(n*n*4);
  for(let i=0;i<bytes.length;i+=4)bytes[i]=bytes[i+1]=128;
  for(let k=0;k<630;k++){
    const x=random()*n,y=random()*n;
    const r=.65+random()**5*3.75,h=r*(1+.74*random());
    const length=r>3?12+random()*50:0;
    for(let j=-Math.ceil(h);j<=h+length;j++){
      const drift=.6*Math.sin(j*.18);
      for(let i=-Math.ceil(r+1);i<=r+1;i++){
        const u=(i-drift)/r,v=j/h;
        const offset=4*((Math.floor(y+j)&255)*n+(Math.floor(x+i)&255));
        const d=u*u+v*v;
        if(d<1){
          bytes[offset]=128+Math.round(120*u);
          bytes[offset+1]=128+Math.round(120*v);
          bytes[offset+2]=Math.round(255*Math.min(1,(1-d)*3));
        }else if(j>0&&j<length){
          const trail=Math.max(0,1-2.5*u*u)*(1-j/length);
          bytes[offset+3]=Math.max(bytes[offset+3],Math.round(255*trail));
        }
      }
    }
  }
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

// Cache one warm reflection per opening so distant windows remain legible
// when both scene lights have moved to a different street.
export function paneLight(geometry,houseId){
  const pos=geometry.attributes.position;
  // RGB stores linear light in [0,.2]. The fourth byte locates the
  // warm patch behind each opening and offsets its rain pattern.
  const values=new T.Uint8BufferAttribute(pos.count*4,4,true);
  if(houseId!==undefined){
    const tint=new T.Color(temperatures[houseId%temperatures.length]);
    for(let start=0;start<pos.count;start+=24){
      const seed=Math.sin((houseId+1)*37.15+start*.31);
      const brightness=.035+.16*Math.max(0,seed);
      const offset=.5+.5*Math.sin(start*1.72+houseId*12.91+1.);
      for(let i=start;i<start+24&&i<pos.count;i++)
        values.setXYZW(i,tint.r*brightness*5,tint.g*brightness*5,tint.b*brightness*5,offset);
    }
  }
  geometry.setAttribute('paneLight',values);
}

export function rainGlass(signal,random){
  const beads={value:waterTile(random)};
  const seen=new WeakSet();
  return material=>{
    if(seen.has(material))return;
    seen.add(material);
    // Each glTF window is already a closed slab with inner and outer faces.
    material.side=T.FrontSide;
    material.opacity=.27;
    material.depthWrite=false;
    material.color.setHex(0x9aaeb3);
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{beads,glassWeather:signal.road.uniforms.showerClock,
        glassFlash:signal.flash,glassCraft:signal.position,glassVisible:signal.visibility,glassScan:signal.power});
      shader.vertexShader='attribute vec4 paneLight; varying vec3 sillGlow; varying vec3 paneUV;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        paneUV=vec3(uv,paneLight.a);
        sillGlow=paneLight.rgb*.2;
      `);
      shader.fragmentShader=`
        varying vec3 paneUV;
        varying vec3 sillGlow;
        uniform sampler2D beads;
        uniform vec2 glassWeather;
        uniform float glassFlash,glassVisible,glassScan;
        uniform vec3 glassCraft;
      `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 axis=inverseTransformDirection(normal,viewMatrix);
        vec3 across=normalize(cross(vec3(0.,1.,0.),axis)+vec3(.0001,0.,0.));
        vec3 point=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        float nearGlass=1.-smoothstep(3.,12.,length(vViewPosition));
        float rim=min(min(paneUV.x,1.-paneUV.x),min(paneUV.y,1.-paneUV.y));
        float dust=(1.-smoothstep(0.,.16,rim))*(.5+.5*paneUV.y);
        float wet=0.,sparkle=0.;
        // Different lanes drain at different speeds. Derive the filter
        // footprint before the jumps in time offset at lane boundaries.
        vec2 coord=vec2(dot(point,across),point.y)*1.94+paneUV.z*vec2(1.37,.83);
        vec2 dx=dFdx(coord),dy=dFdy(coord);
        if(nearGlass>0.){
          vec4 fine=textureGrad(beads,coord*1.53,dx*1.53,dy*1.53);
          float lane=floor(coord.x*2.);
          float laneFade=smoothstep(.0,.11,.5-abs(fract(coord.x*2.)-.5));
          float rate=.095+.074*sin(lane*16.13);
          vec2 scale=vec2(.96,.64);
          vec4 run=textureGrad(beads,coord*scale+vec2(0.,glassWeather.x*rate),dx*scale,dy*scale);
          run.ba*=laneFade;
          vec4 bead=mix(fine,run,smoothstep(.08,.46,run.b));
          wet=nearGlass*(.43+.57*glassWeather.y)*max(bead.b,run.a*.57);
          vec2 slope=(bead.rg-.502)*wet;
          normal=normalize(normal+mat3(viewMatrix)*(across*slope.x+vec3(0.,slope.y,0.)));
          // A cold upper glint and a smaller return along the lower rim.
          float glint=smoothstep(.66,.91,bead.g-.24*(bead.r-.5));
          float rimLight=smoothstep(.74,.93,1.-bead.g);
          sparkle=wet*(.35*glint+.14*rimLight+.61*max(0.,bead.g-.58));
          diffuseColor.rgb*=1.-wet*(.21-.14*glint);
          dust*=mix(1.,.62+.38*fine.a,nearGlass);
        }
        roughnessFactor=clamp(.145+.23*dust-.072*wet,.065,.43);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.58,.49,.36),dust);
        float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
        diffuseColor.a=min(.77,diffuseColor.a+.26*grazing*grazing+.21*dust+.26*wet);
      `).replace('#include <opaque_fragment>',`
        // Reflect the two emitting regions in the local pane, including
        // the perturbed normals of beads. The lake camera is horizontal
        // and cannot supply the correct reflection for vertical panes.
        if(glassVisible>0.){
          vec3 source=glassCraft-point-vec3(0.,1.35,0.);
          float facing=dot(axis,source);
          if(facing>0. && source.y>0.){
            vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            float along=max(0.,dot(ray,source));
            float miss=length(source-ray*along);
            float blur=.23+length(source)*(.009+.02*dust+.013*wet);
            float aperture=1.-smoothstep(.62,1.1+blur,miss);
            float halo=1.-smoothstep(.65,3.8+blur,miss);
            vec2 hit=ray.xz*(source.y/max(.001,ray.y))-source.xz;
            float band=abs(length(hit)-5.);
            float crown=(1.-smoothstep(.08,.18+blur,band))*smoothstep(.01,.16,ray.y);
            float energy=crown*.91+(aperture+.24*halo)*(.7+glassScan*3.2);
            float strength=glassVisible*smoothstep(0.,3.,facing)*(1.-.64*dust);
            outgoingLight+=vec3(.18,.69,1.)*energy*strength*(.48+grazing+.63*wet);
          }
        }
        float roomGlow=smoothstep(3.,10.,length(vViewPosition));
        vec2 lampOffset=paneUV.xy-vec2(.18+.64*paneUV.z,.62);
        float shade=1.-smoothstep(.0,.18,rim);
        float glow=1./(1.+6.*dot(lampOffset,lampOffset));
        outgoingLight+=sillGlow*roomGlow*(.29+.32*paneUV.y+1.35*glow+.58*wet)*(1.-.55*shade);
        outgoingLight+=vec3(.42,.61,.79)*(sparkle*(.95+glassFlash)+glassFlash*.17);
        #include <opaque_fragment>
      `);
    };
  };
}
