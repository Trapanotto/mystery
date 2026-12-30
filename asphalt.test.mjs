import assert from 'node:assert/strict';
import {PlaneGeometry} from './vendor/three.js';
import {asphalt,roadLift} from './js/asphalt.js';
import {ground,roadX} from './js/terrain.js';
import {surfaceY} from './js/runoff.js';
import {impactHeight} from './js/weatherFront.js';
const road=asphalt(roadX,ground),{position,normal,uv}=road.attributes;
const stride=road.parameters.widthSegments+1;
assert.ok(road.index.count/3<24*440);
assert.ok(roadLift(1.05,0)<roadLift(.68,0));
assert.ok(roadLift(1.05,0)<roadLift(1.42,0));
for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i),u=uv.getX(i)*5;
  assert.ok(normal.getY(i)>.68);
  assert.ok(Math.abs(x-roadX(z)-u)<.00001);
  if(i%stride)assert.ok(x>position.getX(i-1));
  if(i%stride===0||i%stride===stride-1||z===-70)assert.ok(y<surfaceY(x,z));
  if(Math.abs(u)<2.6&&z>-68){
    assert.ok(y>surfaceY(x,z));
    assert.ok(Math.abs(impactHeight(x,z,()=>false)-y-.016)<.0001);
  }
}
console.log('Road triangles',road.index.count/3,'vertices',position.count);

// Rebuild a float reference from the same triangles, including steep slopes.
const {basinGeometry}=await import('./js/terrain.js');
for(const geometry of [road,basinGeometry([])]){
  const {widthSegments,heightSegments}=geometry.parameters;
  const grid=new PlaneGeometry(1,1,widthSegments,heightSegments);
  assert.deepEqual(geometry.index.array,grid.index.array);
  assert.equal(geometry.attributes.position.count,grid.attributes.position.count);
  assert.equal(geometry.attributes.uv.count,grid.attributes.uv.count);
  const packed=geometry.attributes.normal;
  assert(packed.array instanceof Int16Array&&packed.normalized);
  const reference=geometry.clone();
  reference.deleteAttribute('normal');
  reference.computeVertexNormals();
  const floats=reference.attributes.normal.array;
  assert.equal(packed.array.byteLength,floats.byteLength/2);
  for(let i=0;i<floats.length;i++)
    assert(Math.abs(packed.array[i]/32767-floats[i])<=.5/32767);
}
