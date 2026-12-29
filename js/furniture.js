// Measurements in metres. Local +Z faces the visitor. Model origins are
// normalised by the loader, so the supplied height is always the floor.
const item=(asset,w,h,d,x=0,z=0,y=0,angle=0)=>({asset,w,h,d,x,z,y,angle});
const top=(asset,w,h,d,x=0,z=0,angle=0)=>item(asset,w,h,d,x,z,null,angle);
const desk=()=>item('metal_office_desk',1.62,.8,.78);
const sideboard=()=>item('ClassicConsole_01',1.52,.91,.6);
const cupboard=()=>item('GothicCommode_01',1.29,1.08,.59);
const chair=()=>item('ArmChair_01',.92,1.16,.87);
const lamp=x=>top('desk-lamp',.21,.48,.37,x,-.04);
const vase=x=>top('antique_ceramic_vase_01',.23,.4,.23,x);
const washbasin=()=>top('stone-vessel-sink-bowl',.49,.22,.4);
const bed=x=>item('GothicBed_01',1.36,1.47,2.12,x,0,0,Math.PI/2);

export const plans={
  stove:[item('electric_stove',.67,.91,.72,-.42),item('ClassicNightstand_01',.66,.74,.49,.39),item('brass_pot_01',.27,.24,.27,.39,0,.74)],
  writing:[item('writing-desk-with-drawers',1.42,.87,.75),top('retro-typewriter',.45,.29,.39,-.15,.04),lamp(.48)],
  radio:[desk(),top('vintage_radio_transceiver',.64,.43,.41,-.16),lamp(.54)],
  pharmacy:[item('painted_wooden_cabinet',1.41,1.23,.62),top('vintage_microscope',.26,.4,.25,-.32),vase(.41)],
  archive:[item('wooden_bookshelf_worn',1.4,2.08,.62)],
  lounge:[item('Sofa_01',1.99,1.01,.85)],
  linen:[bed(.24),item('WoodenTable_02',.42,.58,.49,-1.07,.24),
    item('mantel_clock_01',.32,.29,.14,-1.07,.21,.58,.08)],
  piano:[item('piano',1.64,1.36,.65),item('piano-bench',.79,.51,.43,0,.93,0,.06)],
  study:[item('SchoolDesk_01',1.08,.87,.65,-.34),item('WoodenChair_01',.48,1.25,.51,.58,0,0,-.22)],
  sewing:[item('WoodenTable_01',1.86,.78,.74),top('sewing',.53,.43,.29,-.24),lamp(.61)],
  photo:[desk(),top('filmstrip_projector_8mm',.48,.38,.28,.29),top('vintage_suitcase',.58,.19,.4,-.37,.04,.08)],
  daybed:[item('sofa_02',1.93,.78,.9,-.32),item('WoodenTable_02',.56,.52,.56,1,.26),
    item('tea_set_01',.47,.16,.35,1,.26,.52,-.1)],
  clockmaker:[item('vintage_grandfather_clock_01',.58,2.15,.45,-.58),item('ClassicNightstand_01',.7,.79,.51,.28),item('mantel_clock_01',.42,.35,.15,.28,0,.79)],
  library:[item('Rockingchair_01',.87,1.12,1),item('WoodenTable_02',.44,.59,.55,.79),item('desk-lamp',.21,.44,.33,.79,-.10,.59)],
  basin:[cupboard(),washbasin(),vase(-.46)],
  nursery:[item('wooden-baby-crib',1.48,1.09,.87,-.08),
    item('WoodenChair_01',.46,1.09,.46,1,.18,0,-.32),
    item('ClassicNightstand_01',.43,.68,.45,-1.08),item('desk-lamp',.19,.46,.31,-1.08,0,.68,.26)],
  workbench:[item('wooden-workbench',1.66,1.53,.91)],
  vanity:[sideboard(),washbasin(),lamp(.53)],
  reading:[chair(),item('ClassicNightstand_01',.49,.63,.46,.82),item('desk-lamp',.19,.46,.33,.82,0,.63)],
  pottery:[item('WoodenTable_01',1.87,.72,.69),vase(-.48),top('ceramic_vase_02',.35,.52,.35),top('brass_pot_01',.31,.29,.31,.49)],
  dining:[item('round_wooden_table_01',1.16,.8,1.16),top('tea_set_01',.79,.24,.58)],
  globe:[sideboard(),top('desk-globe',.35,.55,.33,-.23),lamp(.47)],
  attic:[item('wooden-storage-trunk',1.19,.61,.61),top('vintage_suitcase',.64,.21,.41,.04,0,.09)],
  quilt:[item('vintage_day_bed',2.04,1.1,.91,-.29),
    item('ClassicNightstand_01',.49,.67,.46,1.04,-.12),
    item('antique_ceramic_vase_01',.2,.32,.2,1.03,-.15,.67)],
  tools:[item('metal_tool_chest',1.16,.89,.54),top('metal_toolbox',.49,.23,.28,.06)],
  bottles:[cupboard(),vase(-.41),top('ceramic_vase_02',.25,.38,.25,.29)],
  gramophone:[sideboard(),top('vintage-horn-gramophone',.55,.74,.51,-.11)],
  spools:[item('spinning_wheel_01',.53,.98,1.05,0,0,0,Math.PI/2)],
  prints:[item('Shelf_01',1.15,2.12,.35)],
  linenPress:[item('GothicCabinet_01',1.62,2.27,.9)]
};

// The two ground-floor archive shelves sit in narrower rear-wall alcoves.
const upstairsArchive=[{...plans.archive[0],x:-.52},
  item('wooden-storage-trunk',.97,.55,.56,.76,.08),
  item('vintage_suitcase',.65,.2,.4,.71,.1,.55,-.12)];

export function placements(data){
  const groups=[];
  function place(name,x,y,z,angle,items,range=14){
    groups.push({name,x,y,z,angle,items,range});
  }
  for(const r of data.houses){
    const {x,y,z,workX,side,rear}=r;
    r.designs.forEach((key,index)=>place(key,workX,y+index*3,z,-side*Math.PI/2,index===1&&key==='archive'?upstairsArchive:plans[key]));
    place(rear.piece,rear.x,y,rear.z,0,plans[rear.piece]);
    if([2,3,8,9,13].includes(r.id)){
      place('wallShelf',x+side*.45,y+2.24,z-r.d/2+.34,0,[item('floating-wall-shelf',1.92,.13,.36)]);
    }
  }
  for(const s of [-1,1])for(let j=0;j<5;j++)
    place('pew',-7+s*2.35,-5.36,-80-j*1.35,Math.PI,[item('painted_wooden_bench',2.65,.99,.58)],20);
  place('altar',-7,-5.36,-88.6,0,[item('stone-altar',2.91,1.19,1)],23);
  place('station',5,.08,14.66,0,[item('metal_office_desk',2.78,1.055,.88)],23);
  place('locker',4,.08,18,Math.PI/2,[item('vintage_cabinet_01',1.91,2.09,.68)],21);
  return groups;
}
