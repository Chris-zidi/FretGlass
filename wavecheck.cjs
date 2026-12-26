const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict')
// Check the actual player served by FretGlass, without injecting a patched bundle.
const rows=require('./lead.json').rows
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:950}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto('http://127.0.0.1:48631/')
  await p.click('#red')
  await p.selectOption('#mix',{index:1})
  await p.waitForSelector('#neck circle[data-fret]')
  await p.evaluate(async rows=>{
   const context=new AudioContext()
   await context.suspend()
   const code="class Tap extends AudioWorkletProcessor{process(inputs){const a=inputs[0]?.[0];this.port.postMessage([currentFrame,...(a||new Float32Array(128))]);return true}}registerProcessor('tap',Tap)"
   const blob=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
   await context.audioWorklet.addModule(blob)
   URL.revokeObjectURL(blob)
   const tap=new AudioWorkletNode(context,'tap')
   const checks=[],audioSamples=[],starts=[],pitches=[]
   tap.port.onmessage=e=>audioSamples.push(e.data)
   tap.connect(context.destination)
   const connect=AnalyserNode.prototype.connect
   AnalyserNode.prototype.connect=function(dest,...rest){
    if(dest===context.destination)connect.call(this,tap)
    return connect.call(this,dest,...rest)
   }
   const start=OscillatorNode.prototype.start
   OscillatorNode.prototype.start=function(at){
    starts.push(at)
    pitches.push(69+12*Math.log2(this.frequency.value/440))
    return start.call(this,at)
   }
   window.AudioContext=function(){return context}
   const neck=document.querySelector('#neck'),seek=document.querySelector('#seek')
   const onset=document.querySelector('#onset')
   const rowByTime=new Map(rows.map((n,i)=>[n.t,i]))
   const offset=+seek.value
   // Sample the visible SVG after the application's own animation callback.
   function inspect(){
    if(+seek.value>=+seek.max){window.finished=true;return}
    requestAnimationFrame(inspect)
    if(!starts.length)return
    const i=rowByTime.get(parseFloat(onset.textContent)),n=rows[i]
    const lights=neck.querySelectorAll('circle[data-fret]')
    const dot=lights[0],f=Number(dot?.dataset.fret)
    const tags=Array.from(neck.querySelectorAll('svg > circle[cx="17"]'))
    const s=tags.findIndex(tag=>tag.style.display!=='none')+1
    const sec=+neck.dataset.time
    const pos=dot?.parentNode.transform.baseVal.getItem(0).matrix
    const dy=tags[1].cy.baseVal.value-tags[0].cy.baseVal.value
    // Evaluate the score independently of the renderer, including rests.
    function value(curve){
     if(!curve)return 0
     const u=(sec-n.t)/(n.e-n.t)
     const i=curve.findIndex(([v])=>v>u)
     if(i<=0)return curve[i===0?0:curve.length-1][1]
     const [a,b]=curve[i-1],[c,d]=curve[i]
     return b+(d-b)*(u-a)/(c-a)
    }
    const labels=Array.from(neck.querySelectorAll('svg > text'))
    const dx=labels[1].x.baseVal[0].value-labels[0].x.baseVal[0].value
    const exact=n.f+value(n.slide)
    const expectedX=labels[0].x.baseVal[0].value+(exact-Number(labels[0].textContent))*dx
    const shift=Math.min(.77,Math.max(-.35,value(n.bend)*.27))*dy*(n.s<=3?1:-1)
    const valid=sec>=n.e?lights.length===0&&s===0:sec>=n.t&&lights.length===1&&Math.round(exact)===f&&n.s===s&&+dot.dataset.string===s
      &&dot.getBoundingClientRect().width>0&&Math.abs(pos.e-expectedX)<.1
      &&Math.abs(pos.f-tags[s-1].cy.baseVal.value-shift)<.1
    const stamp=context.getOutputTimestamp()
    const clock=stamp.performanceTime?stamp.contextTime+(performance.now()-stamp.performanceTime)/1000:context.currentTime-context.outputLatency
    checks.push([sec,i,f,s,valid?0:1,onset.textContent,context.sampleRate,starts[0],offset,clock])
   }
   window.capture={checks,audioSamples,starts,pitches}
   requestAnimationFrame(inspect)
  },rows)
  await p.click('#play')
  await p.waitForFunction(()=>window.finished,null,{timeout:40000})
  assert.deepEqual(errors,[])
  const info=await p.evaluate(()=>window.capture)
  fs.mkdirSync('.local-work',{recursive:true})
  fs.writeFileSync('.local-work/test.json',JSON.stringify(info))
  console.log('DOM frames',info.checks.length,'audio blocks',info.audioSamples.length,'score attacks',info.starts.length)
  assert.equal(info.starts.length,rows.length)
  const tuning=[0,64,59,55,50,45,40]
  rows.forEach(({s,f,harmonic=0},i)=>assert.ok(Math.abs(info.pitches[i]-tuning[s]-f-harmonic)<.001,'Oscillator base pitch differs from fret at '+(i+1)))
  assert.ok(info.audioSamples.length)
  assert.equal(new Set(info.checks.map(a=>a[1])).size,rows.length,'Missing displayed notes')
  const mismatches=info.checks.filter(a=>a[4])
  assert.equal(mismatches.length,0,'Wrong string or fret '+JSON.stringify(mismatches.slice(0,3)))
 }finally{await browser.close()}
})()
