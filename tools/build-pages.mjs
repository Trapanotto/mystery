// Run from the project root with esbuild 0.25.12 on PATH, or set ESBUILD.
// The entry and shared Three.js code start together. Keep detail effects lazy.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,readdirSync,unlinkSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const bin=process.env.ESBUILD||'esbuild';
if(execFileSync(bin,['--version'],{encoding:'utf8'}).trim()!=='0.25.12')throw Error('Use esbuild 0.25.12');
const dir=mkdtempSync(join(tmpdir(),'reservoir-'));
try{
  const meta=join(dir,'outputs.json');
  execFileSync(bin,['js/main.js','--bundle','--format=esm','--splitting','--outdir=release',
    '--entry-names=[name]-[hash]','--minify','--target=es2022','--metafile='+meta,
    '--alias:three/addons=./vendor/addons','--alias:three=./vendor/three.js']);
  const {outputs}=JSON.parse(readFileSync(meta));
  const main=Object.keys(outputs).find(file=>outputs[file].entryPoint==='js/main.js');
  const modules=[main,...outputs[main].imports.filter(i=>i.kind==='import-statement').map(i=>i.path)];
  const html=readFileSync('index.html','utf8');
  const marker=/const releaseModules=\[.*?\];/;
  if(!marker.test(html))throw Error('Missing release module list');
  writeFileSync('index.html',html.replace(marker,'const releaseModules='+JSON.stringify(modules.map(m=>'./'+m))+';'));
  for(const name of readdirSync('release')){
    if(/^(main|chunk|detailPasses)-[A-Z0-9]{8}\.js$/.test(name)&&!outputs['release/'+name])unlinkSync('release/'+name);
  }
}finally{rmSync(dir,{recursive:true})}
