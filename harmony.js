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
