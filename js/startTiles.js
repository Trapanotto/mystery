// Row-major order in the small first-frame atlas. Keep the build and
// runtime in sync even when the full material library changes.
export const tileSize=96,columns=6;
export const startTiles=['worn_asphalt','dry_mud_field_001','brown_mud_rocks_01',
  'cracked_concrete_wall','damaged_plaster','brown_planks_03'].flatMap(name=>{
  const packed=name==='worn_asphalt'||name==='damaged_plaster';
  return ['diff','nor_gl',packed?'arm':'rough'].map(kind=>name+'_'+kind+'_1k.jpg');
});
