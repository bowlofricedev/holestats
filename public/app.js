import {base,id,sample,validate,readExcel,ordered,stats,distribution,sum,mean} from './model.js'
import {explorer,validateCatalog} from './catalog.js'
let clubs=[]
const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=(n,d=2)=>n.toFixed(d).replace('.',',')
const sign=n=>n>0?'+'+n:String(n)
const icon=n=>'<i data-lucide="'+n+'"></i>'
const btn=(a,t,i='',cls='')=>`<button type="button" class="${cls}" data-a="${a}">${i?icon(i):''}${t}</button>`
const opts=(a,v)=>a.map(x=>`<option ${v===x?'selected':''}>${esc(x)}</option>`).join('')
const pick=(key,a,v,i='')=>`<label class="pick">${i?icon(i):''}<select aria-label="${key}" id="${key}">${opts(a,v)}</select>${icon('chevron-down')}</label>`
const paint=()=>lucide.createIcons()
const media=matchMedia('(prefers-color-scheme: dark)')
let data,db,page=0,course,tee,size=18,limit=10,charts=[],demo,rows,info,timer
const pages=['Inicio','Campos','Partidas','Ajustes'],icons=['layout-dashboard','flag','clipboard-list','settings']
function toast(s){$('#toast').textContent=s;$('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,4200)}
function modal(title,html,action){
 dlg.innerHTML=`<div class="row"><h2>${title}</h2>${btn('close','','x')}</div><form>${html}${action?'<button class="primary wide">Confirmar</button>':''}</form>`
 dlg.querySelector('form').onsubmit=async e=>{e.preventDefault();try{await action?.(new FormData(e.target))}catch(err){alert(err.message)}}
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0;paint()
}
function transaction(write,key="data"){
 return new Promise((ok,fail)=>{
 const tx=db.transaction('store',write?'readwrite':'readonly'),store=tx.objectStore('store')
 const req=write?store.put(write,key):store.get(key)
 tx.oncomplete=()=>ok(req.result)
 tx.onabort=()=>fail(Error('No se pudo acceder al almacenamiento local.'))
 })
}
async function save(next,msg){
 validate(next)
 await transaction(next)
 data=next;dlg.close();render();toast(msg)
}
function focusRound(r){
 course=data.courses.find(c=>c.id===r.course);tee=r.tee;size=r.scores.length;page=0;limit=0
}
function render(){
 charts.forEach(x=>x.destroy());charts=[]
 document.documentElement.dataset.theme=data.theme==='auto'?(media.matches?'dark':'light'):data.theme
 $('header').innerHTML=`<div class="wrap row"><button data-a="0" class="brand"><img src="192.png" alt="">Hole<span>Stats</span></button><nav>${pages.map((t,i)=>btn(i,t,icons[i],page===i?'active':'')).join('')}</nav>${btn('new','Nueva partida','plus','primary')}</div>`
 demo=!data.rounds.length&&course.id==='arc'&&course.tees.includes('Negras')&&course.tees.includes('Amarillas')&&course.par.length===9&&course.tees.length===2
 main.innerHTML=[home,courses,history,settings][page]()
 paint()
 if(page===0&&rows.length)draw()
}
const colors=['#4cb9cd','#20ac7c','#f5b84b','#ef7866']
function breakdown(holes){
 const counts=distribution(holes)
 return ['Birdie o mejor','Par','Bogey','Doble o peor'].map((t,i)=>`<div class="row legend"><span><b style="background:${colors[i]}"></b>${t}</span><strong>${num(100*counts[i]/sum(counts),1)} %</strong></div>`).join('')
}
function home(){
 const all=ordered((demo?sample():data.rounds).filter(r=>r.course===course.id&&r.scores.length===size))
 rows=all.filter(r=>r.tee===tee).slice(-limit)
 const head=`<div class="row filters"><div class="group">${pick('Campo',data.courses.map(c=>c.name),course.name,'map-pin')}${pick('Barras',course.tees,tee,'circle')}${pick('Hoyos',['9 hoyos','18 hoyos'],size+' hoyos')}</div>${pick('Periodo',['Últimas 5','Últimas 10','Últimas 20','Todo el historial'],limit?'Últimas '+limit:'Todo el historial','calendar-days')}</div>`
 if(!rows.length)return head+'<section><h2>Sin partidas con estos filtros</h2><p>Elige otras barras o registra tu primera tarjeta.</p>'+btn('import','Importar Excel','upload')+'</section>'
 info=stats(course,rows)
 const {avg,totals,ranked,holes,sd}=info
 const par=sum(Array.from({length:size},(_,i)=>course.par[i%course.par.length]))
 const metric=(t,v)=>`<div><small>${t}</small><strong>${v}</strong></div>`
 const best=ranked.at(-1),worst=ranked[0]
 return head+`<article class="hero"><div class="eyebrow">${icon('flag')} Media de golpes ${demo?'<em>Ejemplo</em>':''}</div>
 <div class="big">${num(avg)} <span>${avg>par?'+':''}${num(avg-par)} sobre par</span></div>
 <div class="group metrics">${metric('Mejor',Math.min(...totals))}${metric('Peor',Math.max(...totals))}${metric('Partidas',rows.length)}</div></article>
 ${demo?'<div class="row notice">Datos de ejemplo'+btn('import','Importar mi Excel','upload')+'</div>':''}
 <div class="grid"><section><div class="row"><h2>Evolución</h2><small>Golpes por partida</small></div><div class="line"><canvas id="line" aria-label="Resultados de más antiguo a más reciente"></canvas></div></section>
 <section><h2>Distribución de resultados</h2><div class="split"><div class="ring"><canvas id="ring"></canvas><div><strong>${rows.length*size}</strong><small>Hoyos</small></div></div><div>${breakdown(holes)}</div></div></section></div>
 <section><div class="row"><h2>Rendimiento por hoyo</h2><small>Media de golpes</small></div><div class="holes">${holes.map(h=>btn('hole:'+h.i,`<small>Hoyo ${h.i+1}</small><strong>${num(h.avg)}</strong><small>Par ${h.par}</small>`,'',h.over===worst.over&&best.over!==worst.over?'bad':h.over===best.over?'good':'')).join('')}</div>
 <p>${best.over===worst.over?'Todos los hoyos tienen la misma media respecto al par.':'Tu mejor media respecto al par está en el hoyo '+(best.i+1)+'. El hoyo '+(worst.i+1)+' es el que más te cuesta.'}</p></section>
 <section><h2>Comparativa de barras</h2><div class="table"><table><thead><tr><th>Barras</th><th>Partidas</th>${size===18?'<th>1–9</th><th>10–18</th>':''}<th>Media</th></tr></thead><tbody>${course.tees.map(t=>{
 let a=all.filter(r=>r.tee===t).slice(-limit)
 const val=i=>a.length?num(mean(a.map(r=>sum(r.scores.slice(i,i+9))))):'—'
 return '<tr><td>'+esc(t)+'</td><td>'+a.length+'</td>'+(size===18?'<td>'+val(0)+'</td><td>'+val(9)+'</td>':'')+'<td>'+(a.length?num(mean(a.map(r=>sum(r.scores)))):'—')+'</td></tr>'
 }).join('')}</tbody></table></div><p>Regularidad en ${esc(tee)} · Desviación típica de ${num(sd)} golpes. Cuanto menor, más constantes son tus resultados.</p></section>`
}
function draw(){
 const ctx=$('#line').getContext('2d'),g=ctx.createLinearGradient(0,0,0,190)
 g.addColorStop(0,'#1ab77e50');g.addColorStop(1,'#1ab77e00')
 const color=getComputedStyle(main).getPropertyValue('--muted')
 const options={maintainAspectRatio:false,animation:false,plugins:{legend:{display:false}}}
 charts.push(new Chart(ctx,{type:'line',data:{labels:rows.map((r,i)=>r.date?r.date.slice(5).split('-').reverse().join('/'):demo?i+1:r.label),datasets:[{data:info.totals,fill:true,backgroundColor:g,borderColor:'#18ac79',pointBackgroundColor:'#18ac79',pointBorderColor:'#fff',pointBorderWidth:2,pointRadius:4,tension:.32}]},options:{...options,interaction:{intersect:false,mode:'index'},scales:{x:{ticks:{color,maxTicksLimit:10},grid:{display:false}},y:{border:{display:false},ticks:{color,precision:0,maxTicksLimit:6},grid:{color:'#95aa9e33'}}}}}))
 charts.push(new Chart($('#ring'),{type:'doughnut',data:{labels:['Birdie o mejor','Par','Bogey','Doble o peor'],datasets:[{data:distribution(info.holes),backgroundColor:colors,borderWidth:0,spacing:3}]},options:{...options,cutout:'76%'}}))
}
function explore(){
 explorer({data,clubs,modal,esc,opts,add:async item=>{
 const exists=data.courses.some(c=>c.id===item.id)
 const next=exists?data.courses.map(c=>c.id===item.id?item:c):[...data.courses,item]
 await save({...data,courses:next},exists?'Campo actualizado':'Campo añadido')
 if(course.id===item.id)course=item
 }})
}
let loadingCatalog
function loadCatalog(){
 if(loadingCatalog)return loadingCatalog
 loadingCatalog=(async()=>{
  try{
   const response=await fetch('./campos-es.json')
   if(!response.ok)throw Error('Catálogo no disponible')
   clubs=validateCatalog(await response.json()).clubs
  }catch{
   const previous=await transaction(null,'catalog').catch(()=>null)
   if(previous?.clubs?.length)clubs=previous.clubs
  }finally{
   loadingCatalog=null
   if(page===1)render()
  }
 })()
 return loadingCatalog
}
function courses(){
 return '<div class="row"><h1>Mis campos</h1>'+btn('course','Añadir campo','plus')+'</div><section class="library"><h2>Explorar campos</h2><p>'+(clubs.length?'España · '+clubs.length+' campos · Busca por nombre o localidad':loadingCatalog?'Cargando campos de España…':'No se pudo cargar el catálogo. Comprueba tu conexión.')+'</p>'+btn('explore',clubs.length?'Buscar campos':loadingCatalog?'Cargando…':'Reintentar',clubs.length?'search':'refresh-cw','primary')+'</section>'+data.courses.map(c=>`<section><div class="row"><h2>${esc(c.name)}</h2>${btn('course:'+c.id,'Editar','pencil')}</div><p>${c.par.length} hoyos · Par ${sum(c.par)} · ${esc(c.tees.join(' / '))}</p><div class="group">${btn('view:'+c.id,'Ver estadísticas','chart-no-axes-combined','primary')}${Object.keys(c.details||{}).length?btn('detail:'+c.id,'Fichas de barras','flag'):''}</div></section>`).join('')
}
function detailForm(c){
 const entries=c.tees.flatMap(t=>[9,18].filter(n=>c.details[t]?.[n]).map(n=>({t,n})))
 if(!entries.length)return
 modal('Fichas de barras',`<label>Barra y recorrido<select id="details">${opts(entries.map(({t,n})=>t+' · '+n+' hoyos'))}</select></label><div id="hcp"></div>`,async f=>{
 const {t,n}=entries[$('#details').selectedIndex]
 const item=structuredClone(c)
 const card=item.details[t][n]
 card.si=Array.from({length:n},(_,i)=>+f.get('s'+i)||null)
 card.slope=+f.get('slope')||null;card.rating=+f.get('rating')||null
 await save({...data,courses:data.courses.map(x=>x===c?item:x)},'Ficha actualizada')
 if(course===c)course=item
 })
 function fill(){
 const {t,n}=entries[$('#details').selectedIndex],info=c.details[t],card=info[n]
 const input=(key,v,max,step=1)=>'<input type="number" step="'+step+'" min="0" max="'+max+'" name="'+key+'" value="'+esc(v??'')+'">'
 $('#hcp').innerHTML=`<p>${esc(info.city)} · ${esc(info.region)} · Hole19 · ${esc(info.date)}</p><div class="group"><label>Slope${input('slope',card.slope,200)}</label><label>Valor${input('rating',card.rating,150,.1)}</label></div>
 <div class="table"><table><tr><th>Hoyo</th><th>Par</th><th>Metros</th><th>Hcp.</th></tr>${Array.from({length:n},(_,i)=>'<tr><td>'+(i+1)+'</td><td>'+c.par[i%c.par.length]+'</td><td>'+(c.meters[t]?.[i%c.par.length]??'—')+'</td><td>'+input('s'+i,card.si?.[i],36)+'</td></tr>').join('')}</table></div>`
 }
 $('#details').onchange=fill;fill()
}
function history(){
 return '<div class="row"><h1>Partidas</h1>'+btn('import','Importar Excel','upload')+'</div><section>'+(data.rounds.length?ordered(data.rounds).reverse().map(r=>`<div class="row entry"><div><strong>${esc(data.courses.find(c=>c.id===r.course).name)} · ${esc(r.tee)}</strong><small>${r.date?r.date.split('-').reverse().join('/'):'Excel · '+esc(r.label)} · ${r.scores.length} hoyos</small></div><b>${sum(r.scores)}</b>${btn('edit:'+r.id,'Editar','pencil')}</div>`).join(''):'Tus partidas aparecerán aquí. Puedes importar el Excel de Arcosur o crear una tarjeta nueva.')+'</section>'
}
function settings(){
 return `<h1>Ajustes</h1><section><h2>Apariencia</h2><p>Elige tu tema</p>${pick('Tema',['Automático','Claro','Oscuro'],{auto:'Automático',light:'Claro',dark:'Oscuro'}[data.theme])}</section>
 <section><h2>Copia de seguridad</h2><p>Tus datos se guardan en este navegador. Exporta una copia antes de cambiar de dispositivo o borrar datos.</p><div class="group">${btn('backup','Exportar JSON','download','primary')}${btn('restore','Restaurar copia','upload')}</div></section>
 <section><h2>HoleStats 0.2.1</h2><p>Instala la app desde el menú del navegador o usa Compartir y Añadir a pantalla de inicio en iPhone. Tras la primera carga podrás usarla sin conexión.</p><a href="licenses.txt">Licencias</a></section>`
}
function courseForm(c){
 const locked=c&&(c.id==='arc'||data.rounds.some(r=>r.course===c.id))
 modal(c?'Editar campo':'Nuevo campo',`<label>Nombre<input name="name" required maxlength="60" value="${esc(c?.name||'')}" ${c?.id==='arc'?'readonly':''}></label>
 <label>Hoyos<select id="length" ${locked?'disabled':''}>${opts([9,18],c?.par.length)}</select></label>
 <label>Barras separadas por comas<input required id="tees" value="${esc(c?.tees.join(', ')||'Amarillas, Blancas')}"></label>
 <p>Indica el par y, si quieres, los metros desde cada barra.${locked?' Se conservan el par y las barras existentes.':''}</p><div class="table" id="pars"></div>`,async f=>{
 const name=f.get('name').trim()
 if(data.courses.some(x=>x.id!==c?.id&&x.name.toLowerCase()===name.toLowerCase()))throw Error('Ya existe ese campo.')
 const tees=names(),par=Array.from({length:+$('#length').value},(_,i)=>+f.get('p'+i))
 if(locked&&c.tees.some(t=>!tees.includes(t)))throw Error('Mantén las barras originales.')
 const meters=Object.fromEntries(tees.map((t,j)=>[t,par.map((_,i)=>+f.get('m'+j+'_'+i)||null)]))
 const next={...c,id:c?.id||id(),name,tees,par,meters}
 if(next.details)next.details=Object.fromEntries(Object.entries(next.details).filter(([t])=>tees.includes(t)))
 const list=c?data.courses.map(x=>x.id===c.id?next:x):[...data.courses,next]
 await save({...data,courses:list},'Campo guardado')
 if(course.id===next.id){course=next;tee=next.tees[0]}
 })
 const names=()=>$('#tees').value.split(',').map(t=>t.trim()).filter(Boolean)
 function fields(){
 const ts=names(),old=new FormData($('form'))
 $('#pars').innerHTML='<table><tr><th>Hoyo</th><th>Par</th>'+ts.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr>'+Array.from({length:+$('#length').value},(_,i)=>`<tr><td>${i+1}</td><td><input type="number" required min="1" max="9" name="p${i}" value="${old.get('p'+i)||c?.par[i]||3}" ${locked?'readonly':''}></td>${ts.map((t,j)=>`<td><input type="number" min="1" max="2000" placeholder="m" name="m${j}_${i}" value="${old.get('m'+j+'_'+i)??c?.meters[t]?.[i]??''}"></td>`).join('')}</tr>`).join('')+'</table>'
 }
 $('#length').onchange=$('#tees').onchange=fields;fields()
}
function card(r){
 let c=r?data.courses.find(x=>x.id===r.course):course
 const now=new Date(),today=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
 modal(r?'Editar partida':'Nueva partida',`<label>Campo<select id="club">${opts(data.courses.map(x=>x.name),c.name)}</select></label>
 <div class="group"><label>Barras<select id="tee">${opts(c.tees,r?.tee||tee)}</select></label><label>Hoyos<select id="size">${opts([9,18],r?.scores.length||size)}</select></label></div>
 <label>Fecha ${r?.label?'· '+esc(r.label):''}<input type="date" name="date" ${r?.label?'':'required'} value="${r?r.date:today}"></label>
 <div id="score"></div><p id="total"></p>${r?btn('delete:'+r.id,'Eliminar partida','trash-2','danger'):''}`,async f=>{
 let item={...r,id:r?.id||id(),course:c.id,date:f.get('date'),tee:$('#tee').value,scores:scores()}
 const next={...data,rounds:r?data.rounds.map(x=>x===r?item:x):[...data.rounds,item]}
 validate(next);focusRound(item);await save(next,'Partida guardada')
 })
 const scores=()=>Array.from(document.querySelectorAll('#score input'),x=>+x.value)
 function total(){
 const a=scores(),n=sum(a),par=sum(a.map((_,i)=>c.par[i%c.par.length]))
 $('#total').textContent='Total · '+n+' golpes ('+sign(n-par)+') · Par '+par
 }
 function fields(initial=false){
 const a=initial?(r?.scores||[]):scores()
 $('#score').innerHTML=Array.from({length:+$('#size').value/9},(_,j)=>'<h3>'+(c.par.length===9?'Vuelta '+(j+1):j?'Hoyos 10–18':'Hoyos 1–9')+'</h3><div class="score">'+Array.from({length:9},(_,k)=>{
 let i=j*9+k,h=i%c.par.length,p=c.par[h]
 const bar=$('#tee').value,si=c.details?.[bar]?.[$('#size').value]?.si?.[i],m=c.meters[bar]?.[h]
 return `<label>H${h+1} · P${p}${m||si?'<small>'+[m?m+' m':'',si?'Hcp '+esc(si):''].filter(Boolean).join(' · ')+'</small>':''}<input type="number" inputmode="numeric" min="1" max="99" required value="${a[i]??p}"></label>`
 }).join('')+'</div>').join('')
 $('#score').oninput=total;$('#score').onfocusin=e=>e.target.select();total()
 }
 $('#club').onchange=e=>{c=data.courses[e.target.selectedIndex];$('#tee').innerHTML=opts(c.tees);fields()}
 $('#tee').onchange=$('#size').onchange=()=>fields();fields(true)
}
async function loadFile(excel){
 const input=document.createElement('input');input.type='file';input.accept=excel?'.xlsx':'.json'
 input.onchange=async()=>{
 try{
 const file=input.files[0];if(!file)return
 if(!excel){
 const next=validate(JSON.parse(await file.text()))
 modal('Restaurar copia','<p>Se sustituirán todos los datos locales por '+next.courses.length+' campos y '+next.rounds.length+' partidas. Esta acción no se puede deshacer.</p>',async()=>{
 course=next.courses[0];tee=course.tees[0];size=18;page=0;await save(next,'Copia restaurada')
 });return
 }
 const list=await readExcel(file,data.courses.find(c=>c.id==='arc'))
 const fresh=list.filter(r=>!data.rounds.some(x=>x.course===r.course&&x.tee===r.tee&&String(x.scores)===String(r.scores)&&(!x.label||x.label===r.label)))
 modal('Importar Arcosur',`<p>${fresh.length} partidas nuevas · ${list.length-fresh.length} duplicadas omitidas. R1 es la más reciente de cada hoja. No se asignarán fechas.</p>${fresh.map(r=>'<div class="row entry">'+esc(r.tee)+' · '+r.label+'<b>'+sum(r.scores.slice(0,9))+' + '+sum(r.scores.slice(9))+' = '+sum(r.scores)+'</b></div>').join('')}`,fresh.length?async()=>{
 focusRound(fresh[0]);await save({...data,rounds:[...data.rounds,...fresh]},'Partidas importadas')
 }:null)
 }catch(e){alert('No se pudo importar el archivo. '+e.message)}
 }
 input.click()
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]');if(!b)return
 const [a,k]=b.dataset.a.split(':'),c=data.courses.find(x=>x.id===k),r=data.rounds.find(x=>x.id===k)
 if(a==='explore'){
 if(!clubs.length)await loadCatalog()
 if(clubs.length&&page===1)explore()
 return
 }
 if(a==='close')return dlg.close()
 if(a==='new'||a==='edit')return card(r)
 if(a==='course')return courseForm(c)
 if(a==='detail')return detailForm(c)
 if(a==='delete'){
 if(confirm('¿Eliminar esta partida?'))save({...data,rounds:data.rounds.filter(x=>x!==r)},'Partida eliminada').catch(e=>alert(e.message))
 return
 }
 if(a==='hole'){
 const h=info.holes[k],m=course.meters[tee]?.[k]
 const si=course.details?.[tee]?.[size]?.si
 const indices=Array.isArray(si)?si.filter((_,i)=>i%course.par.length===h.i).filter(Boolean).join(' / '):''
 return modal('Hoyo '+(h.i+1),`<p>${esc(course.name)} · ${esc(tee)} · Par ${h.par} ${m?' · '+esc(m)+' m':''}${indices?' · Hcp '+esc(indices):''}</p><h1>${num(h.avg)} golpes</h1><p>${h.shots.length} registros · Mejor ${Math.min(...h.shots)} · Peor ${Math.max(...h.shots)}</p>${breakdown([h])}<h3>Histórico de golpes</h3><div class="group">${h.shots.map(n=>'<b class="chip">'+n+'</b>').join('')}</div><p>Del más antiguo al más reciente.</p>`)
 }
 if(a==='backup'){
 const link=document.createElement('a');link.download='HoleStats.json';link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);return
 }
 if(a==='import'||a==='restore')return loadFile(a==='import')
 if(a==='view'){
 course=c;const last=ordered(data.rounds.filter(x=>x.course===c.id)).at(-1)
 tee=last?.tee||course.tees[0];size=last?.scores.length||18;page=0
 }else page=+a
 render();scrollTo(0,0)
})
main.onchange=e=>{
 const el=e.target
 if(el.id==='Tema')return save({...data,theme:['auto','light','dark'][el.selectedIndex]},'Tema actualizado').catch(e=>alert(e.message))
 if(el.id==='Campo'){course=data.courses[el.selectedIndex];tee=course.tees[0]}
 if(el.id==='Barras')tee=el.value
 if(el.id==='Hoyos')size=parseInt(el.value)
 if(el.id==='Periodo')limit=[5,10,20,0][el.selectedIndex]
 render()
}
async function start(){
 db=await new Promise((ok,fail)=>{
 const req=indexedDB.open('holestats',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('store')
 req.onsuccess=()=>ok(req.result);req.onerror=fail
 })

 data=validate(await transaction()||base());course=data.courses[0];tee=course.tees[0]
 if(data.rounds.length)focusRound(ordered(data.rounds).at(-1))
 loadCatalog();render();media.onchange=()=>render()
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('Sin conexión no disponible'))
}
start().catch(e=>{console.error(e);main.textContent='No se pudo iniciar HoleStats. Comprueba el almacenamiento del navegador.'})

