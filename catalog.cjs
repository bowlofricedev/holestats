// Private, sequential export of the public directory and scorecards via Edge.
const fs=require('node:fs'),{chromium}=require('playwright')
const dir='private/',root='https://www.hole19golf.com/courses/'
fs.mkdirSync(dir,{recursive:true})
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const read=(file,d)=>fs.existsSync(dir+file)?JSON.parse(fs.readFileSync(dir+file)):d
function write(file,obj){
 fs.writeFileSync(dir+file+'.tmp',JSON.stringify(obj))
 fs.renameSync(dir+file+'.tmp',dir+file)
}
const regions=['Andalucía','Aragón','Asturias','Islas Baleares','País Vasco','Canarias','Cantabria','Castilla y León','Castilla-La Mancha','Cataluña','Comunidad de Madrid','Extremadura','Galicia','La Rioja','Melilla','Navarra','Región de Murcia','Comunidad Valenciana']
const slugs='andalusia aragon asturias balearic-islands basque-country canary-islands cantabria castile-and-leon castile-la-mancha catalonia community-of-madrid extremadura galicia la-rioja melilla navarre region-of-murcia valencian-community'.split(' ')
const region=s=>regions[slugs.indexOf(s)]||s
const pilot=process.argv.includes('--pilot'),refresh=process.argv.includes('--refresh')
let db=refresh?{}:read('progress.json',{}),index=refresh?{}:read('index.json',{}),page
let backoff=0,fatal=false
function checkStatus(r){
 if(r.status()===403)fatal=true
 if(r.status()===429){
 const after=Number(r.headers()['retry-after'])
 backoff=Math.max(backoff,Date.now()+1000*Math.max(65,after||0))
 }
}
async function cooldown(){
 if(fatal)throw Error('HTTP 403')
 if(backoff>Date.now()){
 console.log('HTTP 429. Pausa hasta '+new Date(backoff).toISOString())
 await pause(backoff-Date.now()+1000)
 }
}
const errors=[]
async function open(path,key){
 if(!/^[a-z0-9/-]+$/i.test(path))throw Error('Ruta inválida')
 await cooldown()
 await pause(450)
 const r=await page.goto(root+path,{waitUntil:'domcontentloaded',timeout:22000})
 if(!r.ok())throw Error('HTTP '+r.status())
 const html=await r.text()
 const data=(()=>{
 for(let [,json] of html.matchAll(/<script[^>]*>(.*?)<\/script>/gs)){
 if(!json.trim().startsWith('{'))continue
 try{
 const obj=JSON.parse(json)
 if(obj[key]){
 if(key==='course_identity'){
 const {slug,name,location,latitude,longitude,courses,distance_unit,default_course_scorecard,places_region,description,country_code}=obj[key]
 return {slug,name,location,latitude,longitude,courses,distance_unit,default_course_scorecard,area:places_region?.slug,country_code,pp:/pitch\s*(?:&|and|y|n)\s*putt/i.test(name+' '+description)}
 }
 return {total:obj.total_count,regions:obj.places?.map(x=>x.slug),list:obj[key].map(x=>x.slug)}
 }
 }catch{}
 }
 })()
 if(!data)throw Error('Ficha sin datos')
 return data
}
async function press(el){
 await el.first().evaluate(b=>b.click(),undefined,{timeout:3000})
}
async function directory(area){
 if(index[area]?.done)return
 const path='countries/spain'+(area==='spain'?'':'/regions/'+area)
 const d=await open(path,'course_identities')
 const list=[...d.list]
 for(let i=1;i<Math.ceil(d.total/10);i++){
 await cooldown()
 await pause(850)
 const result=page.waitForResponse(r=>r.url().includes('discover_course_identities/search')&&Number(new URL(r.url()).searchParams.get('page'))===i+1,{timeout:8000}).catch(()=>null)
 await press(page.locator('button').filter({hasText:/^Next$/}))
 const response=await result
 if(!response?.ok())throw Error('Página '+(i+1)+' no disponible '+response?.status())
 const items=(await response.json()).course_identities.map(x=>x.slug)
 list.push(...items)
 }
 index[area]={...d,list,done:list.length===d.total}
 write('index.json',index)
 console.log(area,list.length,d.total)
}
async function choose(label,i,target){
 const b=page.locator('button').filter({hasText:label}).first()
 await press(b)
 const options=await b.evaluateHandle(el=>{
 let p=el.parentElement
 while(p&&p.querySelectorAll('button').length<2)p=p.parentElement
 return p?[...p.querySelectorAll('button')].filter(x=>x!==el):[]
 })
 const names=await options.evaluate(els=>els.map(x=>x.textContent.trim()))
 const match=names.findIndex(n=>n.toLowerCase().split(', ')[0].trim()===target.toLowerCase())
 if(match>=0)i=match
 if(!names[i])throw Error('Opción no disponible '+label+' '+i)
 await options.evaluate((els,k)=>els[k].click(),i)
 await options.dispose()
}
async function extract(slug,initial=false){
 const cache=new Map()
 const response=async r=>{
 if(!r.url().includes('/tee_scorecard?')||!r.ok())return
 try{const id=new URL(r.url()).searchParams.get('course_tee_id');const json=await r.json();if(json.scorecard?.length)cache.set(+id,json.scorecard)}catch{}
 }
 page.on('response',response)
 try{
 const d=await open(slug,'course_identity')
 if(d.country_code!=='ES')throw Error('Fuera de España')
 const item={slug:d.slug,name:d.name,city:d.location?.replace(/, Spain$/,''),region:region(d.area||Object.keys(index).find(k=>k!=='spain'&&index[k].list.includes(slug))||''),lat:d.latitude,lng:d.longitude,pp:d.pp,source:root+d.slug,date:new Date().toISOString().slice(0,10),routes:[],issues:[]}
 let routes=d.courses.filter(x=>x.active_version?.tees?.length)
 for(const [i,c] of routes.entries()){
 const tees=c.active_version.tees
 const prior=db[slug]?.routes.find(v=>v.name===c.name&&v.n===c.holes_count)
 const existing=t=>prior?.tees.find(x=>x.key===t.id||(!x.key&&x.name===t.name&&x.total===t.distance&&x.gender===t.gender))
 const route={name:c.name,n:c.holes_count,tees:[]}
 item.routes.push(route)
 const load=!initial&&!tees.every(t=>existing(t)?.pars)
 if(load&&i){
 await cooldown()
 await choose('Combination:',i,c.name)
 await pause(600)
 }
 if(load&&tees.length>1){
 for(let k=0;k<tees.length;k++){
 if(tees.every(t=>cache.has(t.id)||existing(t)?.pars))break
 await cooldown()
 try{await choose('Tee:',k,'')}catch{break}
 await pause(650)
 }
 }
 for(let tick=0;load&&tick<18&&!tees.every(t=>cache.has(t.id)||existing(t)?.pars);tick++)await pause(70)
 for(const [j,t] of tees.entries()){
 let shots=cache.get(t.id)
 if(!shots&&i===0&&d.default_course_scorecard?.name===t.name&&tees.filter(x=>x.name===t.name).length===1)shots=d.default_course_scorecard.scorecard
 const card={key:t.id,name:t.name,gender:t.gender,slope:t.slope_rating,rating:t.course_rating,unit:d.distance_unit,total:t.distance,par:t.par}
 if(!shots&&existing(t)?.pars){
 route.tees.push(existing(t))
 if(prior&&db[slug].issues.includes(c.name+' '+t.name+' revisar valores'))item.issues.push(c.name+' '+t.name+' revisar valores')
 continue
 }
 route.tees.push(card)
 if(!shots||shots.length!==route.n){item.issues.push(c.name+' '+t.name+' sin tarjeta');continue}
 shots.sort((a,b)=>a.hole_index-b.hole_index)
 const factor={metric:1,imperial:.9144}[d.distance_unit]
 card.pars=shots.map(x=>x.par)
 card.si=shots.map(x=>x.stroke_index)
 card.meters=shots.map(x=>factor&&x.distance>0?Math.round(x.distance*factor):null)
 if(!factor||card.meters.includes(null)||card.pars.reduce((x,y)=>x+y,0)!==card.par||shots.reduce((n,x)=>n+x.distance,0)!==card.total||!card.si.every(x=>x>0))item.issues.push(c.name+' '+t.name+' revisar valores')
 }
 }
 if(!routes.length)item.issues.push('Sin recorridos')
 return item
 }finally{page.off('response',response)}
}
const unique=()=>[...new Set(Object.values(index).flatMap(x=>x.list))]
function report(){
 const clubs=unique().flatMap(k=>db[k]?[db[k]]:[])
 const cards=clubs.flatMap(c=>c.routes.flatMap(r=>r.tees))
 const report={expected:index.spain?.total,found:unique().length,processed:clubs.length,duplicates:Object.entries(index).filter(([a])=>a!=='spain').flatMap(([,v])=>v.list).length-new Set(Object.entries(index).filter(([a])=>a!=='spain').flatMap(([,v])=>v.list)).size,routes:clubs.flatMap(x=>x.routes).length,tees:cards.length,cards:cards.filter(t=>t.pars).length,incomplete:clubs.filter(x=>x.issues.length).map(x=>[x.slug,x.issues]),pending:unique().filter(k=>!db[k]),errors}
 write('HoleStats-ES.json',{format:'HoleStats-ES-1',clubs})
 const rows=[['Campo','Localidad','Comunidad','Ficha'],...clubs.map(c=>[c.name,c.city,c.region,c.source]).sort((a,b)=>a[0].localeCompare(b[0],'es'))]
 const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n')
 fs.writeFileSync(dir+'Campos-ES.csv','\ufeff'+csv)
 report.regions=new Set(clubs.map(c=>c.region)).size
 report.mode=process.argv.includes('--list')||process.argv.includes('--report')?'Listado de campos con barras parciales':'Extracción de tarjetas'
 write('informe.json',report)
 console.log({...report,incomplete:report.incomplete.length,pending:report.pending.length,errors:errors.length})
}
async function run(){
 const browser=await chromium.launch({channel:'msedge'})
 try{
 page=await browser.newPage({locale:'en-US'})
 page.setDefaultTimeout(5000)
 page.on('response',r=>{if(/tee_scorecard|discover_course_identities\/search/.test(r.url()))checkStatus(r)})
 let initial=false
 await page.route('**/*',r=>['font','image','media'].includes(r.request().resourceType())||initial&&r.request().resourceType()!=='document'?r.abort():r.continue())
 for(let area of pilot?['aragon']:['spain','aragon',...slugs.filter(s=>s!=='aragon')]){
 try{await directory(area)}catch(e){console.error(area,e.message);errors.push([area,e.message]);if(/HTTP (403|429)/.test(e.message))throw e}
 }
 const list=pilot?['arcosur-golf',...(index.aragon?.list||[]).filter(s=>s!=='arcosur-golf').slice(0,2)]:unique()
 let failures=0
 for(const phase of pilot?['full']:process.argv.includes('--list')?['initial']:['initial','full','retry']){
 initial=phase==='initial'
 let count=0
 for(const slug of list){
 if(db[slug]&&(phase==='initial'||!db[slug].issues.some(s=>s.endsWith('sin tarjeta'))))continue
 try{
 const item=await extract(slug,phase==='initial')
 db[slug]=item;write('progress.json',db)
 console.log(Object.keys(db).length,slug,item.routes.length,item.issues.length)
 failures=0
 }catch(e){console.error(slug,e.message);errors.push([slug,e.message]);if(++failures>=3||/HTTP (403|429)/.test(e.message))throw e}
 if(++count%10===0)report()
 }
 report()
 }
 }finally{report();await browser.close()}
}
if(process.argv.includes('--report'))report()
else run().catch(e=>{console.error(e.message);process.exitCode=1})
