import * as T from '../vendor/three.js';

// Folded W-section in front of the existing collision line.
export function guardrail(scene,stain,box,iron,rust){
  const profile=[[-.18,0],[-.16,.055],[-.094,.114],[-.024,.034],[.024,.034],[.094,.114],[.16,.055],[.18,0]];
  const positions=[],uv=[],indices=[];
  for(let section=0;section<5;section++){
    for(let i=0;i<=8;i++){
      const z=12+section*4+i*.51;
      for(const [j,[height,depth]] of profile.entries()){
        const k=positions.length/3;
        positions.push(-3.58+depth+.012*Math.sin(z*2)+section*.004,.67+height+.02*Math.sin(z*1.6),z);
        uv.push(i/8,(height+.18)/.36);
        if(i&&j)indices.push(k-9,k-8,k,k-9,k,k-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const metal=new T.MeshStandardMaterial({map:stain,bumpMap:stain,bumpScale:.016,
    side:T.DoubleSide,metalness:.48,roughness:.41});
  metal.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float corrosion=1.-smoothstep(.18,.36,diffuseColor.r+.14*sin(vMapUv.x*29.)*sin(vMapUv.y*7.));
      diffuseColor.rgb=mix(diffuseColor.rgb*.62,vec3(.095,.029,.01),corrosion*.87);
    `);
  };
  const beam=new T.Mesh(geo,metal);
  beam.receiveShadow=beam.castShadow=true;scene.add(beam);
  for(let i=0;i<10;i++){
    const z=13+i*2;
    box(-3.65,.36,z,.16,.91,.15,i%3?iron:rust);
    for(const y of [.58,.76])box(-3.442,y+.02*Math.sin(z*1.6),z,.044,.05,.05,iron);
  }
}
