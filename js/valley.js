// Use the same extinction curve for foliage and the slopes under it.
export const valleyAir=`
  vec4 valleyVeil(vec3 p,float distanceToEye,float drift,float shower,float flash){
    float flow=p.x*.076+p.z*.042-drift*.036;
    float height=p.y-2.6*sin(flow)-1.4*cos(flow*1.63+p.z*.08);
    float low=1.-smoothstep(0.,34.,height);
    float depth=distanceToEye*distanceToEye;
    float extinction=.000016+low*(.000013+shower*.000009);
    float haze=1.-exp(-extinction*depth);
    vec3 veil=mix(vec3(.065,.111,.168),vec3(.103,.162,.215),low);
    return vec4(veil*(1.+flash*.68)*haze,1.-haze);
  }
  vec3 valleyAir(vec3 light,vec3 p,float distanceToEye,float drift,float shower,float flash){
    vec4 layer=valleyVeil(p,distanceToEye,drift,shower,flash);
    return layer.rgb+light*layer.a;
  }
`;

export function valleyUniforms(signal){
  return {valleyFront:signal.valleyFront,valleyFlash:signal.flash};
}
export const valleyPars=`
  uniform vec2 valleyFront;
  uniform float valleyFlash;
  ${valleyAir}
`;
