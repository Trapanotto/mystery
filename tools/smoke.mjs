// Run against the checked-in production build with an empty browser cache.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {chromium} from 'playwright-core';

const root=resolve('.');
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.jpg':'image/jpeg','.png':'image/png'};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    const name=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!name.startsWith(root+sep))throw Error();
    const bytes=await readFile(name);
    res.writeHead(200,{'Content-Type':types[extname(name)]||'application/octet-stream'});
    res.end(bytes);
  }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
  browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:['--enable-unsafe-swiftshader']});
  for(const mode of ['desktop','mobile','valley']){
    const mobile=mode==='mobile';
    const page=await browser.newPage({
      viewport:mobile?{width:390,height:844}:{width:960,height:540},
      deviceScaleFactor:mobile?3:1,hasTouch:mobile,isMobile:mobile
    });
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',m=>{
      if(m.type()==='error'||/GL_INVALID|Lade Originalmodell|Bisherige Textur/.test(m.text()))errors.push(m.text());
    });
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    await page.addInitScript(mode=>{
      Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>mode==='mobile'?4:12});
      Object.defineProperty(navigator,'deviceMemory',{get:()=>mode==='mobile'?2:8});
      if(mode==='valley'){
        localStorage.setItem('reservoir.quality.1','ultra');
        localStorage.setItem('reservoir.position.1',JSON.stringify({x:6,z:-30,yaw:0,pitch:-.115,house:null,level:0}));
      }
    },mode);
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#startup').hidden||!document.querySelector('#retry').hidden);
    assert.equal(await page.locator('#retry').isVisible(),false,errors.join('\n'));
    const cold=await page.evaluate(()=>{
      const first=performance.getEntriesByName('altgrund:first-frame')[0].startTime;
      const resources=performance.getEntriesByType('resource').filter(r=>r.responseEnd<=first);
      return {ms:Math.round(first),bytes:resources.reduce((n,r)=>n+r.encodedBodySize,0),
        paths:resources.map(r=>new URL(r.name).pathname)};
    });
    console.log(mode,cold.ms+' ms',cold.bytes+' bytes',cold.paths.length+' resources');
    if(mode!=='valley'){
      assert(cold.bytes<1200000);
      assert.deepEqual(cold.paths.filter(p=>p.startsWith('/assets/')).sort(),
        ['alps.jpg','start-light.hdr','start-tiles.jpg','werk.pack'].map(p=>'/assets/mobile/'+p));
      assert(!cold.paths.some(p=>p.includes('detailPasses')));
    }else assert(cold.paths.some(p=>p.includes('street')));
    const key=key=>page.keyboard.press(key);
    await key('F3');
    const stats=page.locator('#frameStats');
    await page.waitForFunction(()=>document.querySelector('#frameStats').textContent.includes('FPS'));
    if(mode==='valley'){
      await page.waitForFunction(()=>/GTAO \d/.test(document.querySelector('#frameStats').textContent));
      assert.match(await stats.innerText(),/Ultra/);
    }else if(mobile){
      assert(await page.locator('#touchPad').isVisible());
      await page.setViewportSize({width:844,height:390});
      await page.waitForFunction(()=>document.querySelector('body>canvas').width>document.querySelector('body>canvas').height);
      assert.match(await stats.innerText(),/GTAO aus|Messung/);
      await page.locator('#touchPad [data-code=KeyM]').tap();
      await page.locator('#map').waitFor();
      await page.locator('#returnMap').tap();
      await page.locator('#map').waitFor({state:'hidden'});
    }else{
      await key('j');
      await page.locator('#journal').waitFor();
      await key('4');
      await key('j');
      await key('g');
      await page.locator('#map').waitFor();
      assert.equal(await page.locator('#destinations').inputValue(),'main0');
      await key('Delete');
      assert.equal(await page.locator('#destinations').inputValue(),'');
      await key('m');
      for(const profile of ['detail','speed']){
        await key('Escape');
        await page.locator('#graphics input[value="'+profile+'"]').check();
        await page.locator('#continue').click();
        await page.waitForFunction(profile=>{
          const label=document.querySelector('#frameStats').textContent;
          return profile==='detail'?/Details/.test(label)&&/GTAO \d/.test(label):/Leistung/.test(label)&&/GTAO aus/.test(label);
        },profile);
      }
    }
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+mode+'.png',scale:'css'});
    await page.close();
    assert.deepEqual(errors,[]);
  }
}finally{
  await browser?.close();
  server.close();
}
