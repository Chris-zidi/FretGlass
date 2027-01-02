// Independent expectations. Never derive the expected hands from the layout being tested.
const assert=require('node:assert/strict')
const {arrange}=require('./piano_layout.cjs')
const {audit}=require('./quality.cjs')
const source=require('./takes/blue-hour.json')
const phrase=[
 [9.315,[47],[]],[9.909,[],[59,64,67]],[10.487,[],[59,64,67]],
 [11.09,[45],[]],[38.424,[],[59,64,67]],[39.002,[],[59,64,67]],
 [58.693,[62],[86]]
]
// Seconds, original MIDI candidates, new [left,right], held [left,right] if different.
const reviewed={
 departures:[
  [52.642,[26,38,50,55,57,62],[[38],[50,55,57,62]]],
  [53.912,[55],[[55],[]]],
  [54.035,[38],[[],[]]], // no D2 re-strike between two real attacks
  [54.305,[50,55,57],[[50,55,57],[]]]
 ],
 yukinohana:[
  [258.807,[27,39,63,67,70,75],[[39],[63,67,70,75]]],
  [259.697,[80],[[],[80]],[[39],[80]]] // D#2 stays down
 ],
 'kiroro-mirai-he':[[122.977,[53,56,58,61,65,68,70,73,77],[[],[65,70,73]]]],
 huohua:[[302.917,[40,44,47,52,56,59,64],[[40,44],[64]]]]
}
function verifyReviewed(){
 for(const [id,rows] of Object.entries(reviewed)){
  const raw=require('./takes/'+id+'.json'),before=JSON.stringify(raw)
  const {notes}=arrange(raw)
  assert.equal(JSON.stringify(raw),before,id+' changed source')
  const hands=when=>[0,1].map(h=>notes.filter(n=>n.h===h&&when(n)).map(n=>n.m).sort((a,b)=>a-b))
  for(const [t,candidates,attack,held=attack] of rows){
   const where=id+' @ '+t
   assert.deepEqual(raw.notes.filter(n=>n.t===t).map(n=>n.m),candidates,where+' candidates')
   assert.deepEqual(hands(n=>n.t===t),attack,where+' attacks')
   assert.deepEqual(hands(n=>n.t<=t+.015&&n.touch>t+.015),held,where+' contacts')
  }
 }
 console.log('Reviewed piano OK · 4 songs · 5 edits + 3 adjacent attacks · candidates and contacts')
}
function verify(){
 const saved=JSON.stringify(source),chart=arrange(source)
 for(const [t,l,r] of phrase){
  const keys=h=>chart.notes.filter(n=>n.h===h&&n.t<=t+.01&&n.touch>t+.01).map(n=>n.m)
  assert.deepEqual([keys(0),keys(1)],[l,r],'unexpected held notes at '+t)
 }
 assert.equal(JSON.stringify(source),saved,'overwrote source')
 assert.deepEqual(source.notes.filter(n=>n.t===9.909).map(n=>n.m),[52,55,59,64,67])
 const trial=edit=>arrange({...source,practice:[{t:9.909,left:[],right:[64,67],reason:'test',...edit}]})
 assert.throws(()=>trial({left:[47,52,55,59]}),/Extra practice/)
 assert.throws(()=>trial({right:[63,67]}),/Missing evidence/)
 assert.throws(()=>trial({right:[63,67],proof:[{m:63,at:9,heard:'wrong time'}]}),/Missing evidence/)
 assert.throws(()=>trial({left:[64]}),/Invalid practice/)
 assert.throws(()=>trial({left:[52],right:[55,67],reason:''}),/Invalid practice/)
 assert.throws(()=>trial({t:9.91}),/Missing practice/)
 assert.throws(()=>trial({left:[],right:[]}),/Invalid practice/)
 const drop=trial({t:11.09,left:[],right:[],omit:true})
 assert(!drop.notes.some(n=>n.t===11.09),'omit group still played')
 assert(!audit(drop).some(i=>i.level==='ERROR'),'omit group broke the grid')
 assert.equal(JSON.stringify(source),saved,'omit edited the source')
 const dense=trial({left:[52,55,59,64],right:[67]})
 assert(audit(dense).some(i=>i.at===9.909&&i.code==='octave'))
 assert(audit({...dense,notes:dense.notes.map(n=>n.t===9.909&&n.m===64?{...n,m:62}:n)})
  .some(i=>i.at===9.909&&i.code==='dense'))
 console.log('Blue Hour OK · 7 positions · 6 blocked edits · omit group · 2 dense warnings · source preserved')
 verifyReviewed()
}
module.exports={phrase,reviewed}
if(require.main===module)verify()
