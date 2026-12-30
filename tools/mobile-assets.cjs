// Offline build. Run with Node 22+ and sharp installed. Originals stay intact.
const fs=require('node:fs'),path=require('node:path'),{gzipSync}=require('node:zlib');
const sharp=require('sharp');
const base=path.resolve(__dirname,'../assets'),out=path.join(base,'mobile');
fs.mkdirSync(out,{recursive:true});
const load=name=>fs.readFileSync(path.join(base,name));
const save=(name,data)=>fs.writeFileSync(path.join(out,name),data);
const pad=(n)=>Buffer.alloc((4-n%4)%4);
async function jpeg(data,size,quality=80){
  const image=await sharp(data).resize(size,size,{fit:'inside',withoutEnlargement:true})
    .jpeg({quality,chromaSubsampling:'4:4:4',mozjpeg:true}).toBuffer();
  return image.length<data.length?image:data;
}
// Keep positions and triangles exact. Encode unit normals on a four-byte
// stride and in-range UVs as normalized shorts. Repeating UVs stay float.
function meshStreams(file,source,name){
  const streams=new Map();
  for(const mesh of file.meshes)for(const {attributes} of mesh.primitives){
    for(const key of ['NORMAL','TEXCOORD_0']){
      const a=file.accessors[attributes[key]];
      if(!a||a.componentType!==5126||a.byteOffset||a.min||a.max)continue;
      const view=file.bufferViews[a.bufferView],normal=key==='NORMAL';
      if(view.byteStride||view.byteLength!==a.count*(normal?12:8))continue;
      const input=new Float32Array(source.buffer,source.byteOffset+(view.byteOffset||0),view.byteLength/4);
      const bytes=Buffer.alloc(a.count*4);
      if(normal){
        // Ridge normals are accumulated from triangle areas at runtime.
        if(name==='mountainside')continue;
        for(let i=0;i<a.count;i++)for(let j=0;j<3;j++)
          bytes.writeInt8(Math.round(input[i*3+j]*127),i*4+j);
        a.componentType=5120;view.byteStride=4;
        for(const field of ['extensionsUsed','extensionsRequired']){
          file[field]??=[];
          if(!file[field].includes('KHR_mesh_quantization'))file[field].push('KHR_mesh_quantization');
        }
      }else{
        if(input.some(n=>n<0||n>1))continue;
        for(let i=0;i<input.length;i++)bytes.writeUInt16LE(Math.round(input[i]*65535),2*i);
        a.componentType=5123;
      }
      a.normalized=true;
      streams.set(a.bufferView,bytes);
    }
  }
  return streams;
}

// WebGL reserves 65535 for primitive restart. Only narrow standalone
// index buffers whose complete value range fits below that sentinel.
function compactIndices(file,source,streams){
  for(const mesh of file.meshes)for(const {indices} of mesh.primitives){
    const a=file.accessors[indices];
    if(a?.componentType!==5125||a.type!=='SCALAR'||a.byteOffset||a.sparse)continue;
    const view=file.bufferViews[a.bufferView];
    if(view.byteStride||view.byteLength!==a.count*4||
       file.accessors.some(other=>other!==a&&other.bufferView===a.bufferView))continue;
    const input=new Uint32Array(source.buffer,source.byteOffset+(view.byteOffset||0),a.count);
    if(input.some(index=>index>=65535))continue;
    streams.set(a.bufferView,Buffer.from(Uint16Array.from(input).buffer));
    a.componentType=5123;
  }
}

