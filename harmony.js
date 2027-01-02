import btcData from './small-chords.json'
import firstChords from './first-chords.json'
const chordTypes=[
 ['','大三和弦',[0,4,7]],['m','小三和弦',[0,3,7]],['dim','减三和弦',[0,3,6]],
 ['7','属七和弦',[0,4,7,10]],['m7','小七和弦',[0,3,7,10]],['maj7','大七和弦',[0,4,7,11]],
 ['sus4','挂四和弦',[0,5,7]],['sus2','挂二和弦',[0,2,7]],['aug','增三和弦',[0,4,8]],
 ['m7♭5','半减七和弦',[0,3,6,10]],['dim7','减七和弦',[0,3,6,9]]
]
const SHARP_NAMES='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')
const LETTER_PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11}
function chordPc(name){
 const m=/^([A-G])([#b♯♭]*)$/.exec(String(name||''));if(!m)return -1
 let v=LETTER_PC[m[1]];for(const c of m[2])v+=c==='#'||c==='♯'?1:-1
 return ((v%12)+12)%12
}
// "C#add9/E#" -> {raw, root:1, suffix:'add9', bass:5}
function parseChord(label){
 const m=/^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(String(label||'').trim())
 if(!m)return null
 const root=chordPc(m[1]),bass=m[3]?chordPc(m[3]):null
 if(root<0||(m[3]&&bass<0))return null
 return {raw:String(label).trim(),root,suffix:m[2].replace(/\s+/g,''),bass}
}
// Original key keeps the video spelling (F#sus4); the C-practice copy shows the transposed number names.
function chordDisplay(p,sh=0){
 if(!sh)return p.raw
 return flat[(p.root+sh+12)%12]+p.suffix+(p.bass==null?'':'/'+flat[(p.bass+sh+12)%12])
}
function videoChordAt(start,stop){
 const span=Math.max(.001,stop-start);let best=null,cover=0
 for(const [a,b,label] of firstChords.segments){
  const ov=Math.min(stop,b)-Math.max(start,a)
  if(ov>cover){cover=ov;best=label}
 }
 return cover/span>=.2?best:null
}
function firstKeyMods(){return firstChords.keys.map(k=>[k.at,chordPc(k.name.split(' ')[0])])}
function videoChordText(p,sh,sharp){
 const nm=pc=>pc==null?'':(sharp?SHARP_NAMES:flat)[(((pc+sh)%12)+12)%12]
 const s=p.suffix,type=chordTypes.find(t=>t[0]===s)?.[1]
  ||(s.includes('sus')?'挂留和弦':/^maj/.test(s)?'大七延伸和弦':/^m(?!aj)/.test(s)?'小和弦延伸':/^add/.test(s)?'加音和弦':/[79]|13/.test(s)?'属和弦延伸':'色彩和弦')
 return type+'　根音 '+nm(p.root)+(p.bass!=null&&p.bass!==p.root?'　最低音 '+nm(p.bass):'')+'　画面标注 '+p.raw
}
function audioVotes(start,stop){
 const votes=new Map()
 if(!recording||recordingSong!=='small'||stop<=start)return votes
 for(const [a,b,label] of btcData.segments){
  const overlap=Math.min(stop,b)-Math.max(start,a)
  if(overlap<=0||label==='N')continue
  const [pitch,quality='maj']=label.split(':')
  const root='C C# D D# E F F# G G# A A# B'.split(' ').indexOf(pitch)
  if(root<0)continue
  const name=flat[(root+shiftAt(a)+12)%12]+({maj:'',min:'m',min7:'m7'}[quality]??quality)
  votes.set(name,(votes.get(name)||0)+overlap/(stop-start))
 }
 return votes
}
function estimateBar(b,stop){
 if(classic())return classicHarmony(b)
 if(isForest())return forestHarmony(b)
 if(!b.notes.length){
  b.name='休止';b.text='本小节无按键';b.source='谱面';return
 }
 if(recording&&recordingSong==='first'){
  const label=videoChordAt(b.at,stop),p=label&&parseChord(label)
  if(p){
   const sh=shiftAt(b.at),sharp=usesSharps(tonicAt(b.at))
   b.root=(p.root+sh+12)%12;b.bass=p.bass==null?null:(p.bass+sh+12)%12;b.suffix=p.suffix
   b.degree=roman(b.root,p.suffix,tonicAt(b.at));b.name=chordDisplay(p,sh)
   b.source='视频和弦';b.text=videoChordText(p,sh,sharp)
   return
  }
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
  const r=(tonicAt(b.at)+d)%12,name=flat[r]+suffix,pcs=steps.map(x=>(r+x)%12)
  if(suffix.startsWith('sus')&&!votes.has(name)&&(weights[(r+3)%12]||weights[(r+4)%12]))continue
  const missing=pcs.filter(x=>!weights[x]),vote=votes.get(name)||0
  const coverage=pcs.reduce((a,x)=>a+weights[x],0)/total
  if(missing.length>1||missing.length&&vote<.12||coverage<(vote>.2?.42:.56))continue
  const score=coverage+(r===bass?.15:0)-.09*(steps.length-3)+vote*.6-.16*missing.length-(suffix.startsWith('sus')?.055:0)
  if(score<=best)continue
  best=score;b.root=r;b.suffix=suffix;b.degree=roman(r,suffix,tonicAt(b.at));b.name=name
  b.source=vote?'BTC + 谱面':'谱面'
  b.text=type+'　'+pcs.map(x=>flat[x]).join(' · ')+'　｜　最低音 '+flat[bass]+(bass===r?' 是根音':pcs.includes(bass)?' 是和弦内音':' 可能是经过音')
  if(missing.length)b.text+='　·　谱面缺 '+flat[missing[0]]+'，结合录音推测'
 }
}

// Chord-tone spelling and membership. The lesson sheet already shows a chord
// name per bar; this tells which written notes belong to that harmony.
const CHORD_LETTERS='CDEFGAB', CHORD_NAT=[0,2,4,5,7,9,11]
const CHORD_ADD_DEGREE={2:2,4:5,6:9,9:2,11:5,13:9}
const CHORD_SPELL_DEGREE=[0,1,1,2,2,3,4,4,4,5,6,6]
function chordIntervals(raw){
 let s=String(raw||'').trim().replace(/\s+/g,'').replace(/♭/g,'b').replace(/♯/g,'#').replace(/Maj/g,'maj')
 let minor=false,dim=false,aug=false,sus=null
 if(/^(min|m(?!aj))/.test(s)){minor=true;s=s.replace(/^(min|m)/,'')}
 if(/^(dim|°|o)/.test(s)){dim=true;s=s.replace(/^(dim|°|o)/,'')}
 if(/^(aug|\+)/.test(s)){aug=true;s=s.replace(/^(aug|\+)/,'')}
 if(/^sus2/.test(s)){sus=2;s=s.slice(4)}
 else if(/^sus4/.test(s)){sus=4;s=s.slice(4)}
 else if(/^sus/.test(s)){sus=4;s=s.slice(3)}
 const ints=new Set([0])
 if(minor)ints.add(3)
 else if(sus===2)ints.add(2)
 else if(sus===4)ints.add(5)
 else ints.add(dim?3:4)
 if(dim)ints.add(6)
 else if(aug)ints.add(8)
 else ints.add(7)
 // Explicit added notes, major sevenths and alterations.
 s=s.replace(/add(\d+)/g,(_,n)=>{if(CHORD_ADD_DEGREE[+n]!=null)ints.add(CHORD_ADD_DEGREE[+n]);return ''})
 s=s.replace(/maj(\d+)/g,(_,n)=>{
  ints.add(11)
  if(+n>=9)ints.add(2)
  if(+n>=11)ints.add(5)
  if(+n>=13)ints.add(9)
  return ''
 })
 const alters=[...s.matchAll(/([#b])(\d+)/g)].map(m=>[m[1],+m[2]])
 s=s.replace(/([#b])(\d+)/g,'')
 const ext=[...s.matchAll(/\d+/g)].map(m=>+m[0])
 for(const n of ext){
  if(n===6){ints.add(9);continue}
  if(n===7){ints.add(dim?9:10);continue}
  if(n===9){ints.add(10);ints.add(2);continue}
  if(n===11){ints.add(10);ints.add(2);ints.add(5);continue}
  if(n===13){ints.add(10);ints.add(2);ints.add(9)}
 }
 for(const [acc,n] of alters){
  const alter=acc==='#'?1:-1
  const target=n===5?7:n===9?2:n===11?5:n===13?9:n===6?9:null
  if(target==null)continue
  const present=[...ints].find(x=>x%12===target)
  const next=((target+alter)%12+12)%12
  if(present!=null)ints.delete(present)
  ints.add(next)
 }
 return [...ints].sort((a,b)=>a-b)
}
function spellPc(pc,letterIdx){
 const natural=CHORD_NAT[((letterIdx%7)+7)%7]
 let diff=((pc-natural)%12+12)%12
 if(diff>6)diff-=12
 return CHORD_LETTERS[((letterIdx%7)+7)%7]+(diff>0?'♯'.repeat(diff):diff<0?'♭'.repeat(-diff):'')
}
// Returns pitch classes together with names spelled from the chord root
// (C♯ major -> C♯ E♯ G♯), so the card agrees with the printed chord symbol.
function chordToneInfo(chordLabel,rootPc,suffix,bassPc){
 const label=String(chordLabel||'').trim().replace(/♯/g,'#').replace(/♭/g,'b')
 const rootMatch=/^([A-G])([#b]*)/.exec(label)
 let rootLetter=rootMatch?CHORD_LETTERS.indexOf(rootMatch[1]):0
 if(!rootMatch&&Number.isFinite(rootPc))rootLetter=[0,0,1,1,2,3,3,4,4,5,5,6][((rootPc%12)+12)%12]
 const root=Number.isFinite(rootPc)&&rootPc>=0?((rootPc%12)+12)%12:rootMatch?chordPc(rootMatch[1]+rootMatch[2]):-1
 if(root<0)return {pcs:[],names:[]}
 const intervals=chordIntervals(suffix??'')
 const seen=new Set(),pcs=[],names=[]
 for(const interval of intervals){
  const pc=(root+interval)%12
  if(seen.has(pc))continue
  seen.add(pc);pcs.push(pc)
  names.push(spellPc(pc,rootLetter+CHORD_SPELL_DEGREE[interval]))
 }
 if(Number.isFinite(bassPc)&&bassPc>=0){
  const pc=((bassPc%12)+12)%12
  if(!seen.has(pc)){
   const slash=/\/\s*([A-G][#b]*)[^/]*$/.exec(label)
   const name=slash?slash[1].replace('#','♯').replace('b','♭'):flat[pc]
   seen.add(pc);pcs.push(pc);names.push(name)
  }
 }
 return {pcs,names}
}
function chordToneLabel(name,rootPc,suffix,bassPc){
 const info=chordToneInfo(name,rootPc,suffix,bassPc)
 return info.names.join(' ')
}
function chordTypeName(suffix){
 const s=String(suffix||'').replace(/♭/g,'b').replace(/♯/g,'#')
 if(s==='')return '大三和弦'
 if(/^(m7b5|ø7?)/.test(s))return '半减七和弦'
 if(/^dim7|^°7/.test(s))return '减七和弦'
 if(/^dim|^°/.test(s))return '减三和弦'
 if(/^aug|^\+/.test(s))return '增三和弦'
 if(/^(m|min)(?!aj)/.test(s)){
  if(/7/.test(s)&&!/maj/.test(s))return '小七和弦'
  if(/9/.test(s))return '小九和弦'
  if(/add/.test(s))return '加音小和弦'
  return '小三和弦'
 }
 if(/^maj/.test(s))return '大七和弦'
 if(/^sus2/.test(s))return '挂二和弦'
 if(/^sus4|^sus/.test(s))return '挂四和弦'
 if(/^7sus/.test(s))return '属七挂四和弦'
 if(/^(?:add|\d+add)/.test(s))return '加音和弦'
 if(/^6/.test(s))return '六和弦'
 if(/^7|^9|^11|^13/.test(s))return '属七和弦'
 return '色彩和弦'
}
function chordTypeShort(suffix){
 const full=chordTypeName(suffix)
 return full.replace(/和弦$/,'').replace(/^大七$/,'大七').replace(/^属七$/,'属七')
}
function signedPcStep(from,to){
 let d=(to-from+12)%12
 if(d>6)d-=12
 return d
}
const DIATONIC_BASE=['I','ii','iii','IV','V','vi','vii']
function chordBaseOf(item){return /^[♭♯]?[ivIV]+/.exec(typeof item==='string'?item:(item?.degree||''))?.[0]||''}
function chordSuffix(suffix){return String(suffix||'').replace(/♭/g,'b').replace(/♯/g,'#')}
function chordIsPlainTriad(suffix){const s=chordSuffix(suffix);return s===''||/^(m|min)$/.test(s)}
function borrowedMeaning(base){
 const map={
  '♭VI':'借自同主音小调的降六级：色彩忽然转暗，带怀旧或电影感。',
  '♭VII':'借自同主音小调的降七级：开阔、带一点意外，常从侧门回到主和弦。',
  '♭III':'借自同主音小调的降三级：色彩转暗又带宽广感。',
  'iv':'小四级借自同主音小调：下属和弦由明转暗，柔化并带一点惆怅。',
  'i':'小主和弦借自同主音小调：由亮转暗，情绪沉下来。',
  'v':'小五级借自同主音小调：张力减弱，色彩变暗。'
 }
 return map[base]||'借自同主音小调（'+base+'）：带来调外色彩，形成明暗对比。'
}
const MIXTURE_BASE=['♭VI','♭VII','♭III','♭II','iv','i','v']
function chordKindInfo(item){
 const base=chordBaseOf(item),s=chordSuffix(item?.suffix)
 const key=tonicAt(item?.at??t)
 const pcs=item?.pcs||[]
 const scale=new Set([0,2,4,5,7,9,11].map(x=>(x+key)%12))
 const rootPc=Number.isFinite(item?.root)?((item.root%12)+12)%12:-1
 const inScale=rootPc>=0&&scale.has(rootPc)&&pcs.every(pc=>scale.has(((pc%12)+12)%12))
 if(MIXTURE_BASE.includes(base))return {badge:'调式借用',meaning:borrowedMeaning(base),resolved:false,kind:'borrowed'}
 if(/^sus2/.test(s))return {badge:'挂二和弦',meaning:'二音取代三音，悬而未决，等待落下解决。',resolved:false,kind:'sus'}
 if(/^sus4|^sus/.test(s))return {badge:'挂四和弦',meaning:'三音被四音取代，听感悬着，等四音落回三音。',resolved:false,kind:'sus'}
 if(/^(dim|°|o)/.test(s)||/m7b5|ø/.test(s))return {badge:chordTypeName(s),meaning:'减和弦/半减七：紧张不稳定，像要塌陷，天然倾向解决。',resolved:false,kind:'dim'}
 if(/^(aug|\+)/.test(s))return {badge:'增三和弦',meaning:'增三和弦：膨胀、悬疑，期待向外扩张解决。',resolved:false,kind:'aug'}
 if(/[♭#]\d/.test(s))return {badge:'变化和弦',meaning:'变化音让色彩更紧张，通常需要解决。',resolved:false,kind:'alter'}
 if(!inScale){
  const minorQ=/^(m(?!aj)|min)/.test(s)
  const domQ=!minorQ&&(/^$/.test(s)||/^7|^9|^11|^13/.test(s))
  if(domQ&&!MIXTURE_BASE.includes(base))return {badge:'副属和弦',meaning:'含调外音的属功能和弦：像临时属和弦，常解决到四度上方的目标和弦，带来短暂离调的紧张与满足。',resolved:false,kind:'secondary'}
  return {badge:'调外和弦',meaning:'含有调外音：带来离调色彩或张力，常倾向解决到调内和弦。',resolved:false,kind:'outside'}
 }
 return null
}
function chordOpeningInfo(item){
 if(!item)return null
 const kind=chordKindInfo(item)
 if(kind){
  const key=tonicAt(item.at??t)
  const onTonic=Number.isFinite(item.root)&&((item.root-key+12)%12===0)
  if(kind.badge==='调式借用'&&onTonic&&chordIsPlainTriad(item.suffix))return null
  return kind
 }
 if(!chordIsPlainTriad(item.suffix))return {badge:chordTypeName(item.suffix),meaning:'起始和弦：'+chordTypeName(item.suffix)+'，先听它的色彩。',resolved:false,kind:'color'}
 return null
}
function chordColorMeaning(ps,cs){
 if(/^(m(?!aj)|min)/.test(ps)&&chordIsPlainTriad(cs))return '同主音大小调换色（小三→大三）：由暗转亮，豁然开朗。'
 if(chordIsPlainTriad(ps)&&/^(m(?!aj)|min)/.test(cs))return '同根换色（大三→小三）：由亮转暗，情绪沉下来。'
 if(/^(maj7|maj9|maj11|maj13)/.test(cs))return '加入大七度：色彩变柔、带一点悬想与都市感。'
 if(/^(m(?!aj)|min)7/.test(cs))return '转为小七和弦：色彩更柔和，略带忧郁。'
 if(/^7|^9|^11|^13/.test(cs))return '加入七音成为属七：张力升起，声音想往外走、寻找落点。'
 return '根音不变而和弦类型改变（'+chordTypeShort(ps)+' → '+chordTypeShort(cs)+'）：留意色彩与张力的变化。'
}
const BORROW_BACK={
 '♭VI':'降六级→一级：暗色忽然转亮，像云开见日，怀旧后回到安稳。',
 '♭VII':'降七级→一级：从同主音小调借来的大和弦从侧门回主，明亮里带一点意外。',
 'iv':'小四级→一级：下属小和弦的忧伤被主和弦接住，柔和而释然。',
 '♭III':'降三级→一级：从远处的暗色回到主，开阔之后落定。',
 'v':'小五级→一级：张力减弱后回到主，克制而温柔。'
}
function bestVoiceMoves(prev,cur){
 const removed=prev.pcs.filter(pc=>!cur.pcs.includes(pc))
 const added=cur.pcs.filter(pc=>!prev.pcs.includes(pc))
 let best=null
 const used=new Set(),pairs=[]
 const rec=(i,matched,cost)=>{
  if(i===removed.length){
   if(!best||matched>best.matched||matched===best.matched&&cost<best.cost)best={matched,cost,pairs:pairs.map(p=>[...p])}
   return
  }
  const r=removed[i]
  for(const a of added){
   if(used.has(a))continue
   used.add(a);pairs.push([r,a]);rec(i+1,matched+1,cost+Math.abs(signedPcStep(r,a)));pairs.pop();used.delete(a)
  }
  pairs.push([r,null]);rec(i+1,matched,cost);pairs.pop()
 }
 rec(0,0,0)
 return {pairs:best?best.pairs:[],unusedAdded:added.filter(a=>!best?.pairs.some(p=>p[1]===a))}
}
// Every chord has a tonal purpose: where it wants to go and why. This runs for
// ALL transitions (not just the special ones gated by chordConnection.show) so
// every card can carry a small "趋势" label under it.
function chordTendency(prev,cur){
 if(!prev||!cur||!prev.pcs?.length||!cur.pcs?.length||prev.chord===cur.chord)return null
 const key=tonicAt(cur.at)
 const dOf=pc=>((pc-key)%12+12)%12
 const d1=Number.isFinite(prev.root)?dOf(prev.root):-1,d2=Number.isFinite(cur.root)?dOf(cur.root):-1
 if(d1<0||d2<0)return null
 const degCn=d=>degrees[d].replace('♭','降')
 const rel=(d2-d1+12)%12
 const ps=chordSuffix(prev.suffix)
 const minorQuality=/^(m(?!aj)|min)/.test(ps)
 const domQuality=!minorQuality&&!/^sus|^maj/.test(ps)&&(/^$/.test(ps)||/^7|^9|^11|^13|^dim|^°|^m7b5|^aug/.test(ps))
 const funcOf=d=>({'0':'主功能，安定',[2]:'预备属，常推向属和弦',[4]:'中介色彩，连接主与属',[5]:'下属功能，准备收束',[7]:'属功能，倾向解决到主',[9]:'关系小调色彩，柔化或转向',[11]:'导气孔，倾向回主'}[d]||'色彩音级')
 let short='',text=''
 if(/^[♭#]/.test(String(prev.degree||''))){
  // 带变音记号的级（借用/副属家族）：乐理目的写在变音级上
  short=degCn(d1)+'级 → '+degCn(d2)+'级'
  text='带变音的'+degCn(d1)+'级和弦是外来色彩：它通常倾向回到调内——这里进行到'+degCn(d2)+'级'+(d2===0?'（主和弦），色彩归位。':'，形成一次借色后的落点。')
 }else if(rel===7&&d1===7){
  short='属 → '+degCn(d2)+'级'
  text='属和弦按五度关系进行到'+degCn(d2)+'级'+(d2===0?'（主）：V–I 是全曲最根本的收束引力。':'，属的张力顺势交给下一个和弦。')
 }else if(d1===7&&d2===9){
  short='属 → 六级（阻碍）'
  text='属和弦本该回主，却转向六级：期待落空的阻碍终止，情绪被温柔地接住。'
 }else if(d1===9&&(d2===2||d2===5)){
  short='六级 → '+degCn(d2)+'级'
  text='六级作为属的预备，常把进行让给二/四级——这里是'+degCn(d2)+'级，形成向属推进的惯性。'
 }else if(d1===2&&d2===7){
  short='二级 → 属'
  text='二级（预备属）进行到属和弦：ii–V 是最标准的推进链，紧张正在累积。'
 }else if(d1===2&&d2===0){
  short='二级 → 主（柔收）'
  text='二级直接落回主和弦：跳过属的柔顺收束，像提前到家。'
 }else if(d1===5&&d2===0){
  short='下属 → 主'
  text='下属和弦收束到主：没有属的强牵引，形成温和的变格落点。'
 }else if(d1===5&&d2===7){
  short='下属 → 属'
  text='下属推向属：经典的 IV–V 动力，收束感在两级之间接力。'
 }else if(d1===0&&(d2===5||d2===9)){
  short='主 → '+degCn(d2)+'级（展开）'
  text='主和弦离开安定位置，向'+degCn(d2)+'级展开：音乐开始呼吸，进入新的和声行程。'
 }else if(d1===4&&d2===9){
  short='三级 → 六级'
  text='三级转向六级：从明亮转入关系小调的柔和内收。'
 }else if(rel===5){
  short='四度推进 → '+degCn(d2)+'级'
  text='根音上行四度（强进行）：和声动力最足的一步，直接推向'+degCn(d2)+'级。'
 }else if(rel===2){
  short='二度承接 → '+degCn(d2)+'级'
  text='根音上行二度：级进式承接，平滑地把乐句交给'+degCn(d2)+'级。'
 }else if(rel===10){
  short='二度下行 → '+degCn(d2)+'级'
  text='根音下行二度：缓步下行的承接，情绪稍稍沉下来落到'+degCn(d2)+'级。'
 }else if(rel===8||rel===9){
  short='三度下移 → '+degCn(d2)+'级'
  text='根音下行三度：色彩柔化、张力放缓，落到'+degCn(d2)+'级。'
 }else if(rel===3||rel===4){
  short='三度上移 → '+degCn(d2)+'级'
  text='根音上行三度：拓宽色彩空间，抬升到'+degCn(d2)+'级。'
 }else if(rel===6){
  short='三全音跳进 → '+degCn(d2)+'级'
  text='根音三全音跳进：突变的色彩转折，制造意外感后落到'+degCn(d2)+'级。'
 }else{
  short=degCn(d1)+'级 → '+degCn(d2)+'级'
  text=funcOf(d1)+'：这里从'+degCn(d1)+'级走到'+degCn(d2)+'级，'+funcOf(d2)+'。'
 }
 return {short,text}
}
// Compare two consecutive chord spans and keep only harmony knowledge worth
// learning: functional degree motion, tendency-tone resolutions, borrowed
// colours and turning points. Ordinary diatonic motion stays silent.
function chordConnection(prev,cur){
 if(!prev||!cur||!prev.pcs?.length||!cur.pcs?.length)return null
 if(prev.chord===cur.chord&&prev.root===cur.root&&String(prev.suffix||'')===String(cur.suffix||''))
  return {prev:prev.chord,cur:cur.chord,show:false,degreeLabel:'',moveLabel:'',badge:'',resolved:false,typeText:'',typeChange:false,events:[],meaning:'',shortText:'',detail:''}
 const key=tonicAt(cur.at??t)
 const degOfPc=pc=>degrees[((pc-key)%12+12)%12]
 const degCn=pc=>degOfPc(pc).replace('♭','降').replace('♯','升')+'级'
 const degRel=(refPc,pc)=>degrees[((pc-refPc)%12+12)%12]
 const nameOf=(item,pc)=>{const list=item.toneNames||item.names||[],i=item.pcs.indexOf(pc);return i>=0&&list[i]?list[i]:flat[pc]}
 const prevName=pc=>nameOf(prev,pc),curName=pc=>nameOf(cur,pc)
 const {pairs}=bestVoiceMoves(prev,cur)
 const rawMoves=pairs.map(([from,to])=>({from,to,delta:to==null?0:signedPcStep(from,to)}))
 const prevRoot=prev.root,curRoot=cur.root
 const sameRoot=Number.isFinite(prevRoot)&&Number.isFinite(curRoot)&&prevRoot===curRoot
 const curIsTonic=Number.isFinite(curRoot)&&((curRoot-key+12)%12===0)
 const ps=chordSuffix(prev.suffix),cs=chordSuffix(cur.suffix)
 const prevBase=chordBaseOf(prev),curBase=chordBaseOf(cur)
 const typeChange=chordTypeShort(prev.suffix)!==chordTypeShort(cur.suffix)
 const typeText=typeChange?chordTypeShort(prev.suffix)+' → '+chordTypeShort(cur.suffix):''
 const minorQuality=/^(m(?!aj)|min)/.test(ps)
 const domQuality=!minorQuality&&!/^sus|^maj/.test(ps)&&(/^$/.test(ps)||/^7|^9|^11|^13|^dim|^°|^m7b5|^aug/.test(ps))
 const events=[]
 // 谱面实音：优先在小节实际弹到的音里找这个音级，解析和琴键亮灯都以谱面为准。
 const scoredMidi=(span,pc)=>{const ms=(span.toneMidis||[]).filter(m=>((m%12)+12)%12===pc);return ms.length?ms[0]:null}
 const addLeadEvent=(fromPc,toPc,toName)=>{
  const b=degRel(curRoot,toPc)
  events.push({role:'导音',short:'导音 7→'+b,text:'导音 7级→'+b+'级（'+prevName(fromPc)+' → '+toName+'）',fromPc,toPc,pm:scoredMidi(prev,fromPc),cm:scoredMidi(cur,toPc)})
 }
 const addSeventhEvent=(fromPc,toPc,toName)=>{
  const a=degRel(curRoot,fromPc),b=degRel(curRoot,toPc)
  events.push({role:'七音',short:'七音 '+a+'→'+b,text:'七音 '+a+'级→'+b+'级（'+prevName(fromPc)+' → '+toName+'）',fromPc,toPc,pm:scoredMidi(prev,fromPc),cm:scoredMidi(cur,toPc)})
 }
 const hasEvent=role=>events.some(e=>e.role===role)
 let badge='',meaning='',resolved=false
 let dominantResolved=false,leadMove=null,seventhMove=null
 // 1. 属（含属七）解决：看导音 7→1 与七音 4→3。
 if(Number.isFinite(prevRoot)&&Number.isFinite(curRoot)){
  const rel=(prevRoot-curRoot+12)%12
  const dom=(rel===7&&domQuality)||(rel===11&&/dim|°|m7b5/.test(ps))
  if(dom&&cur.pcs.length>=3){
   const leadPc=(curRoot+11)%12
   leadMove=rawMoves.find(m=>m.from===leadPc&&m.to===curRoot&&m.delta===1)||null
   seventhMove=rawMoves.find(m=>m.from===(curRoot+5)%12&&m.to!=null&&cur.pcs.includes(m.to)&&m.delta<0&&Math.abs(m.delta)<=2)||null
   if(leadMove||seventhMove){
    dominantResolved=true
    if(leadMove)addLeadEvent(leadMove.from,curRoot,curName(curRoot))
    if(seventhMove&&!hasEvent('七音'))addSeventhEvent(seventhMove.from,seventhMove.to,curName(seventhMove.to))
   }
  }
 }
 if(dominantResolved){
  if(curIsTonic){
   badge='属→主解决';resolved=true
   const parts=[]
   if(leadMove)parts.push('导音上行半音落回主音')
   if(seventhMove)parts.push('七音下行半音落到三音')
   meaning=parts.join('，')+'：紧张解除，稳稳落回主和弦。'
  }else{
   badge='副属解决';resolved=true
   meaning='临时属和弦按五度关系解决到目标和弦：短促的紧张后释放，像短暂离调又找到落点。'
  }
 }
 // 2. 挂留解决（同根 sus → 大三/小三）。
 if(!badge&&/^sus/.test(ps)&&!/^sus/.test(cs)&&sameRoot){
  const isSus2=/^sus2/.test(ps)
  const susPc=(prevRoot+(isSus2?2:5))%12
  const thirdPc=cur.pcs.find(pc=>pc===(curRoot+3)%12||pc===(curRoot+4)%12)
  if(thirdPc!=null&&prev.pcs.includes(susPc)&&rawMoves.some(m=>m.from===susPc&&m.to===thirdPc)){
   const role=isSus2?'挂二':'挂四',step=isSus2?'2→3':'4→3'
   events.push({role,short:role+' '+step,text:role+'音 '+step+'（'+prevName(susPc)+' → '+curName(thirdPc)+'）',fromPc:susPc,toPc:thirdPc,pm:scoredMidi(prev,susPc),cm:scoredMidi(cur,thirdPc)})
   badge='挂留解决';resolved=true
   meaning='挂留的音终于落回三音：悬着的心放下，色彩由朦胧转为明确。'
  }
 }
 // 3. 阻碍终止：属和弦本该回一级却转向六级。
 if(!badge&&prevBase==='V'&&curBase==='vi'){
  badge='阻碍终止';resolved=true
  meaning='本该回一级却转向六级（阻碍终止）：期待落空，情绪由紧张转为柔和，留有余味。'
 }
 // 4. 变格进行：四级→一级，没有导音的柔顺落地。
 if(!badge&&prevBase==='IV'&&curIsTonic){
  badge='变格进行';resolved=true
  meaning='四级→一级（变格终止/阿门终止）：没有导音的强牵引，像一声温和的“阿门”，柔顺落定。'
 }
 // 5. 三级→六级：色彩转折。
 if(!badge&&prevBase==='iii'&&curBase==='vi'){
  badge='色彩转折';resolved=true
  meaning='三级转到六级：从明亮转向关系小调的柔和内收，像话锋一转、张力下降。'
 }
 // 6. 七音下行解决（二级七→五级七等根音上行四度的进行）：4→3。
 if(Number.isFinite(prevRoot)&&Number.isFinite(curRoot)&&prev.pcs.includes((prevRoot+10)%12)&&(prevRoot-curRoot+12)%12===7){
  const mv=rawMoves.find(m=>m.from===(prevRoot+10)%12&&m.to!=null&&m.delta<0&&Math.abs(m.delta)<=2&&cur.pcs.includes(m.to))
  if(mv){
   if(!hasEvent('七音'))addSeventhEvent(mv.from,mv.to,curName(mv.to))
   if(!badge){badge='七音解决';resolved=true;meaning='前一个和弦的七音下行半音落到下一个和弦的三音（4→3）：不协和感被解开，音乐顺势向前推进。'}
  }
 }
 // 7. 借用和弦回到主（♭VI/♭VII/iv/♭III/v → I）。
 if(!badge&&curIsTonic&&chordIsPlainTriad(cur.suffix)&&BORROW_BACK[prevBase]){
  badge='借用→主';resolved=true;meaning=BORROW_BACK[prevBase]
 }
 // 8. 同根换色：根音不变而和弦性质改变（挂留交给下一步单独说明）。
 if(!badge&&sameRoot&&typeChange&&!/^sus/.test(cs)){
  badge='同根换色';resolved=true;meaning=chordColorMeaning(ps,cs)
 }
 // 9. 当前和弦本身特殊（借用/挂留/减增/变化）且没有更具体的解决。
 if(!badge){
  const kind=chordKindInfo(cur)
  if(kind){badge=kind.badge;resolved=kind.resolved;meaning=kind.meaning}
 }
 const show=!!badge
 // 解决落点与终止类型：写清「从什么和弦、什么音，落到本和弦的什么音，形成了什么解决」。
 const toneRole=d=>({'1':'根音','♭2':'降二级音','2':'二音','♭3':'小三音','3':'三音','4':'四音','♭5':'减五音','5':'五音','♭6':'小六音','6':'六音','♭7':'小七音','7':'七音'}[d]||d+'级音')
 const resolveTo=resolved&&(events||[]).some(e=>Number.isFinite(e?.toPc))?
  '解决落点：'+events.filter(e=>Number.isFinite(e?.toPc)).map(e=>{
   const d=degRel(curRoot,e.toPc)
   return e.role+' '+nameOf(prev,e.fromPc)+' → '+nameOf(cur,e.toPc)+'，落到本和弦的'+toneRole(d)
  }).join('；')+' —— 不协和音直接落成 '+cur.chord+' 的和弦音，紧张解除。':''
 const cadence=resolved?({'属→主解决':'形成 V(7)–I 完全终止（authentic cadence）：全曲最有力量的收束方式。',
  '副属解决':'形成临时 V–i 离调解决：短离调又立刻归位，张弛只在两拍之间。',
  '挂留解决':'形成 4–3（或 2–3）挂留解决：先悬后落，色彩由朦胧变明确。',
  '阻碍终止':'形成 V–vi 阻碍终止（deceptive cadence）：耳朵等着回家却被温柔地接走。',
  '变格进行':'形成 IV–I 变格终止（plagal cadence）：没有导音牵引的柔顺「阿门」。',
  '色彩转折':'形成 iii–vi 的关系调转折：明转暗，话锋一收。',
  '七音解决':'形成 ii–V 式的七音下行解决（4→3）：不协和被顺势解开。',
  '借用→主':'形成 borrowed-chord 回家：借来的色彩最后还是落回大/小主和弦。',
  '同根换色':'同根音上的色彩替换：根音不动，明暗瞬换。'}[badge]||''):''
 const sameRootLabel=Number.isFinite(curRoot)?degCn(curRoot):''
 const moveLabel=Number.isFinite(prevRoot)&&Number.isFinite(curRoot)?(sameRoot?sameRootLabel:degCn(prevRoot)+'→'+degCn(curRoot)):''
 const degreeLabel=sameRoot?sameRootLabel:moveLabel
 const shortText=show?[degreeLabel,badge,...events.slice(0,2).map(e=>e.short)].filter(Boolean).join(' · '):''
 const detail=show?[badge?'【'+badge+'】':'',degreeLabel?degreeLabel+'：'+prev.chord+' → '+cur.chord:prev.chord+' → '+cur.chord,typeText,...events.map(e=>e.text),resolveTo,cadence,meaning].filter(Boolean).join(' · '):''
 return {prev:prev.chord,cur:cur.chord,show,degreeLabel,moveLabel,badge,resolved,typeText,typeChange,events,meaning,shortText,detail,resolveTo,cadence,tendency:chordTendency(prev,cur)}
}

// Whole-song context for every visible connection: where it sits, how often
// this exact device shows up in the piece, and whether it lands on a long note.
// Called once after all spans get their links (see piano.js). Ordinary
// transitions also get a lightweight context line (for the 趋势 dialog).
function annotateLinks(spans){
 if(!Array.isArray(spans)||!spans.length||typeof spans[0]?.at!=='number')return spans
 const totalBars=spans.at(-1)?.bar||spans.length
 const key=tonicAt(spans[0].at)
 const counts={},seen={}
 for(const s of spans)if(s.link?.show&&s.link?.badge)counts[s.link.badge]=(counts[s.link.badge]||0)+1
 for(const s of spans){
  const link=s.link
  if(!link)continue
  if(link.show&&link.badge){
   seen[link.badge]=(seen[link.badge]||0)+1
   const dur=s.stop-s.at
   const spot=dur>=4?'落在长音上，是收束的位置':dur>=2?'停留较长，语气明显':'行进途中，顺手一转'
   link.context='全曲语境：第 '+s.bar+' 小节（共 '+totalBars+' 小节）· 全曲第 '+seen[link.badge]+' 次「'+link.badge+'」（共 '+counts[link.badge]+' 次）· '+spot
  }else if(link.tendency){
   link.context='全曲语境：第 '+s.bar+' 小节（共 '+totalBars+' 小节）· '+link.prev+' → '+link.cur+' · '+link.tendency.text
  }
 }
 return spans
}

// Listening cues describe a possible reading of the progression, not a measured emotion.
function colorBars(bars){
 const baseOf=d=>{const m=/^[♭♯]?[ivIV]+/.exec(d||'');return m?m[0]:''}
 const isHome=b=>baseOf(b?.degree)==='I'
 const isDominant=b=>baseOf(b?.degree)==='V'
 const energy=b=>{
  const attacks=b.frames.flatMap(f=>f.hit)
  if(!attacks.length)return null
  const levels=attacks.map(n=>n.vel).filter(Number.isFinite)
  return {level:levels.length?levels.reduce((a,x)=>a+x,0)/levels.length:null,
          top:Math.max(...attacks.map(n=>n.m))}
 }
 const dynamics=bars.map(energy)
 bars.forEach((b,i)=>{
  const prev=bars[i-1],next=bars[i+1],d=b.degree,base=baseOf(d),prevBase=baseOf(prev?.degree),nextBase=baseOf(next?.degree)
  const repeat=d&&d===prev?.degree
  const sfx=b.suffix||''
  let role='听旋律',feel='留意音与音的距离',tone='soft'
  if(!d){
   if(!b.notes.length){role='留白';feel='听余韵慢慢消散'}
  }else if(isHome(b)){
   tone='home'
   if(!prev){role='在家';feel='安稳，记住这个落点'}
   else if(repeat){role='停留';feel='安稳，让余韵展开'}
   else if(isDominant(prev)){role='回家';feel='紧张解除，落地了'}
   else if(prevBase==='♭VI'){role='回家';feel='从暗到亮，豁然开朗'}
   else{role='回家';feel='重新安定下来'}
  }else if(isDominant(b)){
   tone='pull';role=repeat?'悬着':'想回家'
   feel=isHome(next)?'期待下一拍落地':nextBase==='vi'?'蓄力，下一步却转弯':'张力上升，等待回应'
   if(repeat&&isHome(next))feel='再等一会就落地'
  }else if(sfx.startsWith('sus')){
   role='悬住';feel='色彩朦胧，等待答案';tone='pull'
  }else if(['IV','ii'].includes(base)){
   role=repeat?'铺开':isDominant(prev)?'绕开':'出去';tone='away'
   feel=isDominant(next)?'蓄力，推向属和弦':base==='IV'&&sfx.startsWith('maj')?'柔亮，带一点惆怅':base==='ii'?'渐渐收紧，准备转向':'视野打开，向外展开'
  }else if(['vi','iii'].includes(base)){
   role=isDominant(prev)&&base==='vi'?'没有回家':repeat?'停留':'转弯'
   feel=base==='vi'?'熟悉中添一点忧郁':'柔和过渡，情绪内收'
  }else if(['i','iv','v','♭VI','♭III'].includes(base)){
   role=repeat?'沉浸':base==='iv'?'转暗':'换色'
   feel=isHome(next)?'暗色里透出亮光':base==='♭VI'?'色彩转深，带点怀念':'柔暗，像在回想'
  }else if(base==='♭VII'){
   role='推开';feel=isHome(next)?'从侧面回到主和弦':'开阔，带一点意外';tone='away'
  }else if(sfx==='7'||sfx.startsWith('dim')||sfx==='m7♭5'){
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
