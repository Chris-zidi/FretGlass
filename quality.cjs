// node quality.cjs <take-id> [--live] [--json]
// Read the same derived notes as the player. No recording or browser needed
// unless --live is requested. REVIEW flags practice risks, not wrong notes.
const {spawnSync}=require('node:child_process')
const {groupsOf,pos}=require('./piano_layout.cjs')
const finite=Number.isFinite
const hand=['左手','右手']
const pitch=m=>'C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split(' ')[m%12]+(Math.floor(m/12)-1)
const keys=ns=>ns.map(n=>pitch(n.m)).join('/')
const ordered=xs=>Array.isArray(xs)&&xs.length>0&&xs.every((v,i)=>finite(v)&&(!i||xs[i-1]<v))
const actions={
 grid:'核对小节起点、拍号与格点', chord:'核对和弦名、数量和切换时间',
 tail:'尾格超出音频，检查截断', empty:'回听低音和持续音，区分休止与漏音',
 note:'核对键号、分手、时值和起落点', duplicate:'同键重复，先核对前音松键',
 fingers:'单手超过五键，分给另一手或缩编', span:'单手超出八度，复核分手或滚奏',
 cross:'两手音区交叉，核对分手和松键', jump:'慢放检查移腕时间，试换手或提前松键',
 dense:'单手四键以上，逐一确认新起音和教学必要性', octave:'密集叠八度，核对伴奏叠层，先练外声', live:'检查实际练习页与本地媒体'
}
function audit(chart){
 const {bars,starts,duration,notes,take}=chart
 const issues=[],reference=!take?.layout
 const flag=(level,code,b,at,detail)=>issues.push({
  level,code,bar:b??null,at:finite(at)?at:null,detail,action:actions[code]
 })
 const error=(...args)=>flag('ERROR',...args),review=(...args)=>flag('REVIEW',...args)
 // Keep visible exceptions for reference fingerings. A physically duplicated
 // key, >5 fingers or an invalid timeline is always an error.
 const reach=reference?review:error
 if(!Array.isArray(bars)||!bars.length||!ordered(starts)||starts.length!==bars.length||
    starts[0]<0||!finite(duration)||duration<=starts.at(-1)||!Array.isArray(notes)||!notes.length){
  error('grid',null,null,'缺少有效小节、起点、音符或曲长')
  return issues
 }
 const first=chart.first??1
 for(const [i,b] of bars.entries()){
  const number=i+first,t=starts[i],end=starts[i+1]??duration
  if(b?.bar!==number||b.at!==t||!/^[1-9]\d*\/(1|2|4|8|16|32)$/.test(b.meter)||
     !ordered(b.pulse)||b.pulse[0]!==t)
   error('grid',number,t,'编号、拍号或格点不符')
  else if(b.pulse.at(-1)>=end){
   // Rubato grids may extrapolate beyond a deliberately cropped final bar.
   const report=i===bars.length-1?review:error
   report(i===bars.length-1?'tail':'grid',number,t,'最后格点 '+b.pulse.at(-1)+'s')
  }
  if(!ordered(b?.chordTimes)||b.chordTimes[0]!==t||b.chordTimes.at(-1)>=end||
     !Array.isArray(b.chords)||b.chords.length!==b.chordTimes.length||
     b.chords.some(c=>typeof c!=='string'||!/^[A-G][#b♯♭]?[\w#♭♯()+°øΔ/-]*$/.test(c)))
   error('chord',number,t,'缺失和弦、标签无效或时间越界')
 }
 const valid=[],attacks=new Set()
 for(const n of notes){
  const i=n?.bar-first
  if(!n||!Number.isInteger(i)||i<0||i>=bars.length||![0,1].includes(n.h)||
     !Number.isInteger(n.m)||n.m<21||n.m>108||![n.t,n.e,n.touch,n.beats].every(finite)||
     n.t<starts[i]||n.t>=(starts[i+1]??duration)||n.t>=n.touch||n.touch>n.e||n.e>duration||n.beats<=0){
   error('note',n?.bar,n?.t,'MIDI '+n?.m)
   continue
  }
  valid.push(n)
  attacks.add(n.bar)
 }
 for(const [i,b] of bars.entries())if(!attacks.has(i+first))
  review('empty',i+first,starts[i],'无新起音，和弦 '+(Array.isArray(b?.chords)?b.chords.join('/'):'?'))

 // Half-open finger contact [t, touch). Pedal resonance after release is not
 // a held key. Include earlier sustained keys when testing a new attack.
 const previous=[]
 let held=[]
 for(const group of groupsOf(valid)){
  const {t,bar}=group[0]
  held=held.filter(n=>n.touch>t)
  for(const n of group){
   if(held.some(k=>k.m===n.m))error('duplicate',bar,t,pitch(n.m))
   held.push(n)
  }
  const both=[0,1].map(h=>held.filter(n=>n.h===h).sort((a,b)=>a.m-b.m))
  const left=both[0].at(-1),right=both[1][0]
  if(left&&right&&left.m>right.m)
   reach('cross',bar,t,'左 '+pitch(left.m)+' 高于右 '+pitch(right.m))
  for(const [h,side] of both.entries()){
   if(!side.some(n=>n.t===t))continue
   const span=side.at(-1).m-side[0].m
   if(new Set(side.map(n=>n.m)).size>5)error('fingers',bar,t,hand[h]+' '+keys(side))
   if(span>12)reach('span',bar,t,hand[h]+' '+keys(side)+'，'+span+' 半音')
   if(side.length>=4)review(span===12?'octave':'dense',bar,t,hand[h]+' '+keys(side))
   // Lower bound on lateral travel in white-key widths. Allow each endpoint
   // the planner's freedom to pivot around a single note or narrow chord.
   const lo=pos(side[0].m),hi=pos(side.at(-1).m),x=(lo+hi)/2
   const slack=Math.max(0,1.85-.32*(hi-lo)),prev=previous[h]
   if(prev){
    const dt=t-prev.t,dx=Math.abs(x-prev.x)-slack-prev.slack
    if(dt<.55&&dx>Math.max(2.5,22*dt))
     review('jump',bar,t,hand[h]+' '+prev.keys+' → '+keys(side)+'，'+Math.round(dt*1000)+'ms')
   }
   previous[h]={t,x,slack,keys:keys(side)}
  }
 }
 return issues
}

// The rail script has a fixed shortlist by default. --all includes this take.
// The sound bank regression uses Sweet Memories, not the requested recording.
function checkMedia(id,chart){
 const fs=require('node:fs'),path=require('node:path')
 const base=path.join(__dirname,'.local-work')
 const layout=path.join(base,id,'practice-layout.json')
 const fix='运行 classical_stems.py '+id+' 后再验收'
 if(!fs.existsSync(layout))return '缺少单手练习谱，'+fix
 const disk=JSON.parse(fs.readFileSync(layout,'utf8'))
 const playback=notes=>notes.map(n=>[n.t,n.e,n.touch,n.h,n.m])
 if(JSON.stringify(playback(disk.notes))!==JSON.stringify(playback(chart.notes))||chart.tonic!==disk.tonic)
  return '左右手轨仍用旧分配，'+fix
 for(const side of ['left','right'])for(const variant of ['','-c','-clean','-clean-c']){
  const name=side+variant+'.mp3',file=path.join(base,'hands',id,name)
  if(!fs.existsSync(file)||!fs.statSync(file).size||fs.statSync(file).mtimeMs<fs.statSync(layout).mtimeMs)
   return name+' 缺失或早于分手谱，'+fix
 }
}
function live(id,json){
 const results=[]
 for(const [file,arg] of [['livecheck.cjs',id],['cursorcheck.cjs',id],
     ['chordrailcheck.cjs','--all'],['soundcheck.cjs',null]]){
  const command='node '+file+' '+(arg??'（共享音源，sweet-memories）')
  if(!json)console.log(command)
  const child=spawnSync(process.execPath,[file,...(arg?[arg]:[])],{
   cwd:__dirname,stdio:json?'pipe':'inherit',encoding:'utf8',windowsHide:true
  })
  const result={command,ok:child.status===0}
  if(!result.ok)result.detail=child.error?.message||child.stderr?.trim().slice(-900)||'exit '+child.status
  results.push(result)
 }
 return results
}
function main(args){
 const json=args.includes('--json'),browser=args.includes('--live')
 const [id,...options]=args
 const fail=(message,code)=>{
  if(json)console.log(JSON.stringify({status:'ERROR',message}))
  else console.error('ERROR · '+message)
  return code
 }
 if(!id||id.startsWith('-')||options.some(s=>!['--json','--live'].includes(s)))
  return fail('node quality.cjs <id> [--live] [--json]',2)
 try{
  const catalog=require('./take_catalog.cjs')
  if(!Object.hasOwn(catalog,id))return fail('未收录该练习谱 '+id,2)
  const chart=catalog[id],issues=audit(chart)
  if(browser&&(chart.practice||chart.take.layout?.mode==='band')){
   const warning=checkMedia(id,chart)
   if(warning)issues.push({level:'ERROR',code:'live',detail:warning,action:actions.live})
  }
  const checks=browser&&!issues.some(i=>i.level==='ERROR')?live(id,json):[]
  for(const c of checks)if(!c.ok)issues.push({level:'ERROR',code:'live',bar:null,at:null,detail:c.command,action:actions.live})
  const errors=issues.filter(i=>i.level==='ERROR').length,reviews=issues.length-errors
  const status=errors?'ERROR':reviews?'REVIEW':'PASS'
  const layout=chart.take.layout??null
  const summary={id,status,bars:chart.bars.length,notes:chart.notes.length,layout,errors,reviews,checks,issues}
  if(json)console.log(JSON.stringify(summary))
  else{
   const source=layout?'练习谱（换手 '+layout.moved+'，省略 '+layout.omitted+'）':'参考分手'
   console.log(id+' · '+source+' · '+summary.bars+' 小节 '+summary.notes+' 音 · '+status+
    ' · ERROR '+errors+' / REVIEW '+reviews)
   for(const level of ['ERROR','REVIEW'])for(const code of Object.keys(actions)){
    const hits=issues.filter(i=>i.level===level&&i.code===code)
    if(!hits.length)continue
    const sample=hits.slice(0,3).map(i=>(i.bar!=null?'第'+i.bar+'小节 '+i.at+'s ':'')+i.detail)
    console.log(level+' '+code+' ×'+hits.length+' · '+actions[code]+' · '+sample.join(' ｜ '))
   }
   if(browser&&!checks.length)console.log('静态检查出错，未启动播放测试')
   if(issues.length)console.log('用 --json 查看全部位置，按原录音 0.5× 复核。')
   console.log('仅检查谱面与可弹性风险，不能据此确认原音、和弦或真人指法。')
  }
  return errors?1:0
 }catch(e){return fail(e.message,1)}
}
module.exports={audit,checkMedia}
if(require.main===module)process.exitCode=main(process.argv.slice(2))
