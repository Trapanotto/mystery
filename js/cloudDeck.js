import * as T from '../vendor/three.js';

// Precompute seamless turbulence and its sunward slope. Both the sky and
// the flooded quarry sample the same tile, without a second scene capture.
export function cloudTexture(random){
  const n=256,field=new Float32Array(n*n),data=new Uint8Array(n*n*2);
  const grid=new Float32Array(128*128),cell=new Uint8Array(n),blend=new Float32Array(n);
  const smooth=x=>x*x*(3-2*x);
  for(let octave=0;octave<6;octave++){
    const size=4<<octave,scale=size/n,weight=.46*.56**octave;
    for(let i=0;i<size*size;i++)grid[i]=random()-.5;
    // Both axes sample the same periodic lattice.
    for(let i=0;i<n;i++){
      const u=i*scale;
      cell[i]=Math.floor(u);
      blend[i]=smooth(u-cell[i]);
    }
    for(let j=0;j<n;j++){
      const y=cell[j],b=blend[j],r=y*size,s=((y+1)%size)*size;
      for(let i=0;i<n;i++){
        const x=cell[i],a=blend[i],k=(x+1)&(size-1);
        field[j*n+i]+=weight*((1-b)*((1-a)*grid[r+x]+a*grid[r+k])+b*((1-a)*grid[s+x]+a*grid[s+k]));
      }
    }
  }
  for(let i=0;i<n*n;i++){
    const x=i%n,y=Math.floor(i/n);
    const light=field[((y+4)%n)*n+(x+6)%n]-field[i];
    data[2*i]=Math.round((.5+field[i])*255);
    data[2*i+1]=Math.round(T.MathUtils.clamp(.5+light*2.6,0,1)*255);
  }
  const texture=new T.DataTexture(data,n,n,T.RGFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

export const moonAxis=new T.Vector3(.38,.77,-1).normalize();
// Keep static world points on the same shadow texel when moving the
// orthographic camera to another streaming cell.
const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),moonAxis).normalize();
const up=new T.Vector3().crossVectors(moonAxis,right);
export function placeMoon(light,x,z){
  const {camera,mapSize}=light.shadow;
  const centre=light.target.position.set(x,0,z);
  function snap(axis,pitch){
    const distance=centre.dot(axis);
    centre.addScaledVector(axis,Math.round(distance/pitch)*pitch-distance);
  }
  snap(right,(camera.right-camera.left)/mapSize.x);
  snap(up,(camera.top-camera.bottom)/mapSize.y);
  light.position.copy(centre).addScaledVector(moonAxis,58);
  light.shadow.needsUpdate=true;
}

const cloudLayers=`
  uniform sampler2D cloudTile;
  uniform vec2 front;
  const vec3 lunarAxis=vec3(${moonAxis.toArray().join(',')});
  vec2 layersAt(vec3 origin,vec3 ray){
    vec2 drift=vec2(front.x,.24*front.x);
    vec2 plane=ray.xz/max(.15,ray.y);
    vec2 start=origin.xz-plane*origin.y;
    vec2 low=texture2D(cloudTile,(start-drift+plane*154.)*.0021).rg;
    vec2 high=texture2D(cloudTile,(start-drift*.57+plane*242.)*.0048+low.x*.15).rg;
    return vec2(.74*low.x+.26*high.x+.105*(front.y-.5),.7*low.y+.3*high.y-.5);
  }
`;

// Restrict cloud shadows to direct moonlight. Local lamps, flashlights,
// bounce lighting and emissive surfaces retain their original exposure.
export function lunarLighting(shader,deck,road=false){
  if(!deck)return;
  const hasLayers=!!shader.uniforms.cloudTile;
  Object.assign(shader.uniforms,{cloudTile:deck.cloudTile,front:deck.front});
  const chunk=T.ShaderChunk.lights_fragment_begin;
  const start=chunk.indexOf('DirectionalLight directionalLight;');
  const call=chunk.indexOf('RE_Direct(',start);
  const lighting=chunk.slice(0,call)+`
    vec3 lunarPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    float lunarCover=smoothstep(.32,.62,layersAt(lunarPos,lunarAxis).x);
    directLight.color*=mix(1.75,.34,lunarCover);
    ${road?`
      vec3 skyBounce=reflect(-geometryViewDir,normal);
      float alignment=max(0.,dot(skyBounce,directLight.direction));
      float halo=pow(alignment,38.)*.068+pow(alignment,196.)*.29;
      reflectedLight.directSpecular+=directLight.color*halo*water*(1.-verge)*(1.-crack);
    `:''}
  `+chunk.slice(call);
  shader.fragmentShader=(hasLayers?'':cloudLayers)+shader.fragmentShader.replace('#include <lights_fragment_begin>',lighting);
}

