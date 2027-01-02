const assert=require('node:assert/strict')
const {shapePiano,gainOf}=require('./expression.cjs')
const catalog=require('./take_catalog.cjs'),levels=require('./phrase-levels.json')
const {Midi}=require('@tonejs/midi')
const {chromium}=require('playwright-core')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
for(let v=2;v<=127;v++)assert(gainOf(v)>gainOf(v-1)&&gainOf(v)<1.35)
for(const [song,chart] of Object.entries(catalog)){
 const ns=chart.notes.map(n=>({...n}))
 assert(levels[song]?.length,'no energy guide '+song)
 const sequence=()=>ns.map(n=>[n.t,n.e,n.m,n.h,n.touch,n.bar])
 const source=sequence()
 shapePiano(ns,song)
 assert.deepEqual(sequence(),source,song)
 assert(ns.every(n=>Number.isInteger(n.vel)&&n.vel>=1&&n.vel<=127),song)
 const once=ns.map(n=>n.vel)
 shapePiano(ns,song)
 assert.deepEqual(ns.map(n=>n.vel),once,'stacked gain '+song)
 if(song==='departures')assert.deepEqual(once,chart.notes.map(n=>n.vel))
 const shifted=chart.notes.map(n=>({...n,m:n.m+3}))
 shapePiano(shifted,song)
 assert.deepEqual(shifted.map(n=>n.vel),once,'transposition affects dynamics '+song)
}
const fixture=[48,55,60,64,67].map((m,i)=>({t:0,e:1,bar:1,m,vel:75,h:+(i>=2)}))
shapePiano(fixture,'lesson')
assert(fixture[4].vel>fixture[2].vel&&fixture[0].vel>fixture[1].vel)
console.log('Dynamics OK',Object.keys(catalog).length,'charts',Object.keys(levels).length,'recording contours, 127 levels')
async function live(){
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage()
  p.setDefaultTimeout(10000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  for(const id of ['departures','kiroro-mirai-he','blue-hour','yuna-truth','moonlight','first']){
   await p.goto(site+'?song='+id)
   await p.waitForFunction(()=>window.__fretDynamics?.().length>0)
   const read=()=>p.evaluate(()=>window.__fretDynamics())
   const rows=await read()
   assert(rows.every(r=>r[4]>0&&r[4]<=127&&r[5]))
   if(id==='departures')assert(rows.every(r=>r[3]===r[4]))
   else assert(rows.some(r=>r[3]!==r[4]),id)
   const values=()=>read().then(a=>a.map(r=>r[4]))
   const ref=rows.map(r=>r[4])
   await p.click('#cKey')
   assert.deepEqual(await values(),ref,'C mode '+id)
   await p.click('#homeKey')
   assert.deepEqual(await values(),ref,'return '+id)
   // The staff no longer prints dynamics symbols or hairpins; playback shaping stays.
   assert.equal(await p.locator('.dynMark, .hairpin').count(),0,'staff stays free of printed dynamics '+id)
   console.log(id,rows.length,'notes',Math.min(...ref),Math.max(...ref),'C/return OK')
  }
  const midi=new Midi(),track=midi.addTrack(),v=[33,75,92,106,124]
  v.forEach((vel,i)=>track.addNote({midi:64,time:i*.5,duration:.3,velocity:vel/127}))
  await p.setInputFiles('#file',{name:'velocities.mid',mimeType:'audio/midi',buffer:Buffer.from(midi.toArray())})
  await p.waitForFunction(()=>window.__fretDynamics().length===5)
  const mid=await p.evaluate(()=>window.__fretDynamics().map(n=>n[4]))
  assert.deepEqual(mid,v)
  assert.deepEqual(errors,[])
  console.log('MIDI import retained',mid.join(','))
 }finally{await b.close()}
}
if(!process.argv.includes('--static'))live().catch(e=>{console.error(e);process.exitCode=1})
