import * as T from '../vendor/three.js';

// Concentrate vertices in the broken shoulders. The camber and tyre ruts
// are expressed in metres so their highlights follow every bend.
const offsets=[-3.4,-3.16,-2.94,-2.58,-1.42,-1.05,-.68,0,.68,1.05,1.42,2.58,2.94,3.16,3.4];
export function roadLift(r,z){
  const rut=.013*Math.exp(-((r-1.05)**2)/.06);
  const crown=.019*(1-Math.min(1,r/2.94));
  const edge=.071*T.MathUtils.smoothstep(r,2.87,3.4);
  const end=.088*T.MathUtils.smoothstep(-z,68,70);
  return .032+crown-rut-edge-end;
}

export function asphalt(roadX,ground){
  const geometry=new T.PlaneGeometry(6.8,110,offsets.length-1,280);
  const {position,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const z=-15-position.getY(i),offset=offsets[i%offsets.length];
    const side=Math.sign(offset),r=Math.abs(offset);
    const decay=T.MathUtils.smoothstep(r,2.48,3.4);
    const ragged=.112*Math.sin(1.83*z+side)+.061*Math.sin(5.7*z-2*side)+.055*Math.cos(z*.61);
    const u=offset+side*ragged*decay,x=roadX(z)+u;
    const lift=roadLift(r,z);
    position.setXYZ(i,x,ground(x,z)+lift,z);
    uv.setXY(i,u/5,z/5);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Sample the existing lakebed gravel in the same world projection as the
// adjacent mud. Keep the centre of the road free of extra PBR texture reads.
export const vergeSurface=`
  float across=abs(vMapUv.x)*5.;
  float along=vMapUv.y*5.;
  float meander=.073*sin(along*.38)+.044*sin(along*.87);
  float track=abs(abs(vMapUv.x*5.-meander)-1.05);
  float wear=(1.-smoothstep(.078,.222,track))*(.7+.3*gravel.x);
  float edge=across+.12*sin(along*1.6+sign(vMapUv.x))+.082*cos(along*3.45)
    +.51*(gravel.x-.71)+.34*(gravel.y-.62);
  float verge=max(smoothstep(2.43,3.06,edge),smoothstep(68.,69.78,-along));
  float chips=smoothstep(.025,.094,abs(edge-2.72));
  vec3 gritN=vec3(0.,0.,1.);
  vec3 vergeColor=vec3(0.);
  float gritWet=0.;
  vec3 vergeWorld=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
  vec2 bankUV=mat2(.88,.46,-.46,.88)*vergeWorld.xz*.312;
  vec2 dx=dFdx(bankUV),dy=dFdy(bankUV);
  if(verge>.001){
    vec3 stone=textureGrad(bankColor,bankUV,dx,dy).rgb;
    gritN=textureGrad(bankNormal,bankUV,dx,dy).xyz*2.-1.;
    gritN.xy=mat2(.88,-.46,.46,.88)*gritN.xy*.78;
    gritWet=textureGrad(bankRough,bankUV,dx,dy).r;
    vergeColor=stone*vec3(.225,.231,.216)*(.41+.59*gritWet);
    vergeColor*=mix(1.,.49,1.-smoothstep(-6.12,-5.76,vergeWorld.y));
  }
  water=clamp(water+.23*wear,0.,1.)*(1.-.84*verge);
`;

export const vergeFinish=`
  diffuseColor.rgb*=1.-.31*wear;
  diffuseColor.rgb=mix(diffuseColor.rgb,vergeColor,verge);
  diffuseColor.rgb*=.71+.29*chips;
  roughnessFactor=mix(max(.085,roughnessFactor-.047*wear),.47+.36*gritWet,verge);
`;
