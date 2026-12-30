import {id,sum} from './model.js'

const text=x=>typeof x==='string'&&x.trim()&&x.length<=250
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i])
const repeated=a=>Array.isArray(a)&&a.length===18&&same(a.slice(0,9),a.slice(9))
export function validateCatalog(data){
 const fail=()=>{throw Error('Selecciona un catálogo HoleStats-ES válido. Se conserva el catálogo anterior.')}
 if(data?.format!=='HoleStats-ES-1'||!Array.isArray(data.clubs)||!data.clubs.length)fail()
 const seen=new Set()
 for(const c of data.clubs){
  if(!text(c?.slug)||!text(c.name)||!Array.isArray(c.routes)||!Array.isArray(c.issues)||seen.has(c.slug))fail()
  seen.add(c.slug)
  for(const r of c.routes){
   if(!text(r?.name)||!Number.isInteger(r.n)||!Array.isArray(r.tees))fail()
   for(const t of r.tees){
    if(!text(t?.name))fail()
    if(t.pars&&![t.pars,t.si,t.meters].every(a=>Array.isArray(a)&&a.length===r.n&&a.every(v=>v==null||Number.isFinite(v))))fail()
   }
  }
 }
 return data
}
const teeName=t=>t.name.replaceAll(',',' ·').trim()
const label=(t,i,ts)=>teeName(t)+(ts.filter(x=>teeName(x)===teeName(t)).length>1?' '+(i+1):'')
const playable=t=>[9,18].includes(t?.pars?.length)&&t.pars.every(x=>Number.isInteger(x)&&x>0&&x<=9)
const meters=t=>t.meters.map(x=>Number.isInteger(x)&&x>0&&x<=2000?x:null)
const shortName=s=>s.slice(0,96)
export function integrate(c,r,t,courses,fold){
 if(!playable(t))throw Error('Tarjeta incompleta o longitud no compatible.')
 const arc=c.slug==='arcosur-golf'
 const color={amarillo:'Amarillas',negro:'Negras',rojo:'Rojas'}[norm(r.name).split(' ')[0]]
 const n=fold?9:r.n
 const par=t.pars.slice(0,n)
 const key=JSON.stringify([c.slug,r.name,n,par])
 const target=courses.find(x=>arc&&color&&n===9&&x.id==='arc'&&same(x.par,par)||x.catalogKey===key&&same(x.par,par))
 const title=shortName(c.name+' · '+r.name+(fold?' · 2×9':''))
 const name=courses.some(x=>x.name===title)?shortName(title.slice(0,68)+' · '+teeName(t).slice(0,20)+' '+courses.length):title
 const out=target?structuredClone(target):{id:id(),name,par,tees:[],meters:{},catalogKey:key}
 const bar=arc&&color&&n===9?color:shortName(label(t,r.tees.indexOf(t),r.tees))
 if(['__proto__','constructor','prototype'].includes(bar))throw Error('Nombre de barra no válido')
 if(!out.tees.includes(bar))out.tees.push(bar)
 const m=meters(t).slice(0,n)
 out.meters[bar]=m.map((v,i)=>out.meters[bar]?.[i]??v)
 const meta=out.details??={}
 const old=meta[bar]||{}
 const other=arc?c.routes.find(x=>x.n!==r.n&&norm(x.name).split(' ')[0]===norm(r.name).split(' ')[0])?.tees.find(x=>x.name===t.name):null
 const pair=playable(other)&&same(other.pars.slice(0,9),par)&&same(m,meters(other).slice(0,9))&&(other.pars.length===9||repeated(other.pars)&&repeated(other.meters))
 meta[bar]={...old,source:c.source,date:c.date,city:c.city,region:c.region,lat:c.lat,lng:c.lng}
 for(const a of pair?[other,t]:[t]){
  meta[bar][a.pars.length]??={si:a.si.map(x=>x>0?x:null),slope:a.slope,rating:a.rating,tee:a.name}
 }
 return out
}
export function explorer({data,clubs,modal,esc,opts,add,importFile}){
 const choices=(a)=>a.map((s,i)=>'<option value="'+i+'">'+esc(s)+'</option>').join('')
 const $=s=>document.querySelector('dialog '+s)
 let search='',area='',length='',pp=false
 function browse(){
  const areas=[...new Set(clubs.map(c=>c.region).filter(Boolean))].sort()
  modal('Explorar campos',`<p>España · ${clubs.length} fichas privadas en este dispositivo</p>
  <input id="query" type="search" aria-label="Nombre o localidad" placeholder="Nombre o localidad" value="${esc(search)}">
  <div class="group"><label>Comunidad<select id="region">${opts(['Todas',...areas],area)}</select></label>
  <label>Hoyos<select id="holes">${opts(['Todos','9','18'],length)}</select></label></div>
  <label class="check"><input id="pitch" type="checkbox" ${pp?'checked':''}> Pitch &amp; Putt</label>
  <p id="count" aria-live="polite"></p><div id="results"></div>
  <button type="button" class="wide" id="replace">Actualizar catálogo JSON</button>`)
  $('form').onsubmit=e=>e.preventDefault()
  $('#replace').onclick=importFile
  function list(){
   $("#results").scrollTop=0
   search=$('#query').value
   area=$('#region').value
   length=$('#holes').value
   pp=$('#pitch').checked
   const items=clubs.filter(c=>(area==='Todas'||c.region===area)&&(!pp||c.pp)&&(!+length||c.routes.some(r=>r.n===+length))&&norm([c.name,c.city].join(' ')).includes(norm(search))).sort((a,b)=>a.name.localeCompare(b.name,'es'))
   $('#count').textContent=items.length+' resultados'
   $('#results').replaceChildren()
   function append(start){
    items.slice(start,start+25).forEach(c=>{
     const b=document.createElement('button')
     b.type='button';b.className='result'
     b.innerHTML='<strong>'+esc(c.name)+'</strong><small>'+esc([c.city,c.region].filter(Boolean).join(' · '))+' · '+[...new Set(c.routes.map(r=>r.n))].join(' / ')+' hoyos'+(c.issues.length?' · Barras parciales':'')+'</small>'
     b.onclick=()=>preview(c)
     $('#results').append(b)
    })
    if(items.length>start+25){
     const b=document.createElement('button');b.type='button';b.textContent='Ver más'
     b.onclick=()=>{b.remove();append(start+25)};$('#results').append(b)
    }
   }
   append(0)
  }
  $('form').oninput=list;list()
 }
 function preview(c){
  modal(esc(c.name),`<button type="button" id="back">← Resultados</button><p>${esc([c.city,c.region].filter(Boolean).join(' · '))} · Hole19 · ${esc(c.date)}</p>
  <label>Recorrido<select id="route">${choices(c.routes.map(r=>r.name+' · '+r.n+' hoyos'))}</select></label>
  <label>Barra<select id="bar"></select></label><div id="preview"></div><button class="primary wide" type="button" id="addClub">Añadir a mis campos</button>`)
  $('#back').onclick=browse
  const route=$('#route'),bar=$('#bar'),save=$('#addClub')
  const preferred=c.routes.findIndex(x=>(!+length||x.n===+length)&&x.tees.some(playable))
  if(preferred>=0)route.selectedIndex=preferred
  function show(){
   const r=c.routes[route.selectedIndex],t=r?.tees[bar.selectedIndex],box=$('#preview')
   save.disabled=true
   if(!playable(t)){box.innerHTML='<p>Tarjeta incompleta o recorrido distinto de 9 o 18 hoyos.</p>';return}
   const canFold=repeated(t.pars)&&repeated(t.meters)&&t.meters.every(x=>x>0)
   const m=meters(t)
   const issue=c.issues.includes(r.name+' '+t.name+' revisar valores')
   box.innerHTML=`<p>Par ${sum(t.pars)} · ${m.includes(null)?'Distancias incompletas':sum(m)+' m'} · Slope ${esc(t.slope??'—')} · Valor ${esc(t.rating??'—')}</p>
   ${issue?'<p>Comprueba los metros, el par y los índices de esta barra. Hay valores ausentes o que no coinciden con la ficha.</p>':c.issues.length?'<p>Hay otras barras pendientes de revisión en este campo.</p>':''}
   ${canFold?'<label class="check"><input id="fold" type="checkbox" '+(c.slug==='arcosur-golf'?'checked':'')+'> Dos vueltas al mismo recorrido de 9 hoyos</label>':''}
   <div class="table"><table><tr><th>Hoyo</th><th>Par</th><th>Metros</th><th>Hcp.</th></tr>${t.pars.map((p,i)=>'<tr><td>'+(i+1)+'</td><td>'+p+'</td><td>'+(m[i]??'—')+'</td><td>'+(t.si[i]>0?t.si[i]:'—')+'</td></tr>').join('')}</table></div><p>Se guardará la barra seleccionada y se respetarán las distancias que ya hayas editado.</p>`
   save.disabled=false
   save.onclick=async()=>{try{await add(integrate(c,r,t,data.courses,$('#fold')?.checked))}catch(e){alert(e.message)}}
  }
  route.onchange=()=>{const tees=c.routes[route.selectedIndex]?.tees||[];bar.innerHTML=choices(tees.map((t,i,ts)=>label(t,i,ts)+(playable(t)?'':' · Sin tarjeta')));bar.selectedIndex=Math.max(0,tees.findIndex(playable));show()}
  bar.onchange=show;route.onchange()
 }
 browse()
}
