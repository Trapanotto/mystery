import * as T from '../vendor/three.js';
import {streets} from './villageParts.js';

// One opaque draw per district while its glTF is pending. Dimensions and
// positions come from the same layout as collisions and the paper map.
export function skyline(scene,houses){
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const districts=new Map();
  let points=[],colors=[];
  function triangle(a,b,c,color){
    points.push(...a,...b,...c);
    for(let i=0;i<3;i++)colors.push(...color);
  }
  function quad(a,b,c,d,color){
    triangle(a,b,c,color);
    triangle(a,c,d,color);
  }
  function shell(x,y,z,w,h,d,rise,tower=false){
    const l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2,e=y+h;
    const front=[.055,.059,.062],side=[.025,.031,.037],roof=[.012,.019,.026];
    const timber=[.017,.02,.022];
    // Project the lintel and eaves just beyond the front wall.
    const face=f+.05;
    quad([x-.78,y,face],[x+.78,y,face],[x+.78,y+2.38,face],[x-.78,y+2.38,face],timber);
    for(let j=y+2.9;j<e;j+=3)
      quad([l,j,face],[r,j,face],[r,j+.17,face],[l,j+.17,face],timber);
    for(const u of [f,b]){
      quad([l,y-2,u],[r,y-2,u],[r,e,u],[l,e,u],front);
      if(!tower)triangle([l,e,u],[r,e,u],[x,e+rise,u],front);
      const v=u+(u===f?.03:-.03);
      for(const offset of [-w*.28,w*.28])for(let j=y+1;j<e-1;j+=3){
        const a=x+offset;
        quad([a-.54,j,v],[a+.54,j,v],[a+.54,j+1.2,v],[a-.54,j+1.2,v],roof);
      }
    }
    for(const u of [l,r]){
      quad([u,y-2,b],[u,y-2,f],[u,e,f],[u,e,b],side);
      if(!tower){
        const edge=u+Math.sign(u-x)*.36;
        quad([edge,e-.28,b-.35],[edge,e-.28,f+.35],[x,e+rise,f+.35],[x,e+rise,b-.35],roof);
      }
    }
    if(tower){
      const tip=[x,e+rise,z];
      quad([x-.08,e+rise-.2,z],[x+.08,e+rise-.2,z],[x+.08,e+rise+1.4,z],[x-.08,e+rise+1.4,z],roof);
      quad([x-.55,e+rise+.8,z],[x+.55,e+rise+.8,z],[x+.55,e+rise+1,z],[x-.55,e+rise+1,z],roof);
      for(const u of [l,r])triangle([u,e,b],[u,e,f],tip,roof);
      for(const u of [f,b])triangle([l,e,u],[r,e,u],tip,side);
    }
  }
  function finish(name){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const mesh=new T.Mesh(geo,material);
    mesh.name='Fernsicht '+name;
    mesh.userData.skipAO=true;
    districts.set(name,mesh);
    scene.add(mesh);
    points=[];colors=[];
  }
  streets.forEach((names,i)=>{
    for(const name of names){
      const {x,y,z,w,h,d}=houses[Number(name.slice(4))];
      shell(x,y,z,w,h,d,w*.48);
    }
    finish('street'+i);
  });
  shell(-7,-5.36,-84.25,10,7.6,12.5,4);
  shell(-7,-5.36,-75,6,13.5,6,10.5,true);
  const dial=a=>[-7+1.42*Math.cos(a),5+1.42*Math.sin(a),-71.76];
  for(let i=0;i<16;i++)triangle([-7,5,-71.76],dial(i*Math.PI/8),dial((i+1)*Math.PI/8),[5,1.65,.32]);
  const ink=[.11,.046,.01];
  quad([-7.12,4.96,-71.72],[-6.88,4.96,-71.72],[-6.88,6.1,-71.72],[-7.12,6.1,-71.72],ink);
  quad([-7.9,5.26,-71.72],[-7.86,5.46,-71.72],[-7,5.1,-71.72],[-7,4.9,-71.72],ink);
  finish('church');
  return name=>{
    const mesh=districts.get(name);
    if(!mesh)return;
    scene.remove(mesh);
    mesh.geometry.dispose();
    districts.delete(name);
    if(!districts.size)material.dispose();
  };
}
