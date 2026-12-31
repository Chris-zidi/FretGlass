const fs=require('fs')
require('./bank.cjs')
require('esbuild').buildSync({stdin:{contents:'const performanceTakes='+JSON.stringify(require('./take_catalog.cjs'))+';const midSample=new Uint8Array(['+fs.readFileSync('Hands.mid').join(',')+']);const sample=new Uint8Array(['+fs.readFileSync('Evening.gp').join(',')+']);\n'+['main.js','motion.js','geometry.js','hands.js','bends.js','fretting.js','fretboard.js','solo.js','motifs.js','study.js','tone.js','sampler.js','clock.js','midiout.js','show.js','harmony.js','pedal.js','piano.js','tonality.js','course.js','band.js','strings.js','hotel.js','forest.js','classical.js','takes.js','luft.js','luft_views.js','learn.js','score.js'].map(n=>fs.readFileSync(n,'utf8')).join('\n'),resolveDir:process.cwd()},loader:{".glb":"binary"},bundle:true,minify:true,outfile:'player.js'})
const {Midi}=require('@tonejs/midi'),m=new Midi()
let right=m.addTrack(),left=m.addTrack()
right.name='Right';left.name='Left'
;[[48,64,67,72],[45,60,64,69],[41,57,60,65],[43,59,62,67]].forEach(([bass,a,b,c],i)=>{
left.addNote({midi:bass,time:i*2,duration:2})
;[a,b,c,b].forEach((midi,j)=>right.addNote({midi,time:i*2+j*.5,duration:.5}))
right.addNote({midi:b,time:i*2,duration:.45})
})
fs.writeFileSync('Hands.mid',m.toArray())



// Separate local audio from the portable build.
fs.copyFileSync('player.js','player.portable.js')
if(fs.existsSync('.local-work/small.wav')&&!fs.existsSync('.local-work/piano-c.mp3')){
 const result=require('node:child_process').spawnSync('ffmpeg',['-v','error','-n','-i','.local-work/small.wav','-af','rubberband=pitch=1.1224620483:transients=crisp:pitchq=quality','-b:a','160k','.local-work/piano-c.mp3'],{windowsHide:true})
 if(result.status!==0)console.warn('C recording unavailable. Using score audio.',result.stderr?.toString())
}
if(fs.existsSync('.local-work/piano.mp3')){
 const audio=fs.readFileSync('.local-work/piano.mp3').toString('base64')
 const extra=fs.existsSync('.local-work/piano-c.mp3')?'window.localPianoC="data:audio/mpeg;base64,'+fs.readFileSync('.local-work/piano-c.mp3').toString('base64')+'";':''
 fs.writeFileSync('player.js',extra+'window.localPiano="data:audio/mpeg;base64,'+audio+'";'+fs.readFileSync('player.portable.js','utf8'))
}
// Compatibility with the original local server which only allows player.js.
// Local media must never be written to player.portable.js.
if(fs.existsSync('.local-work/lilac/analysis.json')){
 const files={}
 for(const f of ['analysis.json','Piano.mid','mix.mp3','piano.mp3','other.mp3','guitar.mp3']){
  const mime=f.endsWith('json')?'application/json':f.endsWith('mid')?'audio/midi':'audio/mpeg'
  files[f]='data:'+mime+';base64,'+fs.readFileSync('.local-work/lilac/'+f).toString('base64')
 }
 fs.writeFileSync('player.js','window.bandFiles='+JSON.stringify(files)+';'+fs.readFileSync('player.js','utf8'))
}
// Legacy running servers load this ignored local bundle. New servers stream files on demand.
const localHands={}
// First Love stems stay on disk only (served on demand) so the legacy bundle does not grow by ~190 MB.
for(const song of ['small','lilac'])for(const hand of ['left','right','low','high'])for(const key of ['','-c','-clean','-clean-c']){
 const id=song+'/'+hand+key,path='.local-work/hands/'+id+'.mp3'
 if(fs.existsSync(path))localHands[id]='data:audio/mpeg;base64,'+fs.readFileSync(path).toString('base64')
}
const handAudio='window.localHands='+JSON.stringify(localHands)+';'
fs.writeFileSync('player.web.tmp',handAudio+fs.readFileSync('player.portable.js','utf8'))
fs.renameSync('player.web.tmp','player.web.js')
fs.appendFileSync('player.js','\n'+handAudio)