export const deckShader=cloudLayers+`
  vec2 valleyUV(vec3 ray){
    float azimuth=atan(ray.x,-ray.z+.000001);
    return vec2(.5-.63661977*azimuth,clamp(.17+1.30612*ray.y/max(.01,length(ray.xz)),.01,1.));
  }
  vec3 cloudDeck(vec3 base,vec3 ray,vec3 origin,float lightning,vec3 bolt){
    float veil=smoothstep(.19,.51,ray.y);
    if(veil<=0.)return base;
    vec2 layers=layersAt(origin,ray);
    float mass=layers.x,edge=layers.y;
    float cover=smoothstep(.32,.62,mass);
    vec3 moon=lunarAxis;
    float angle=length(ray-moon);
    float glow=exp(-angle*4.7);
    float disc=1.-smoothstep(.027,.029,angle);
    vec3 air=mix(vec3(.12,.18,.265),vec3(.024,.052,.104),ray.y);
    // Forward scattering around the lunar limb fades into the wider glow.
    float aureole=max(0.,1.-angle*8.);
    air+=vec3(.63,.78,1.)*(glow*.7+.38*aureole*aureole);
    if(disc>0.){
      // Project onto a fixed tangent plane so the markings stay aligned
      // in the sky, puddles and lake even while the cloud layers move.
      vec3 east=normalize(cross(moon,vec3(0.,1.,0.)));
      vec2 face=vec2(dot(ray,east),dot(ray,cross(east,moon)))/.028;
      float depth=sqrt(max(0.,1.-dot(face,face)));
      float sunward=max(0.,.91*depth+dot(face,vec2(.36,.19)));
      vec2 rock=textureLod(cloudTile,face*.23+vec2(.31,.67),1.).rg;
      float detail=textureLod(cloudTile,face*.81,1.).r-.5;
      float plains=smoothstep(.39,.57,rock.r+detail*.45);
      float albedo=mix(.34,1.45,plains)*(.7+.6*rock.g);
      vec3 lunar=vec3(.94,.97,1.)*(.87+albedo*(.48+1.65*sunward));
      air=mix(air,lunar,disc);
    }
    vec3 vapor=mix(vec3(.19,.258,.344),vec3(.033,.058,.096),smoothstep(.31,.71,mass));
    vapor*=max(.48,1.+edge*.94);
    vapor+=vec3(.43,.61,.83)*glow*(.72-cover*.56);
    vec3 deck=mix(air,vapor,cover);
    if(lightning>0.){
      float lobe=max(0.,dot(ray,normalize(bolt+vec3(0.,46.,0.)-origin)));
      deck+=lightning*vec3(.46,.63,.91)*(.12+pow(lobe,12.)*.72+pow(lobe,72.))*(1.35-cover*.51);
    }
    return mix(base,deck,veil);
  }
`;

export function skyDome(panorama,uniforms){
  // The fragment shader normalizes the interpolated direction. A cube
  // covers every ray, with its corners inside the 550 m picking range.
  const shell=new T.BoxGeometry(600,600,600);
  shell.deleteAttribute('normal');
  shell.deleteAttribute('uv');
  const sky=new T.Mesh(shell,new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{...uniforms,valley:{value:panorama}},
    vertexShader:`varying vec3 skyRay;
      void main(){
        skyRay=position;
        // Keep all faces behind distant terrain, including at the seams.
        gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;
      }`,
    fragmentShader:`varying vec3 skyRay;
      uniform sampler2D valley;
      uniform vec3 strike;
      uniform float flash;
      ${deckShader}
      void main(){
        vec3 ray=normalize(skyRay);
        vec2 uv=valleyUV(ray);
        vec3 base=texture2D(valley,uv).rgb*vec3(.381,.509,.638);
        float horizon=1.-smoothstep(.09,.45,uv.y);
        base=mix(base,vec3(.115,.175,.24),.27+.72*horizon);
        if(flash>0.){
          float lobe=max(0.,dot(ray,normalize(strike+vec3(0.,46.,0.)-cameraPosition)));
          base+=flash*vec3(.46,.63,.91)*(.12+pow(lobe,12.)*.62+pow(lobe,72.)*.87);
        }
        gl_FragColor=vec4(cloudDeck(base,ray,cameraPosition,flash,strike),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.name='Wolkendecke';sky.renderOrder=50;
  return sky;
}
