import {valleyPars,valleyUniforms} from './valley.js';
import * as T from '../vendor/three.js';

// Match the expanded outer terrain grid and its triangle diagonal, including
// the steep cut above the western abutment.
export function forestHeight(x,z,ground){
  const dx=Math.abs(x)>40?5:1,dz=z>36?4.6:z< -100?4.25:1;
  const a=Math.floor(x/dx)*dx,origin=z>36?36:z< -100?-100:0;
  const b=origin+Math.floor((z-origin)/dz)*dz;
  const u=(x-a)/dx,v=(z-b)/dz;
  if(u+v<=1)return (1-u-v)*ground(a,b)+u*ground(a+dx,b)+v*ground(a,b+dz);
  return (u+v-1)*ground(a+dx,b+dz)+(1-v)*ground(a+dx,b)+(1-u)*ground(a,b+dz);
}

export function forestSites(random,ground){
  const sites=[];
  for(let i=0;i<47;i++)for(let j=0;j<59;j++){
    const x=-94+(i+random())*4,z=-147+(j+random())*3.95;
    if(x> -53&&x<51&&z> -112&&z<47)continue;
    const y=forestHeight(x,z,ground);
    const band=.47+.20*Math.sin(z*.19+x*.065)+.16*Math.cos(x*.32-z*.13)+.13*Math.sin(z*.44);
    if(random()>band+.14||y>55||y< -5.85)continue;
    const height=(6+random()*9)*(.71+.44*band);
    sites.push({x,y:y-.68,z,height,width:height*(.41+.24*random()),tile:Math.floor(random()*4),shade:.63+random()*.58});
  }
  return sites;
}

// Sample the visible, upward-facing ledges of the glTF peaks. Weight by
// projected triangle area so tessellation density does not bias the treeline.
export function ledges(geo,matrices,random,ground){
  const sites=[],triangle=new T.Triangle(),normal=new T.Vector3(),p=new T.Vector3();
  const index=geo.index,vertices=geo.attributes.position;
  for(const matrix of matrices){
    for(let i=0;i<index.count;i+=3){
      triangle.setFromAttributeAndIndices(vertices,index.getX(i),index.getX(i+1),index.getX(i+2));
      triangle.a.applyMatrix4(matrix);triangle.b.applyMatrix4(matrix);triangle.c.applyMatrix4(matrix);
      triangle.getNormal(normal);
      if(normal.y<.48)continue;
      const count=Math.floor(triangle.getArea()*normal.y/19+random());
      for(let n=0;n<count;n++){
        const u=Math.sqrt(random()),v=random();
        p.copy(triangle.a).multiplyScalar(1-u).addScaledVector(triangle.b,u*(1-v)).addScaledVector(triangle.c,u*v);
        const {x,y,z}=p;
        if(x> -46&&x<46&&z> -109&&z<42)continue;
        if(y<ground(x,z)+.5||y>29+5*Math.sin(x*.1+z*.15)||y< -4.7)continue;
        const height=(6+random()*7)*(1-.42*T.MathUtils.smoothstep(y,7,28));
        sites.push({x,y:y-.7,z,height,width:height*(.46+.21*random()),tile:Math.floor(random()*4),shade:.68+random()*.67});
      }
    }
  }
  return sites;
}