async function pack(file,source,name,streams=new Map(),imageSize=384){
  // These two startup meshes also shrink on the wire. The furniture
  // indices compress better with gzip in their original 32-bit layout.
  if(name==='fir_sapling'||name==='mountainside')compactIndices(file,source,streams);
  const chunks=[],images=new Set((file.images||[]).map(i=>i.bufferView));
  let length=0;
  for(const [i,v] of file.bufferViews.entries()){
    const offset=v.byteOffset||0;
    let part=streams.get(i)??source.subarray(offset,offset+v.byteLength);
    if(images.has(i)&&part[0]===255&&part[1]===216)part=await jpeg(part,imageSize);
    v.byteOffset=length;v.byteLength=part.length;
    const gap=pad(part.length);
    chunks.push(part,gap);length+=part.length+gap.length;
  }
  file.buffers=[{byteLength:length}];
  const json=Buffer.from(JSON.stringify(file)),space=pad(json.length).fill(32);
  const start=Buffer.alloc(20),bin=Buffer.alloc(8);
  start.write('glTF');start.writeUInt32LE(2,4);
  start.writeUInt32LE(28+json.length+space.length+length,8);
  start.writeUInt32LE(json.length+space.length,12);start.write('JSON',16);
  bin.writeUInt32LE(length);bin.write('BIN',4);
  const bytes=Buffer.concat([start,json,space,bin,...chunks]);
  save(name+'.pack',gzipSync(bytes,{level:9}));
}
async function split(file,part){
  const {includeAddress}=await import('../js/villageParts.js');
  const nodes=new Set(),meshes=new Set(),accessors=new Set(),views=new Set();
  function visit(i){
    nodes.add(i);const n=file.nodes[i];
    if(n.mesh!==undefined)meshes.add(n.mesh);
    n.children?.forEach(visit);
  }
  const scene=file.scenes[0];
  scene.nodes=scene.nodes.filter(i=>includeAddress(part,file.nodes[i].name));
  scene.nodes.forEach(visit);
  for(const i of meshes)for(const p of file.meshes[i].primitives){
    accessors.add(p.indices);
    for(const a of Object.values(p.attributes))accessors.add(a);
  }
  for(const i of accessors)views.add(file.accessors[i].bufferView);
  function compact(key,set){
    const indices=[...set].sort((a,b)=>a-b),lookup=new Map(indices.map((v,i)=>[v,i]));
    file[key]=indices.map(i=>file[key][i]);
    return i=>lookup.get(i);
  }
  const node=compact('nodes',nodes),mesh=compact('meshes',meshes);
  const acc=compact('accessors',accessors),view=compact('bufferViews',views);
  scene.nodes=scene.nodes.map(node);
  for(const n of file.nodes){
    if(n.children)n.children=n.children.map(node);
    if(n.mesh!==undefined)n.mesh=mesh(n.mesh);
  }
  for(const m of file.meshes)for(const p of m.primitives){
    p.indices=acc(p.indices);
    for(const k of Object.keys(p.attributes))p.attributes[k]=acc(p.attributes[k]);
  }
  for(const a of file.accessors)a.bufferView=view(a.bufferView);
}
// Downsample radiance in linear space before re-encoding the HDR probe.
async function probe(){
  const code=fs.readFileSync(path.resolve(__dirname,'../vendor/addons/loaders/RGBELoader.js'),'utf8')
    .replace("'three'",JSON.stringify(new URL('../vendor/three.js',require('node:url').pathToFileURL(__filename)).href));
  const {RGBELoader}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  const three=await import('../vendor/three.js');
  const {width,height,data}=new RGBELoader().setDataType(three.FloatType).parse(Uint8Array.from(load('polyhaven/kloppenheim_06.hdr')).buffer);
  const result=Buffer.alloc(width*height/4);
  for(let y=0;y<height;y+=4)for(let x=0;x<width;x+=4){
    const rgb=[0,0,0];
    for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let c=0;c<3;c++)rgb[c]+=data[((y+j)*width+x+i)*4+c]/16;
    const exp=Math.ceil(Math.log2(Math.max(...rgb,1e-20))),offset=y*width/4+x;
    for(let c=0;c<3;c++)result[offset+c]=Math.round(255*rgb[c]/2**exp);
    result[offset+3]=exp+128;
  }
  save('kloppenheim_06.hdr',Buffer.concat([Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y '+height/4+' +X '+width/4+'\n'),result]));
}
async function architecture(name){
  const id=name==='sperre'?name:'altgrund',file=JSON.parse(load('architecture/'+id+'.gltf'));
  if(id==='altgrund')await split(file,name);
  const source=load('architecture/'+id+'.bin');
  await pack(file,source,name,meshStreams(file,source,name));
}
async function model(name,furniture=false){
  const b=load('models/'+name+'.glb'),end=20+b.readUInt32LE(12);
  const file=JSON.parse(b.subarray(20,end)),source=b.subarray(end+8);
  // Multi-part furniture is merged at runtime. Keep all its vertex
  // streams in the same format even when some UVs exceed one.
  const multipart=file.meshes.length>1||file.meshes[0].primitives.length>1;
  const quantize=!furniture||!multipart||(file.materials.length>1&&name!=='vintage_cabinet_01');
  await pack(file,source,name,quantize?meshStreams(file,source,name):undefined);
}
// Bundle the external buffer and PBR maps so a room needs just one
// request per model. Preserve image indices and material bindings.
async function polyhaven(name){
  const dir='polyhaven/'+name+'/';
  const file=JSON.parse(load(dir+name+'.gltf'));
  const source=load(dir+file.buffers[0].uri);
  const streams=name==='sofa_02'?new Map():meshStreams(file,source,name);
  for(const image of file.images){
    const data=load(dir+image.uri);
    delete image.uri;
    image.mimeType='image/jpeg';
    image.bufferView=file.bufferViews.length;
    file.bufferViews.push({buffer:0,byteLength:data.length});
    streams.set(image.bufferView,data);
  }
  await pack(file,source,name,streams,512);
}
// Keep colour maps and the original full-resolution profile unchanged.
const groundMap=/^(worn_asphalt|brown_mud_rocks_01|dry_mud_field_001)_(arm|rough|nor_gl)_1k\.jpg$/;
async function surfaceImage(folder,name){
  const ground=groundMap.test(name),road=name.startsWith('worn_asphalt');
  const size=ground?(road?512:384):name==='alps.jpg'?1280:road?640:448;
  save(name,await jpeg(load(path.join(folder,name)),size,ground?76:80));
}
async function startAtlas(){
  const {startTiles,tileSize,columns}=await import('../js/startTiles.js');
  const layers=[];
  for(const [i,name] of startTiles.entries()){
    const input=await sharp(load('mobile/'+name)).resize(tileSize,tileSize).png().toBuffer();
    layers.push({input,left:i%columns*tileSize,top:Math.floor(i/columns)*tileSize});
  }
  const canvas={width:tileSize*columns,height:tileSize*Math.ceil(layers.length/columns),channels:3,background:'black'};
  save('start-tiles.jpg',await sharp({create:canvas}).composite(layers)
    .jpeg({quality:82,chromaSubsampling:'4:4:4',mozjpeg:true}).toBuffer());
}
// High-frequency colour detail for the last streaming pass. Leave
// normal and roughness maps at the compact profile's resolution.
async function detailTiles(){
  const {startTiles}=await import('../js/startTiles.js');
  for(const name of startTiles.filter(n=>n.endsWith('_diff_1k.jpg'))){
    const size=/^(dry_mud|brown_mud|worn_asphalt)/.test(name)?1024:768;
    save('detail-'+name,await jpeg(load('polyhaven/'+name),size,78));
  }
}
async function build(){
  if(process.argv.includes('--detail'))return detailTiles();
  if(process.argv.includes('--start'))return startAtlas();
  const {streets}=await import('../js/villageParts.js');
  const parts=['church',...streets.map((_,i)=>'street'+i)];
  if(process.argv.includes('--stream')){
    for(const name of parts)await architecture(name);
    return;
  }
  const {furniturePacks,polyhavenFurniture}=await import('../js/mobileAssets.js');
  if(process.argv.includes('--ground')){
    for(const name of fs.readdirSync(path.join(base,'polyhaven')))
      if(groundMap.test(name))await surfaceImage('polyhaven',name);
    await startAtlas();
    return;
  }
  if(process.argv.includes('--polyhaven')){
    for(const name of polyhavenFurniture)await polyhaven(name);
    return;
  }
  if(process.argv.includes('--furniture')){
    for(const name of furniturePacks)await model(name,true);
    return;
  }
  if(process.argv.includes('--landmarks')){
    await architecture('sperre');
    await model('Nadir');
    return;
  }
  if(process.argv.includes('--buildings')){
    for(const name of ['werk','village',...parts])await architecture(name);
    return;
  }
  for(const name of polyhavenFurniture)await polyhaven(name);
  await probe();
  for(const folder of ['polyhaven','architecture','']){
    for(const name of fs.readdirSync(path.join(base,folder))){
      if(!name.endsWith('.jpg')||(!folder&&!['alps.jpg','interiors.jpg'].includes(name)))continue;
      await surfaceImage(folder,name);
    }
  }
  await startAtlas();
  await detailTiles();
  save('fir-horizon.png',await sharp(load('models/fir-horizon.png')).resize(512).png({palette:true}).toBuffer());
  for(const name of ['werk','village','sperre',...parts])await architecture(name);
  for(const name of ['fir_sapling','dead-pine-tree','tree_stump_01','rock_09','rock_07','rock_moss_set_01',
    'grass_medium_02','dry_branches_medium_01','mountainside','Nadir',...furniturePacks]){
    await model(name,furniturePacks.has(name));
  }
}
build().catch(e=>{console.error(e);process.exitCode=1});
