// Check what reaches the practice page's audio output. No alternate bundle,
// gain normalization, microphone, hardware MIDI, or system loopback is used.
// node expressionhear.cjs [--clips]  (optional local A/B files for listening)
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright-core')
const {Midi}=require('@tonejs/midi')
const site='http://127.0.0.1:48631/'
const folder=process.argv.includes('--clips')?fs.mkdtempSync(path.join(__dirname,'.local-work','piano-listen-')):null

// Parallel tap at the final analyser, after all the voices have been summed.
// Keep both channels and the audio clock. A time slider or a list of velocities
// alone can't tell us whether the listener received silence or clipping.
function monitor(){
 const connect=AnalyserNode.prototype.connect
 AnalyserNode.prototype.connect=function(target,...args){
  const ctx=this.context
  if(target===ctx.destination){
   const code=`class Output extends AudioWorkletProcessor {
    process([input]){
     // Chrome can supply no channels during a rest. Keep that quantum.
     this.port.postMessage({frame:currentFrame,input:input.length?input:[new Float32Array(128)]})
     return true
    }
   }
   registerProcessor('output',Output)`
   const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
   window.tapReady=ctx.audioWorklet.addModule(url).then(()=>{
    URL.revokeObjectURL(url)
    const tap=new AudioWorkletNode(ctx,'output',{numberOfOutputs:0})
    tap.port.onmessage=({data})=>window.capture?.blocks.push(data)
    connect.call(this,tap)
   })
   window.sampleHz=ctx.sampleRate
  }
  return connect.call(this,target,...args)
 }
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(at,offset=0,...rest){
  window.capture?.starts.push({at,offset,pro:!!this.buffer?._pro,
   rate:this.playbackRate.value,lo:this.loopStart,hi:this.loopEnd})
  return start.call(this,at,offset,...rest)
 }
}

function readOutput(){
 const {blocks,starts}=window.capture
 window.capture=null
 const origin=blocks[0].frame
 const size=blocks.reduce((s,b)=>s+b.input[0].length,0)
 const pcm=new Float32Array(size*2)
 let i=0,drift=0,anomalies=0
 for(const {frame,input} of blocks){
  // As in verify.py, retain every block in arrival order. Chrome sometimes
  // repeats a timestamp for one quantum, then catches up immediately.
  drift=frame-origin-i/2
  if(drift&&(Math.abs(drift)>128||++anomalies>3))throw Error('Audio clock drift: '+drift)
  const [left,right=left]=input
  for(let j=0;j<left.length;j++){pcm[i++]=left[j];pcm[i++]=right[j]}
 }
 const bytes=new Uint8Array(pcm.buffer)
 let data=''
 for(let k=0;k<bytes.length;k+=8192)data+=String.fromCharCode(...bytes.subarray(k,k+8192))
 if(drift)throw Error('Unrecovered audio clock drift: '+drift)
 return {data:btoa(data),origin,starts,hz:window.sampleHz,anomalies}
}
function stats(pcm){
 let sum=0,peak=0,delta=0
 for(let i=0;i<pcm.length;i++){
  const x=pcm[i]
  sum+=x*x
  peak=Math.max(peak,Math.abs(x))
  if(i>=2)delta+=(x-pcm[i-2])**2
 }
 // Relative first-difference energy is a brightness proxy for the SAME key.
 return {peak,rms:Math.sqrt(sum/pcm.length),brightness:Math.sqrt(delta/sum)}
}
const db=x=>(20*Math.log10(x)).toFixed(2)
async function play(page,at,seconds,label){
 await page.locator('#seek').evaluate((el,t)=>{
  el.value=t;el.dispatchEvent(new Event('input'))
  window.capture={blocks:[],starts:[]}
 },at)
 await page.click('#play')
 await page.waitForFunction(t=>+document.querySelector('#seek').value>=t,at+seconds)
 const state=await page.evaluate(()=>window.__fretClassical())
 await page.click('#play')
 await page.evaluate(()=>window.tapReady)
 await page.waitForFunction(()=>window.capture.blocks.length>0)
 const {data,origin,hz,starts,anomalies}=await page.evaluate(readOutput)
 if(anomalies)console.log(label,'recovered timestamp deviations:',anomalies)
 const bytes=Buffer.from(data,'base64')
 const pcm=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
 const {peak,rms}=stats(pcm)
 assert(pcm.length>=(seconds-.15)*hz*2,label+' short playback')
 assert(peak>.0005&&peak<1&&rms>0,label+' silent/clipped peak '+peak)
 console.log(label,starts.length+' voices','peak',db(peak),'RMS',db(rms),'dBFS')
 function attack(i){
  const first=Math.round(starts[i].at*hz)-origin
  const end=first+Math.round(hz*.16)
  assert(first>=0&&end*2<=pcm.length,label+' incomplete attack '+i)
  return stats(pcm.subarray(first*2,end*2))
 }
 return {starts,state,hz,bytes,attack}
}

function savePair(label,a,b){
 if(!folder)return
 assert.equal(a.hz,b.hz)
 const silence=Buffer.alloc(Math.round(.6*a.hz)*8)
 require('node:child_process').execFileSync('ffmpeg',['-v','error','-n','-f','f32le',
  '-ar',String(a.hz),'-ac','2','-i','-','-c:a','pcm_s16le',path.join(folder,label+'.wav')],
  {input:Buffer.concat([a.bytes,silence,b.bytes]),windowsHide:true})
}

