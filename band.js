let ensemble=null
const bandFile=file=>window.bandFiles?.[file]||'.local-work/lilac/'+file
let lilacGrid=[]
const sectionTimes=[0,30.974,62.016,77.315,92.551]
const layerLessons=[
 [1,'先听钢琴低音。铺底建议先留空，让旋律的停顿听得清楚。'],
 [16,'先弹第 1、3 拍，再补经过音。其他分轨有钢琴残响，先别把它当作弦乐。'],
 [32,'铺底开始突出。建议中声部轻拉 A3，上方 E4 保持两小节，用长弓渐强。'],
 [34,'低声部移到 G3，上方 E4 不动。听低音下行，避免每拍重新起弓。'],
 [36,'低声部落到 F3，高声部改为 C4。A3 可以保留，构成 F 大三和弦。'],
 [38,'低声部 E3，高声部 B3。让 A3 下行到 G♯3，制造回到 A 的期待。'],
 [40,'铺底明显增强。建议低声部 E3，中声部 A3，上方 E4，钢琴让出中音区。'],
 [42,'让 E3 下行到 D3，A3 落到 G3。钢琴保留 C♯，听两层叠合的张力。'],
 [44,'用 F3、C4、F4 拉宽音域，弦乐渐强，钢琴别再加倍低音。'],
 [46,'保持 E3 与 E4，内声部补 G♯3、B3。跨过第 47 小节慢慢收弓。'],
 [48,'高音钢琴接回主题。让弦乐在这一小节淡出，听钢琴独自收尾。']
]
function ensembleAudio(){
 return ensemble&&piano&&!inC&&heardHand===null&&!ui.solo.selectedIndex&&ui.layer.value!=='score'
}
function changeLayer(){
 backing.pause();routeHands()

 jump(t)
}
function ensembleHint(){
 if(strOpen){ui.lilacPart.selectedIndex=sectionTimes.findLastIndex(s=>s<=t);return}
 const i=sectionTimes.findLastIndex(x=>x<=t)
 ui.lilacPart.selectedIndex=i
 const bar=frames[index].bar,row=ensemble.rows[bar-1]
 const tip=layerLessons.findLast(([first])=>bar>=first)[1]
 const label='第 '+bar+' 小节 · '+row.at.toFixed(2)+' 秒　同音起点匹配 '+row.matched+'/'+row.total+'　录音另检出 '+row.extra.length+' 音'
 if(ui.barAudit.textContent!==label){
  ui.barAudit.textContent=label
  ui.diffNotes.textContent='参考谱未匹配 '+(row.miss.map(note).join('、')||'无')+'　录音额外候选 '+(row.extra.map(note).join('、')||'无')+'　｜　匹配窗口 ±155 ms，起音中位偏差 '+(row.ms==null?'无':row.ms+' ms')
 }
 const s=handTrack?'钢琴原声分离，可能有串音。':inC||heardHand!==null||ui.solo.selectedIndex?'当前为钢琴采样。':ui.layer.value==='guitar'?'候选轨很弱，可能是串音，勿突然加大音量。':''
 const msg=s+(inC?'配器提示按原调标注。':'')+tip
 if(ui.bandHint.textContent!==msg)ui.bandHint.textContent=msg
}
function bandHarmony(b){
 const i=b.bar
 const name=i<=2?'A':i<=4?'A7/G':i===5?'Dm/F':i===6?'F':i===7?'E7':
  i<16?['A','A7/G','F','E'][Math.floor((i-8)/2)]:
  i<48?['A','A7/G','F','E'][Math.floor((i-16)/2)%4]:
  ['A','A7','Dm','E7'][Math.floor((i-48)/2)]
 const root=(names.indexOf(name[0])+shift()+12)%12,suffix=name.split('/')[0].slice(1)
 const text={A:'A 大三和弦，听 C♯ 的明亮感','A7/G':'G 在低音，上方保留 C♯ 与 E','Dm/F':'F 在低音，D 与 A 形成小调色彩',F:'借用和弦，听 C♯ 降到 C',E:'属和弦，听 G♯ 向 A 的倾向',E7:'D 与 G♯ 形成三全音，留下悬念',A7:'加入 G 自然音，推向 Dm',Dm:'小下属和弦，听 F 下行到 E'}[name]
 Object.assign(b,{name:chordLabel(name),root,suffix,degree:roman(root,suffix),source:'分轨与改编谱',text})
}
ui.stringsDemo.onclick=()=>{
 if(strOpen){loopPart();return}
 if(inC)ui.homeKey.click()
 if(ui.solo.selectedIndex){ui.solo.selectedIndex=0;switchKey(false)}
 if(heardHand!==null)setListening(null)
 ui.layer.value='other';changeLayer()
 const bar=frames[index].bar
 const j=layerLessons.findLastIndex(([first])=>bar>=first)
 repeatBars(layerLessons[j][0],(layerLessons[j+1]?.[0]??56)-1)
}
ui.layer.onchange=()=>{changeLayer();if(strOpen)strCaption(true)}
ui.lilacPart.onchange=()=>jump(sectionTimes[ui.lilacPart.selectedIndex])
ui.lilac.onclick=async()=>{
 ui.lilac.disabled=true;ui.status.textContent='正在载入 Lilac 钢琴谱与分轨…'
 try{
  ui.bandExport.href=bandFile('Piano.mid')
  const res=await fetch(bandFile('analysis.json'))
  if(!res.ok)throw Error('本地分轨未加载，请刷新网页。如仍失败请检查 .local-work/lilac 和播放器构建版本。')
  const pack=await res.json()
  stop();leaveCourse();setListening(null);red=recording=inC=analysisMode=false
  ensemble=pack;ui.band.hidden=false;ui.tonic.value='9';ui.tonic.disabled=true
  ui.layer.value='mix';backing=new Audio(bandFile('mix.mp3'))
  ui.mix.hidden=true;ui.solo.selectedIndex=0;mode.selectedIndex=1
  lilacGrid=pack.rows.map(r=>r.at)
  const notes=pack.notes
  parts=[{notes,name:'钢琴双谱表'}];track.replaceChildren(new Option('钢琴双谱表','0'))
  ui.song.textContent='Lilac · 岩崎太整'
  ui.status.textContent='分轨初稿 · 以 A 为练习基准 · 小节与指法估计 · 分轨选「谱音对照」可听合成谱音 · 可切换独立声部键盘 · 加配为建议'
  if(typeof strResetTabs==='function')strResetTabs()
  setup()
  const part=new URLSearchParams(location.search).get('part')
  if(part==='strings'||part==='guitar')strShow(part)
 }catch(e){ui.status.textContent='Lilac 加载失败 '+e.message;console.error(e)}
 finally{ui.lilac.disabled=false}
}
