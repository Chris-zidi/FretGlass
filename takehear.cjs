// Local only. Tap the Web Audio output for listening on both Satie editions.
const {chromium}=require('playwright-core')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const takes=require('./take_catalog.cjs')
const ledger=require('./recipes/satie-hands.json')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
 const folder=__dirname+'/.local-work/satie/monitor'
 fs.mkdirSync(folder,{recursive:true})
 const p=await b.newPage({viewport:{width:1400,height:910}})
 p.setDefaultTimeout(9000)
 await p.addInitScript(()=>{
  const attach=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(target,...args){
   if(this instanceof AnalyserNode&&target===this.context.destination){
    window.recSink=this.context.createMediaStreamDestination()
    attach.call(this,recSink)
   }
   return attach.call(this,target,...args)
  }
 })
 for(const id of ['satie','satie-clear']){
  await p.goto('http://127.0.0.1:48631/?song='+id)
  await p.waitForSelector('#classicalTools')
  const note=takes[id]
  const hands=await p.evaluate(({ledger,note})=>{
   const bad=[],changed=[]
   for (const {bar,beat,midi,hand} of ledger){
    const t=note.bars[bar-1].pulse[2*beat]
    const seek=document.querySelector('#seek')
    seek.value=t+.006
    seek.dispatchEvent(new Event('input'))
    const hits=window.__fretClassical().hits
    for(const m of midi){
     const expected=note.notes.find(n=>n.m===m&&n.t===t)
     const found=hits.find(h=>h[0]===m&&h[1]===hand)
     if(!found)bad.push([bar,beat,m,hand])
     else if(found[2]!==expected.suggested)changed.push([bar,beat,m,expected.suggested,found[2]])
    }
   }
   return {bad,changed}
  },{note,ledger})
  console.log(id,'hand/finger',JSON.stringify(hands))
  assert.equal(hands.bad.length,0)
  assert.equal(hands.changed.length,0)
  const samples=id==='satie'?[[68,1,'both',.5]]:[[24,1,'0',.65],[24,1,'1',.65],[34,1,'both',.5],[63,1,'0',1],[64,1,'0',.5],[77,0,'both',1]]
  for(const [bar,beat,hand,speed] of samples){
   await p.click('#listenHands [data-hand="'+hand+'"]')
   const t=note.bars[bar-1].pulse[2*beat]
   await p.evaluate(([t,speed])=>{
    const slider=document.querySelector('#speed')
    slider.value=speed
    for(const type of ['input','change'])slider.dispatchEvent(new Event(type))
    const seek=document.querySelector('#seek')
    seek.value=t-.72;seek.dispatchEvent(new Event('input'))
   },[t,speed])
   await p.click('#play')
   await p.waitForFunction(()=>!!window.recSink&&window.__fretClassical().playing)
   await p.evaluate(()=>{
    window.chunks=[]
    window.recorder=new MediaRecorder(recSink.stream)
    recorder.ondataavailable=e=>chunks.push(e.data)
    recorder.start()
   })
   await p.waitForFunction(t=>window.__fretClassical().t>t+.85,t)
   const recording=await p.evaluate(async()=>{
    const stopped=new Promise(r=>recorder.onstop=r)
    recorder.stop();await stopped
    const blob=new Blob(chunks)
    const url=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob)})
    return {url,src:window.__fretClassical().source,rate:window.__fretAudio().rate}
   })
   await p.click('#play')
   console.log(id,bar,hand,recording.rate,recording.src.split('.local-work/').at(-1))
   assert.equal(recording.rate,speed)
   const clip=Buffer.from(recording.url.split(',')[1],'base64')
   const path=folder+'/heard-'+bar+'-'+hand+'.webm'
   fs.writeFileSync(path,clip)
   const pcm=require('node:child_process').execFileSync('ffmpeg',['-v','error','-i',path,'-ar','16000','-ac','1','-f','s16le','-'])
   assert(pcm.length>32000&&new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2).some(v=>Math.abs(v)>32),'silent or short '+path)
   const stem=hand==='0'?'left':hand==='1'?'right':null
   if(stem)assert(recording.src.includes('/hands/'+id+'/'+stem))
   else assert(recording.src.endsWith('/'+id+'/'+(note.take.original||'piano.mp3')))
  }
 }
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
