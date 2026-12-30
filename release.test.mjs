import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const html=readFileSync('index.html','utf8');
const files=JSON.parse(html.match(/const releaseModules=(\[.*?\]);/)[1]);
assert.equal(files.length,2);
const [main,shared]=files;
for(const file of files)assert(existsSync(file),file);
const source=readFileSync(main,'utf8');
const detail=source.match(/import\("(\.\/detailPasses-[A-Z0-9]+\.js)"\)/)[1];
assert(!files.includes('./release/'+detail.slice(2)));
const effects=readFileSync(new URL(detail,new URL(main,import.meta.url)),'utf8');
for(const code of [source,effects])assert(code.includes(shared.slice('./release/'.length)));
assert(html.includes("location.hostname.endsWith('.github.io')"));