// Use equal pitch and duration, no overlap, actual MIDI input and play/seek
// controls. A gain-only implementation must fail the brightness comparison.
async function ladder(page,pro){
 const name=pro?'Salamander':'SONiVOX'
 const midi=new Midi(),track=midi.addTrack()
 const velocities=[30,54,75,96,124]
 velocities.forEach((v,i)=>track.addNote({midi:64,time:i*.9,duration:.4,velocity:v/127}))
 track.addNote({midi:64,time:4.5,duration:2,velocity:68/127})
 await page.setInputFiles('#file',{name:'touch.mid',mimeType:'audio/midi',buffer:Buffer.from(midi.toArray())})
 await page.waitForFunction(()=>window.__fretDynamics().length===6)
 const group=await play(page,0,4.86,name+' E4')
 assert.equal(group.starts.length,6)
 assert(group.starts.every(n=>n.pro===pro&&n.offset===0),name+' wrong bank or attack')
 const levels=velocities.map((_,i)=>group.attack(i))
 console.log(name,'E4 RMS dBFS',levels.map(m=>db(m.rms)).join(' / '),
  'brightness',levels.map(m=>m.brightness.toFixed(4)).join(' / '))
 assert(levels.every((m,i)=>!i||m.rms>levels[i-1].rms),name+' flat/reversed velocities')
 assert(levels.at(-1).brightness>levels[0].brightness*1.01,name+' tone unchanged')
 const resume=await play(page,5.3,.42,name+' resume')
 assert.equal(resume.starts.length,1)
 const [n]=resume.starts
 assert.equal(n.pro,pro)
 const expected=pro ? .8*n.rate : n.lo+(.8*n.rate-n.lo)%(n.hi-n.lo)
 assert(Math.abs(n.offset-expected)<.0001,
  name+' repeated hammer on resume '+JSON.stringify(n))
 const change=resume.attack(0).rms/group.attack(5).rms
 assert(change>0&&change<1,name+' silent or loud resume')
 console.log(name,'resume offset',n.offset.toFixed(5),'s, RMS vs attack',db(change),'dB')
 savePair(name+'-E4',group,resume)
}

async function passage(page,id,at,seconds,label,expected,speed=1){
 await page.locator('#speed').evaluate((el,s)=>{
  el.value=s
  for(const type of ['input','change'])el.dispatchEvent(new Event(type))
 },speed)
 await page.selectOption('#mix',{index:0})
 const ref=await play(page,at,seconds,label+' recording')
 assert(ref.state.original&&ref.state.source.endsWith('/'+id+'/performance.m4a'))
 assert.equal(ref.starts.length,0,'synthesis in recording')
 await page.selectOption('#mix',{index:1})
 const score=await play(page,at,seconds,label+' score')
 assert(!score.state.original&&score.starts.length&&score.starts.every(n=>n.pro),'wrong piano')
 // Expect the exact attack pattern relative to the first fresh note. On
 // seeking, a held note may legitimately start once with a nonzero offset.
 const fresh=score.starts.filter(n=>!n.offset)
 assert(fresh.length,label+' no new attacks')
 const first=fresh[0].at
 for(const [delta,count] of expected){
  const actual=fresh.filter(n=>Math.abs((n.at-first)*speed-delta)<.003).length
  assert.equal(actual,count,label+' attacks at +'+delta)
 }
 savePair(label,ref,score)
}

async function main(){
 const b=await chromium.launch({channel:'chrome'})
 try{
  const page=await b.newPage({viewport:{width:1440,height:960}})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(monitor)
  async function open(id){
   await page.goto(site+'?song='+id)
   await page.waitForFunction(()=>window.__fretClassical?.()?.notes>0)
   // Attach before measuring. Chrome can change the output device clock
   // while installing the worklet. Do not warm the piano sample decoder.
   await page.selectOption('#mix',{index:0})
   await page.click('#play')
   await page.evaluate(()=>window.tapReady)
   await page.waitForFunction(()=>window.__fretClassical().t>.35)
   await page.click('#play')
  }
  await open('departures')
  await passage(page,'departures',52.35,2.95,'Departures-15',[[0,5],[1.27,1],[1.393,0],[1.663,3]])
  if(folder){
   await passage(page,'departures',5.65,3.6,'Departures-01',[[0,4],[.843,4],[1.663,4]])
   await passage(page,'departures',195.04,3.1,'Departures-57',[[0,7],[.848,6],[1.656,6]])
   await passage(page,'departures',246.72,4.3,'Departures-73',[[0,1],[.254,2],[1.991,1]])
   await passage(page,'departures',52.35,2.95,'Departures-15-slow',[[0,5],[1.393,0],[1.663,3]],.65)
   for(const [id,at,label,count] of [
    ['yukinohana',258.55,'Yukinohana-75',5],
    ['huohua',302.78,'Huohua-156',3],
    ['kiroro-mirai-he',122.87,'Kiroro-39',3]
   ]){
    await open(id)
    await passage(page,id,at,3,label,[[0,count]])
   }
  }
  await open('blue-hour')
  await passage(page,'blue-hour',9.77,2.45,'Blue-Hour-03',[[0,3],[.578,3],[1.181,1]])
  await ladder(page,true)
  await page.route('**/piano-pro-bank.json',r=>r.fulfill({status:404,body:''}))
  await open('departures')
  await ladder(page,false)
  assert.deepEqual(errors,[])
  if(folder)console.log('A/B WAV:',folder)
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
