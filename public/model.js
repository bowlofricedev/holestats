export const sum=a=>a.reduce((x,y)=>x+y,0)
export const mean=a=>sum(a)/a.length
export const id=()=>crypto.randomUUID()
export const base=()=>({version:1,theme:'auto',courses:[{id:'arc',name:'Arcosur',par:Array(9).fill(3),tees:['Amarillas','Negras'],meters:{}}],rounds:[]})
export function sample(){
 return ['Amarillas','Negras'].flatMap((tee,k)=>[73,70,75,72,68,71,69,72,67,68].map((total,i)=>{
 let scores=Array(18).fill(3)
 for(let j=0;j<total-53+k*2;j++)scores[[1,8,2,6,0,4,5,7,10,16,14,9,13,12,17,11,1,6,8,16,0,2,10,9,7,4][(j+i*3)%26]]++
 scores[3]=2
 return {id:tee+i,course:'arc',tee,scores,date:'',label:'Ejemplo '+(i+1)}
 }))
}
const validInt=(n,max)=>Number.isInteger(n)&&n>0&&n<=max
const str=s=>typeof s==='string'&&s.trim().length>0&&s.length<=100
export function validate(data){
 const fail=()=>{throw Error('Datos incompatibles. Revisa los campos y las tarjetas.')}
 if(data.version!==1||!['auto','light','dark'].includes(data.theme)||!Array.isArray(data.courses)||!Array.isArray(data.rounds)||!data.courses.length)fail()
 let ids=new Set()
 for(const x of [...data.courses,...data.rounds]){
 if(!/^[a-zA-Z0-9-]+$/.test(x.id)||!str(x.id)||ids.has(x.id))fail()
 ids.add(x.id)
 }
 for(const c of data.courses){
 if(!str(c.name)||!Array.isArray(c.par)||![9,18].includes(c.par.length)||!c.par.every(x=>validInt(x,9))||!Array.isArray(c.tees)||!c.tees.length||!c.tees.every(str)||new Set(c.tees).size!==c.tees.length||!c.meters||typeof c.meters!=='object')fail()
 for(const a of Object.values(c.meters))if(!Array.isArray(a)||a.length!==c.par.length||!a.every(x=>x===null||validInt(x,2000)))fail()
 }
 for(const r of data.rounds){
 const c=data.courses.find(x=>x.id===r.course)
 if(!c||!c.tees.includes(r.tee)||!Array.isArray(r.scores)||![9,18].includes(r.scores.length)||!r.scores.every(x=>validInt(x,99))||typeof r.date!=='string'||(r.date&&(!/^\d{4}-\d\d-\d\d$/.test(r.date)||isNaN(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date))||(!r.date&&!str(r.label)))fail()
 }
 return data
}
export async function readExcel(file,course){
 const book=new ExcelJS.Workbook()
 await book.xlsx.load(await file.arrayBuffer())
 const result=[]
 for(const sheet of book.worksheets){
 const tee=sheet.name==='Arcosur Amarillo'?'Amarillas':sheet.name==='Arcosur Negro'?'Negras':null
 if(!tee)continue
 if(!course||course.par.length!==9||course.par.some(n=>n!==3)||!course.tees.includes(tee))throw Error('Falta la configuración original de Arcosur.')
 let cards=[]
 for(let col=3;col<=sheet.columnCount;col+=2){
 const header=sheet.getRow(1)
 if(!header.getCell(col).value)break
 const key='R'+((col-1)/2)
 if(header.getCell(col).value!==key+'.1'||header.getCell(col+1).value!==key+'.2')throw Error('Cabeceras incorrectas en '+sheet.name)
 const scores=[]
 for(let j=0;j<2;j++)for(let i=1;i<=9;i++){
 const row=sheet.getRow(i+1),n=row.getCell(col+j).value
 if(row.getCell(1).value!==i||row.getCell(2).value!==3||!validInt(n,99))throw Error(sheet.name+' · '+key+' · Revisa el hoyo '+i)
 scores.push(n)
 }
 cards.push({id:id(),course:'arc',tee,scores,date:'',label:key})
 }
 result.push(...cards.reverse())
 }
 if(!result.length)throw Error('No se encontraron las hojas de Arcosur con columnas R1.1 y R1.2.')
 return result
}
export const ordered=rs=>[...rs].sort((a,b)=>a.date.localeCompare(b.date))
export function stats(c,rs){
 const totals=rs.map(r=>sum(r.scores)),avg=mean(totals)
 const holes=c.par.map((par,i)=>{
 let shots=rs.flatMap(r=>r.scores.filter((_,j)=>j%c.par.length===i))
 return {i,par,shots,avg:mean(shots),over:mean(shots)-par}
 }).filter(h=>h.shots.length)
 const ranked=[...holes].sort((a,b)=>b.over-a.over)
 return {totals,avg,holes,ranked,sd:Math.sqrt(mean(totals.map(n=>(n-avg)**2)))}
}
export function distribution(holes){
 let counts=[0,0,0,0]
 for(let h of holes)for(let s of h.shots)counts[Math.max(0,Math.min(3,s-h.par+1))]++
 return counts
}
