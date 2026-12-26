const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const {Midi}=require('@tonejs/midi')
// Only pair the unedited transcription with the BTC file from its own job.
function withHarmony(source){
 const dir=path.dirname(source),chart=path.join(dir,'.local-work','btc.json')
 if(path.basename(source)!=='Practice.mid'||!fs.existsSync(chart)||!fs.existsSync(path.join(dir,'.local-work','bp.json')))return source
 const raw=fs.readFileSync(source),labels=fs.readFileSync(chart)
 const midi=new Midi(raw)
 if(midi.tracks.length!==1||midi.tracks[0].instrument.family!=='guitar')return source
 const key=createHash('sha256').update('board-v1').update(raw).update(labels).digest('hex').slice(0,16)
 const folder=path.join(__dirname,'.local-work','boards',key)
 const out=path.join(folder,'Guitar.mid')
 const changes=[]
 for(const [at,until,symbol] of JSON.parse(labels)){
  if(!Number.isFinite(at)||at<0||until<=at||at>=midi.duration||typeof symbol!=='string')continue
  if(!/^(?:N|[A-G][b#]?(?::[A-Za-z0-9+#()/-]+)?)$/.test(symbol))continue
  const ticks=midi.header.secondsToTicks(at)
  if(changes.at(-1)?.ticks===ticks)changes.pop()
  const text='FG-BTC '+symbol
  if(changes.at(-1)?.text!==text)changes.push({type:'marker',ticks,text})
 }
 if(!changes.length)return source
 midi.header.meta.push(...changes)
 const output=Buffer.from(midi.toArray())
 // Round trip all note events before offering the derived score.
 const decoded=new Midi(output),events=m=>m.tracks.flatMap(t=>t.notes.map(n=>[n.ticks,n.durationTicks,n.midi]))
 require('node:assert/strict').deepEqual(events(decoded),events(midi))
 if(decoded.header.meta.filter(m=>m.text.startsWith('FG-BTC ')).length!==changes.length)throw Error('Chord markers missing')
 fs.mkdirSync(folder,{recursive:true})
 if(!fs.existsSync(out))fs.writeFileSync(out,output,{flag:'wx'})
 if(!fs.readFileSync(out).equals(output))throw Error('Derived MIDI has changed. Preserve edits before regenerating.')
 console.log('BTC markers:',changes.length,'· notes:',events(midi).length,'·',out)
 return out
}
module.exports=withHarmony
