const {chromium}=require('playwright-core')
;(async()=>{const b=await chromium.launch({channel:'chrome'})
try{const p=await b.newPage()
await p.addInitScript(()=>{
window.peaks=[]
const connect=AudioNode.prototype.connect
AudioNode.prototype.connect=function(dest,...args){
 if(dest instanceof AudioDestinationNode&&!this.context.scope){
 let a=this.context.createAnalyser();this.context.scope=a
 const data=new Float32Array(2048)
 setInterval(()=>{a.getFloatTimeDomainData(data);window.peaks.push(Math.max(...data))},25)
 }
 if(dest instanceof AudioDestinationNode)connect.call(this,this.context.scope)
 return connect.call(this,dest,...args)
}
})
await p.goto('http://127.0.0.1:48631/')
await p.reload()
await p.reload()
await p.click('#play');await p.waitForTimeout(1250)
console.log(await p.evaluate(()=>[Math.max(...peaks),document.querySelector('#level').value,document.querySelector('#mix').value]),await p.innerText('#time'))
if(!(await p.evaluate(()=>Math.max(...peaks)>.001)))throw Error('silent')
await p.evaluate(()=>{let e=document.querySelector('#seek');e.value=56.23;e.dispatchEvent(new Event('input'))})
const result=await p.evaluate(async()=>{
 const rects=new Set(),theory=new Set()
 for(let i=0;i<60;i++){
  await new Promise(requestAnimationFrame)
  rects.add(['#paper','#stage','nav','#bars','#barTheory','#seek'].map(s=>JSON.stringify(document.querySelector(s).getBoundingClientRect())).join())
  theory.add(document.querySelector('#barTheory').textContent)
 }
 return [rects.size,...theory]
})
console.log(result)
if(result.length!==2||result[0]!==1)throw Error('unstable')
await p.screenshot({path:'.local-work/relax.png'})
await p.click('#play')
await p.click('#bars .now')
await p.selectOption('#mix',{index:1})
await p.evaluate(()=>peaks.length=0)
await p.click('#play');await p.waitForTimeout(750)
console.log('synth',await p.evaluate(()=>Math.max(...peaks)))
if(!(await p.evaluate(()=>Math.max(...peaks)>.001)))throw Error('silent synth')
}finally{await b.close()}})()
