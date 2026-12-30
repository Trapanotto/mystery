import * as T from '../vendor/three.js';

// Additional castings on the existing glTF drum. Coordinates in metres.
export function fittings(){
  const positions=[],normals=[],colors=[],indices=[];
  const steel=new T.Color(0x77756b),iron=new T.Color(0x302a26),paint=new T.Color(0x67523b);
  const temp=new T.Vector3();
  function part(geo,x,y,z,tint,angle=0){
    geo.rotateZ(angle);geo.translate(x,y,z);
    const {position,normal}=geo.attributes;
    // Keep the primitive's split normals at sharp edges but share each
    // vertex between the triangles that use it.
    const base=positions.length/3;
    for(const index of geo.index.array)indices.push(base+index);
    for(let i=0;i<position.count;i++){
      temp.fromBufferAttribute(position,i).toArray(positions,positions.length);
      temp.fromBufferAttribute(normal,i).toArray(normals,normals.length);
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  const ring=(r,t)=>new T.TorusGeometry(r,t,6,48);
  const nut=(r,h,n=6)=>new T.CylinderGeometry(r,r,h,n).rotateX(Math.PI/2);
  part(ring(.702,.026),0,0,.003,paint);
  part(ring(.307,.026),0,0,.021,steel);
  part(nut(.311,.049,40),0,0,.016,iron);
  part(nut(.166,.026,32),0,0,.204,steel);
  part(nut(.104,.043),0,0,.224,iron);
  part(ring(.102,.008),0,0,.243,paint);
  for(let i=0;i<12;i++){
    const a=Math.PI*i/6,c=Math.cos(a),s=Math.sin(a);
    part(nut(.034,.012,12),.615*c,.615*s,.008,iron);
    part(nut(.024,.027),.615*c,.615*s,.024,steel,a*.73);
    part(nut(.016,.025),.254*c,.254*s,.048,steel,a);
    if(i%2===0)part(new T.BoxGeometry(.348,.04,.04),.503*c,.503*s,.012,paint,a);
  }
  const geo=new T.BufferGeometry();
  for(const [name,array] of [['position',positions],['normal',normals],['color',colors]])
    geo.setAttribute(name,new T.Float32BufferAttribute(array,3));
  geo.setIndex(indices);
  return geo;
}

export function winchFinish(mat,grain){
  const original=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=> 'werk-winch-1';
  mat.onBeforeCompile=shader=>{
    original.call(mat,shader);
    shader.uniforms.winchWear={value:grain};
    shader.fragmentShader='uniform sampler2D winchWear;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec3 wp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec2 sheet=wp.xz-vec2(10.3,16.5);
        vec2 hub=wp.xy-vec2(10.3,1.);
        float radius=length(hub);
        bool floorPlate=wp.y<.086&&wp.x>6.49;
        bool drum=wp.y>.086&&wp.y<1.81&&abs(sheet.x)<.81&&abs(sheet.y)<1.12;
        vec2 coord=floorPlate?wp.xz:wp.xy+wp.z*vec2(.41,.67);
        vec2 patina=texture2D(winchWear,coord*.56).rg;
        vec2 oxide=texture2D(winchWear,coord*2.7).rg;
        float rust=smoothstep(.13,.36,1.-(.64*patina.x+.36*oxide.x)+.055*sin(coord.x*13.+coord.y*9.));
        float paintLoss=0.;
        vec2 treadNormal=vec2(0.);
        float wireSlope=0.;
        float cableDetail=1.-smoothstep(.006,.022,fwidth(wp.z));
        if(floorPlate){
          vec2 tile=wp.xz*vec2(1.,.8);
          vec2 margins=abs(fract(tile+.5)-.5);
          float seam=1.-smoothstep(.002,.007+fwidth(tile.x),min(margins.x,margins.y));
          vec2 cell=wp.xz*13.;
          float orient=mod(floor(cell.x)+floor(cell.y),2.)*2.-1.;
          vec2 q=fract(cell)-.5;
          vec2 ridge=vec2(q.x+orient*q.y,q.y-orient*q.x);
          float lozenge=abs(ridge.x)*1.52+abs(ridge.y)*6.7;
          float detail=1.-smoothstep(.13,.55,length(fwidth(cell)));
          float tread=(1.-smoothstep(.77,1.13,lozenge))*detail;
          treadNormal=vec2(-orient,1.)*sign(ridge.y)*tread*.23;
          float rim=max(abs(sheet.x)-.99,abs(sheet.y)-1.32);
          float line=1.-smoothstep(.028,.043,abs(rim));
          float stripe=step(.5,fract((wp.x+wp.z)*3.9));
          float oil=1.-smoothstep(.1,.65,rim+.52*(patina.x-.58));
          diffuseColor.rgb=mix(vec3(.082,.089,.093),vec3(.26,.124,.049),rust*.8);
          diffuseColor.rgb*=.46+.69*oxide.x+.36*tread;
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.021),vec3(.59,.33,.065),stripe),line*smoothstep(.41,.86,oxide.x));
          diffuseColor.rgb*=(1.-.79*seam)*(1.-oil*.59);
          roughnessFactor=clamp(.51+.23*rust-.23*oil-.16*tread,.18,.85);
        }else if(drum){
          float cable=step(.4,wp.y)*step(radius,.601)*step(abs(sheet.y),.82);
          float wear=smoothstep(.68,.78,radius)+.64*(1.-smoothstep(.15,.3,radius));
          paintLoss=clamp(rust+.29*wear,0.,1.);
          vec3 enamel=mix(vec3(.07,.132,.125),vec3(.134,.061,.024),paintLoss);
          // Raised coils catch the torch on one flank. Keep the grooves
          // shaded and fade the relief once the pitch is subpixel.
          float phase=wp.z*112.+atan(hub.y,hub.x+.0001)*4.;
          float crest=cos(phase)*cableDetail;
          float wire=.67+.31*crest;
          wireSlope=sin(phase)*.55*cable*cableDetail;
          paintLoss*=1.-cable*(.51+.23*crest);
          diffuseColor.rgb=mix(enamel,vec3(.072,.061,.045)*wire,cable)*(.49+.7*oxide.x);
          float mount=1.-smoothstep(.365,.375,wp.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.041,.046,.042)*(.38+.85*oxide.x),mount);
          roughnessFactor=.33+.43*paintLoss-cable*(.025+.037*crest);
        }
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor*=1.-paintLoss*.85;
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        if(wireSlope!=0.)normal=normalize(normal+viewMatrix[2].xyz*wireSlope);
        if(floorPlate)normal=normalize(normal+mat3(viewMatrix)*vec3(treadNormal.x,0.,treadNormal.y));
      `);
  };
}
