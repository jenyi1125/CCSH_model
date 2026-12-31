const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright-core');
const root=path.resolve('dist/basketball');
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const target=path.join(root,pathname==='/'?'index.html':pathname.replace(/^\/+/,'')); 
  fs.readFile(target,(err,data)=>{
    if(err){res.writeHead(404);res.end('Not found');return}
    const type=target.endsWith('.js')?'text/javascript; charset=utf-8':target.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream';
    res.writeHead(200,{'content-type':type,'cache-control':'no-store'});res.end(data);
  });
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});
    await page.waitForSelector('#game canvas');
    assert.equal(await page.locator('#player-select option').count(),11,'11 selectable players');
    await page.selectOption('#player-select','hong');
    assert.match(await page.locator('#player-stats').innerText(),/速度/);
    await page.click('#start-button');
    await page.waitForTimeout(250);
    assert.equal(await page.locator('#overlay').isVisible(),false,'start button closes overlay');
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('3D basketball browser smoke test passed');
  }finally{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1});