export function forest(scene,signal,sites){
  const texture=new T.TextureLoader().load('assets/models/fir-horizon.png');
  const geo=new T.PlaneGeometry().translate(0,.5,0);
  const variation=new Float32Array(sites.length*2);
  const front={value:new T.Vector2()};
  const material=new T.ShaderMaterial({
    uniforms:{atlas:{value:texture},front,...valleyUniforms(signal)},
    vertexShader:`
      attribute vec2 variation;
      uniform vec2 front;
      ${valleyPars}
      varying vec2 st;
      varying vec3 shade;
      varying vec3 air;
      varying vec3 pine;
      void main(){
        vec3 foot=instanceMatrix[3].xyz;
        vec2 right=normalize(vec2(cameraPosition.z-foot.z,foot.x-cameraPosition.x));
        float h=instanceMatrix[1].y;
        vec3 p=foot;
        p.y+=h*position.y;
        p.xz+=right*(position.x*instanceMatrix[0].x);
        float wave=sin(foot.x*.65+foot.z*.26-front.x*.83);
        p.x+=h*position.y*position.y*front.y*(.009+.009*wave);

        vec4 view=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        st=vec2((variation.x+.018+.964*uv.x)*.25,uv.y);
        shade=vec3(variation.y,uv.y,length(view.xyz));
        air=valleyAir(vec3(0.),p,shade.z,valleyFront.x,valleyFront.y,valleyFlash);
        vec3 lit=vec3(.024,.045,.049)*(1.+valleyFlash*2.4);
        pine=valleyAir(lit,p,shade.z,valleyFront.x,valleyFront.y,valleyFlash)-air;
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      varying vec2 st;
      varying vec3 shade;
      varying vec3 air;
      varying vec3 pine;
      void main(){
        vec4 sampleTree=texture2D(atlas,st);
        if(sampleTree.a<mix(.29,.175,smoothstep(75.,175.,shade.z)))discard;
        float light=shade.x*(.34+.66*shade.y)*sampleTree.r;
        gl_FragColor=vec4(air+pine*light,1.);
      }`
  });
  const mesh=new T.InstancedMesh(geo,material,sites.length);
  const pose=new T.Matrix4();
  sites.forEach(({x,y,z,height,width,tile,shade},i)=>{
    variation.set([tile,shade],2*i);
    mesh.setMatrixAt(i,pose.makeScale(width,height,1).setPosition(x,y,z));
  });
  geo.setAttribute('variation',new T.InstancedBufferAttribute(variation,2));
  mesh.name='Bergwald';
  mesh.renderOrder=1;
  mesh.userData.skipAO=true;
  // The rangefinder should hit the hillside, not a transparent canopy corner.
  mesh.raycast=()=>{};
  scene.add(mesh);
  return weather=>front.value.set(weather?.drift??0,weather?.gust??0);
}

// Small cohorts break up regular spacing. Reject steep terrain and ravines.
export function undergrowth(sites,random,ground){
  const young=[];
  for(const tree of sites){
    const {x,y,z}=tree;
    if(tree.height<7||random()<.22)continue;
    const count=z< -112?4:2;
    for(let i=0;i<count;i++){
      const a=random()*Math.PI*2,r=1.4+random()*2.3;
      const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
      if(px> -48&&px<47&&pz> -109&&pz<43)continue;
      if(pz< -150||pz>90||Math.abs(px)>99)continue;
      const base=forestHeight(px,pz,ground);
      if(Math.abs(base-y-.68)>r*1.25||base< -5.9)continue;
      const height=tree.height*(.31+.47*random());
      young.push({x:px,y:base-.49,z:pz,height,width:height*(.54+random()*.24),
        tile:Math.floor(random()*4),shade:.54+random()*.44});
    }
  }
  return young;
}

// Bake broad occlusion from the canopy into the outer terrain vertices.
// No shadow-map layers or per-frame tree queries are needed.
export function canopyShade(sites){
  const cells=new Map();
  for(const tree of sites){
    const radius=Math.max(3.6,tree.width*.93);
    for(let i=Math.floor((tree.x-radius)/8);i<=Math.floor((tree.x+radius)/8);i++){
      for(let j=Math.floor((tree.z-radius)/8);j<=Math.floor((tree.z+radius)/8);j++){
        const id=i*128+j;
        if(!cells.has(id))cells.set(id,[]);
        cells.get(id).push({x:tree.x,z:tree.z,r2:radius*radius});
      }
    }
  }
  return (x,z)=>{
    const cell=cells.get(Math.floor(x/8)*128+Math.floor(z/8));
    if(!cell)return 1;
    let shade=1;
    for(const tree of cell){
      const d=((x-tree.x)**2+(z-tree.z)**2)/tree.r2;
      if(d<1)shade*=1-.56*(1-d)**2;
    }
    return Math.max(.22,shade);
  };
}
