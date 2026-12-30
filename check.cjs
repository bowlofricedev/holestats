const {chromium}=require('playwright'),fs=require('fs'),server=require('./server.cjs'),assert=require('assert/strict')
async function run(){
 const xlsx=process.argv[2]||require('glob').sync('.codex-attachments/**/gstats.xlsx')[0]
 fs.mkdirSync('.qa',{recursive:true})
 server.listen(0,'127.0.0.1')
 await new Promise(ok=>server.once('listening',ok))
 const url='http://127.0.0.1:'+server.address().port
 const browser=await chromium.launch({channel:'msedge'})
 try{
 const ctx=await browser.newContext({viewport:{width:1366,height:980},colorScheme:'light'})
 let p=await ctx.newPage()
 const errors=[]
 const watch=()=>{p.setDefaultTimeout(4500);p.on('pageerror',e=>{errors.push(e.message);console.error(e)});p.on('dialog',d=>{console.log(d.message());d.accept()})}
 watch()
 const click=a=>p.click('[data-a="'+a+'"]')
 const file=async(a,x)=>{const [f]=await Promise.all([p.waitForEvent('filechooser'),click(a)]);await f.setFiles(x)}
 const confirm=()=>p.click('form .wide')
 const expect=t=>p.getByText(t,{exact:false}).first().waitFor()
 await p.goto(url);await expect('Datos de ejemplo')
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 await p.screenshot({path:'.qa/home.png'})
 await file('import',xlsx);await expect('20 partidas nuevas');await confirm()
 await expect('71,50')
 await p.selectOption('#Barras','Negras');await expect('73,70')
 await click('hole:1');await expect('4,75 golpes');await expect('60,0 %');await click('close')
 await click(2);await file('import',xlsx);await expect('20 duplicadas');await click('close')
 await click(3)
 const [down]=await Promise.all([p.waitForEvent('download'),click('backup')])
 const backup=await down.path(),data=JSON.parse(fs.readFileSync(backup))
 assert.equal(data.rounds.length,20);assert.equal(data.rounds.flatMap(r=>r.scores).length,360)
 assert.equal(data.rounds[0].label,'R10')
 await p.selectOption('#Tema','Oscuro')
 await p.waitForSelector('html[data-theme=dark]')
 const previous=p;p=await ctx.newPage();await previous.close();watch();await ctx.setOffline(true)
 await p.goto(url);await expect('73,70')
 await p.setViewportSize({width:375,height:812})
 await p.screenshot({path:'.qa/mobile.png',fullPage:true})
 for(const i of [0,1,2,3]){
 await click(i);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 await click('new');await p.selectOption('#size','9');await p.locator('#score input').first().fill('5');await confirm();await expect('29,00')
 await click(2);await p.locator('[data-a^="edit:"]').first().click();await p.locator('#score input').first().fill('4');await confirm();await expect('28,00')
 await click(2);await p.locator('[data-a^="edit:"]').first().click();await p.locator('[data-a^="delete:"]').click();await p.waitForSelector('dialog',{state:'hidden'})
 await click(1);await click('course');await p.fill('[name=name]','Campo de prueba');await p.selectOption('#length','18');await confirm();await expect('Par 54')
 await click(3);await file('restore',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await confirm();await expect('71,50')
 await ctx.close();assert.deepEqual(errors,[]);console.log('OK')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())



