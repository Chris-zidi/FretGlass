import btcData from './small-chords.json'
const chordTypes=[
 ['','大三和弦',[0,4,7]],['m','小三和弦',[0,3,7]],['dim','减三和弦',[0,3,6]],
 ['7','属七和弦',[0,4,7,10]],['m7','小七和弦',[0,3,7,10]],['maj7','大七和弦',[0,4,7,11]],
 ['sus4','挂四和弦',[0,5,7]],['sus2','挂二和弦',[0,2,7]],['aug','增三和弦',[0,4,8]],
 ['m7♭5','半减七和弦',[0,3,6,10]],['dim7','减七和弦',[0,3,6,9]]
]
function audioVotes(start,stop){
 const votes=new Map()
 if(!recording||stop<=start)return votes
 for(const [a,b,label] of btcData.segments){
  const overlap=Math.min(stop,b)-Math.max(start,a)
  if(overlap<=0||label==='N')continue
  const [pitch,quality='maj']=label.split(':')
  const root='C C# D D# E F F# G G# A A# B'.split(' ').indexOf(pitch)
  if(root<0)continue
  const name=flat[(root+shift()+12)%12]+({maj:'',min:'m',min7:'m7'}[quality]??quality)
  votes.set(name,(votes.get(name)||0)+overlap/(stop-start))
 }
 return votes
}
function estimateBar(b,stop){
 if(!b.notes.length){
  b.name='休止';b.text='本小节无按键';b.source='谱面';return
 }
 const weights=Array(12).fill(0),votes=audioVotes(b.at,stop)
 const bass=Math.min(...b.notes.map(n=>n.m))%12
 for(const n of b.notes)weights[n.m%12]+=(n.h?1:1.35)*Math.min(1.5,.6+(n.touch??n.e)-n.t)
 const total=weights.reduce((a,x)=>a+x)
 const present=flat.filter((_,i)=>weights[i])
 let best=-Infinity
 b.name=present.length===1?present[0]+' 单音':'片段'
 b.source='谱面';b.text='实音 '+present.join(' · ')+'，不足以确定和弦。'
 for(let d=0;d<12;d++)for(const [suffix,type,steps] of chordTypes){
  const r=(tonic()+d)%12,name=flat[r]+suffix,pcs=steps.map(x=>(r+x)%12)
  if(suffix.startsWith('sus')&&!votes.has(name)&&(weights[(r+3)%12]||weights[(r+4)%12]))continue
  const missing=pcs.filter(x=>!weights[x]),vote=votes.get(name)||0
  const coverage=pcs.reduce((a,x)=>a+weights[x],0)/total
  if(missing.length>1||missing.length&&vote<.12||coverage<(vote>.2?.42:.56))continue
  const score=coverage+(r===bass?.15:0)-.09*(steps.length-3)+vote*.6-.16*missing.length-(suffix.startsWith('sus')?.055:0)
  if(score<=best)continue
  best=score;b.root=r;b.suffix=suffix;b.degree=roman(r,suffix);b.name=name
  b.source=vote?'BTC + 谱面':'谱面'
  b.text=type+'　'+pcs.map(x=>flat[x]).join(' · ')+'　｜　最低音 '+flat[bass]+(bass===r?' 是根音':pcs.includes(bass)?' 是和弦内音':' 可能是经过音')
  if(missing.length)b.text+='　·　谱面缺 '+flat[missing[0]]+'，结合录音推测'
 }
}

// Listening cues describe a possible reading of the progression, not a measured emotion.
function colorBars(bars){
 const home=b=>['I','Imaj7'].includes(b?.degree)
 const dominant=b=>['V','V7'].includes(b?.degree)
 const energy=b=>{
  const attacks=b.frames.flatMap(f=>f.hit)
  if(!attacks.length)return null
  const levels=attacks.map(n=>n.vel).filter(Number.isFinite)
  return {level:levels.length?levels.reduce((a,x)=>a+x,0)/levels.length:null,
          top:Math.max(...attacks.map(n=>n.m))}
 }
 const dynamics=bars.map(energy)
 bars.forEach((b,i)=>{
  const prev=bars[i-1],next=bars[i+1],d=b.degree
  const repeat=d&&d===prev?.degree
  let role='听旋律',feel='留意音与音的距离',tone='soft'
  if(!d){
   if(!b.notes.length){role='留白';feel='听余韵慢慢消散'}
  }else if(home(b)){
   tone='home'
   if(!prev){role='在家';feel='安稳，记住这个落点'}
   else if(repeat){role='停留';feel='安稳，让余韵展开'}
   else if(dominant(prev)){role='回家';feel='紧张解除，落地了'}
   else if(prev.degree==='♭VI'){role='回家';feel='从暗到亮，豁然开朗'}
   else{role='回家';feel='重新安定下来'}
  }else if(dominant(b)){
   tone='pull';role=repeat?'悬着':'想回家'
   feel=home(next)?'期待下一拍落地':next?.degree==='vi'?'蓄力，下一步却转弯':'张力上升，等待回应'
   if(repeat&&home(next))feel='再等一会就落地'
  }else if(b.suffix.startsWith('sus')){
   role='悬住';feel='色彩朦胧，等待答案';tone='pull'
  }else if(['IV','IVmaj7','ii','ii7'].includes(d)){
   role=repeat?'铺开':dominant(prev)?'绕开':'出去';tone='away'
   feel=dominant(next)?'蓄力，推向属和弦':d==='IVmaj7'?'柔亮，带一点惆怅':d.startsWith('ii')?'渐渐收紧，准备转向':'视野打开，向外展开'
  }else if(['vi','vi7','iii','iii7'].includes(d)){
   role=dominant(prev)&&d.startsWith('vi')?'没有回家':repeat?'停留':'转弯'
   feel=d.startsWith('vi')?'熟悉中添一点忧郁':'柔和过渡，情绪内收'
  }else if(['i','i7','iv','♭VI','♭III'].includes(d)){
   role=repeat?'沉浸':d==='iv'?'转暗':'换色'
   feel=home(next)?'暗色里透出亮光':d==='♭VI'?'色彩转深，带点怀念':'柔暗，像在回想'
  }else if(d==='♭VII'||d==='♭VII7'){
   role='推开';feel=home(next)?'从侧面回到主和弦':'开阔，带一点意外';tone='away'
  }else if(b.suffix==='7'||b.suffix.startsWith('dim')||b.suffix==='m7♭5'){
   role='蓄力';feel='不安定，想往前走';tone='pull'
  }else{role='换色';feel='听新的音怎样改变气氛'}
  const a=dynamics[i-1],z=dynamics[i]
  if(d&&a?.level!=null&&z?.level!=null){
   if(z.level-a.level>=7&&z.top-a.top>=3)feel='情绪高涨，音更高更强'
   else if(a.level-z.level>=8&&a.top-z.top>=3)feel='情绪回落，音更低更轻'
  }
  b.cue={role,feel,tone,next:next?.degree?'→ '+next.name:'',nextDegree:next?.degree}
 })
}
