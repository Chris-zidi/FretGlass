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
function stepWord(d){
 const n=Math.abs(d)
 if(n===1)return d>0?'上行半音':'下行半音'
 if(n===2)return d>0?'上行全音':'下行全音'
 return (d>0?'上行':'下行')+n+'个半音'
}
function stepArrow(d){
 const n=Math.abs(d),dir=d>0?'↑':'↓'
 if(n===1)return dir+'半音'
 if(n===2)return dir+'全音'
 return dir+n+'半音'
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
// Compare two consecutive chord spans: common tones, semitone motion,
// leading-tone / seventh / suspended-fourth resolutions and color changes.
function chordConnection(prev,cur){
 if(!prev||!cur||!prev.pcs?.length||!cur.pcs?.length)return null
 const nameOf=(item,pc)=>{const list=item.toneNames||item.names||[],i=item.pcs.indexOf(pc);return i>=0&&list[i]?list[i]:flat[pc]}
 const prevName=pc=>nameOf(prev,pc),curName=pc=>nameOf(cur,pc)
 const common=prev.pcs.filter(pc=>cur.pcs.includes(pc)).map(prevName)
 const {pairs,unusedAdded}=bestVoiceMoves(prev,cur)
 const moves=pairs.map(([from,to])=>{
  if(to==null)return {from,to:null,delta:0,role:'',fromName:prevName(from),toName:'省去',text:prevName(from)+' 省去',short:prevName(from)+'→省',rank:0}
  const delta=signedPcStep(from,to)
  return {from,to,delta,role:'',fromName:prevName(from),toName:curName(to),text:prevName(from)+'→'+curName(to)+'（'+stepWord(delta)+'）',short:prevName(from)+'→'+curName(to)+stepArrow(delta),rank:Math.abs(delta)===1?3:Math.abs(delta)===2?2:1}
 })
 for(const to of unusedAdded)moves.push({from:null,to,delta:0,role:'',fromName:'新增',toName:curName(to),text:'新增 '+curName(to),short:'+'+curName(to),rank:0})
 const prevRoot=prev.root,curRoot=cur.root,ps=String(prev.suffix||'').replace(/♭/g,'b').replace(/♯/g,'#'),cs=String(cur.suffix||'').replace(/♭/g,'b').replace(/♯/g,'#')
 const curBase=/^[♭♯]?[ivIV]+/.exec(cur.degree||'')?.[0]
 const prevBase=/^[♭♯]?[ivIV]+/.exec(prev.degree||'')?.[0]
 const minorQuality=/^(m(?!aj)|min)/.test(ps)
 const domQuality=!minorQuality&&!/^sus|^maj/.test(ps)&&(/^$/.test(ps)||/^7|^9|^11|^13|^dim|^°|^m7b5|^aug/.test(ps))
 const typeChange=chordTypeShort(prev.suffix)!==chordTypeShort(cur.suffix)
 let badge='',resolved=false
 // Sus resolution: the suspended 4th (or 2nd) resolves to the third of the next chord.
 if(/^sus/.test(ps)&&!/^sus/.test(cs)&&Number.isFinite(prevRoot)&&Number.isFinite(curRoot)&&prevRoot===curRoot){
  const susPc=(prevRoot+(/^sus2/.test(ps)?2:5))%12
  const thirdPc=cur.pcs.find(pc=>pc===((curRoot+3)%12)||pc===((curRoot+4)%12))
  if(thirdPc!=null&&prev.pcs.includes(susPc)){
   const mv=moves.find(m=>m.from===susPc&&m.to===thirdPc)
   if(mv){mv.role='挂四';mv.text='挂四 '+mv.text;mv.short='挂四 '+mv.short;mv.rank=4;badge='挂留解决';resolved=true}
  }
 }
 // Dominant (V or vii° or V7) resolving to the chord a fifth below.
 let dominantResolved=false
 if(Number.isFinite(prevRoot)&&Number.isFinite(curRoot)){
  const rel=(prevRoot-curRoot+12)%12
  const dom=(rel===7&&domQuality)||(rel===11&&/dim|°|m7b5/.test(ps))
  if(dom&&cur.pcs.length>=3){
   const leadPc=(curRoot+11)%12,seventhPc=(curRoot+5)%12
   const lead=moves.find(m=>m.from===leadPc&&m.to===curRoot&&m.delta===1)
   const seventh=moves.find(m=>m.from===seventhPc&&m.to!=null&&(m.to===((curRoot+3)%12)||m.to===((curRoot+4)%12)))
   if(lead){lead.role='导音';lead.text='导音 '+lead.text;lead.short='导音 '+lead.short;lead.rank=5;resolved=true;dominantResolved=true}
   if(seventh){seventh.role='七音';seventh.text='七音 '+seventh.text;seventh.short='七音 '+seventh.short;seventh.rank=5;resolved=true;dominantResolved=true}
   if(dominantResolved)badge=curBase==='I'?'属→主解决':'倾向解决'
  }
 }
 // Chordal seventh resolving down a semitone still counts as a tendency tone,
 // even when the first chord is ii7 rather than a dominant (Cm7 -> F7: B♭ -> A).
 if(Number.isFinite(prevRoot)){
  const prevSeventh=(prevRoot+10)%12
  if(prev.pcs.includes(prevSeventh)&&!moves.some(m=>m.role==='七音')){
   const mv=moves.find(m=>m.from===prevSeventh&&m.to!=null&&m.delta<0&&Math.abs(m.delta)<=2)
   if(mv){mv.role='七音';mv.text='七音 '+mv.text;mv.short='七音 '+mv.short;mv.rank=5;if(!badge&&curBase!=='I')badge='七音解决';resolved=resolved||/七音解决/.test(badge)}
  }
 }
 // Borrowed / lower-neighbor chords returning to the tonal centre.
 if(!badge&&curBase==='I'&&['♭VI','♭VII','iv','♭III','v'].includes(prevBase)){badge='借用→主';resolved=true}
 if(!badge&&Number.isFinite(prevRoot)&&prevRoot===curRoot&&typeChange){badge='同根换色';resolved=true}
 // Highlight semitone moves even when no named cadence applies.
 for(const m of moves)if(m.to!=null&&Math.abs(m.delta)===1&&!m.role)m.rank=Math.max(m.rank,3)
 if(!badge&&!moves.some(m=>m.to!=null)&&common.length===cur.pcs.length&&prev.pcs.length===cur.pcs.length)badge='保持'
 const keyMoves=moves.filter(m=>m.to!=null).sort((a,b)=>b.rank-a.rank||Math.abs(a.delta)-Math.abs(b.delta)).slice(0,3)
 const shown=keyMoves.filter(m=>m.rank>0||!common.length).slice(0,2)
 const typeText=typeChange?chordTypeShort(prev.suffix)+' → '+chordTypeShort(cur.suffix):''
 const moveText=shown.map(m=>m.text).join(' · ')
 const commonText=common.length?'保持 '+common.join(' / '):''
 return {
  prev:prev.chord,cur:cur.chord,badge,resolved,typeText,typeChange,
  moves:keyMoves,common,commonText,moveText,
  shortText:[typeChange?typeText:'',...shown.map(m=>m.short),common.length?'保持 '+common.join(' '):''].filter(Boolean).join(' · '),
  detail:[badge?'【'+badge+'】':'',typeChange?typeText:'',moveText,commonText].filter(Boolean).join(' · ')
 }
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
