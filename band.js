let ensemble=null
const bandFile=file=>window.bandFiles?.[file]||'.local-work/lilac/'+file
const lilacStarts=[.263,4.11,7.9,11.73,15.505,19.305,23.156,26.945,30.975,34.466,38.389,42.388,46.192,49.797,53.911,57.425,61.857,65.495,69.588,73.429,77.315,81.151,84.851,88.533,94.425,96.1,100.022,103.888,107.074,111.41]
const lilacGrid=lilacStarts.slice(0,-1).flatMap((s,i)=>{
 const length=lilacStarts[i+1]-s,count=Math.round(length/1.92)
 return Array.from({length:count},(_,j)=>s+length*j/count)
})
const sectionTimes=[0,30.975,61.857,77.315,94.425]
function ensembleAudio(){
 return ensemble&&piano&&!inC&&heardHand===null&&!ui.solo.selectedIndex&&ui.layer.value!=='score'
}
function changeLayer(){
 backing.pause()
 if(ui.layer.value!=='score')backing=new Audio(bandFile(ui.layer.value+'.mp3'))
 jump(t)
}
function ensembleHint(){
 const i=sectionTimes.findLastIndex(x=>x<=t)
 ui.lilacPart.selectedIndex=i
 const tip=['钢琴先弹低音 A → G → F → E。右手留住 A、C♯、E，再听低音改变色彩。','先练左手低音和五度，再补右手和弦。想加吉他，可在空拍轻拨和弦内音。','切到其他分轨，听铺底变厚。试让弦乐从 A 延到 F 和弦，再降到 G♯ 进入 E。','铺底明显增强。钢琴减少重复填音，给高声部留空间。约 85 秒可对比吉他候选。','收束时撤掉密集节奏，听 Dm 到 E 的悬念。尾段等待余音消失。'][i]
 const s=inC||heardHand!==null||ui.solo.selectedIndex?'当前为钢琴采样。':ui.layer.value==='guitar'?'候选轨很弱，可能是串音，勿突然加大音量。':''
 const msg=s+tip
 if(ui.bandHint.textContent!==msg)ui.bandHint.textContent=msg
}
function bandHarmony(b){
 const j=lilacStarts.findLastIndex(x=>x<=b.at+.04)
 const name=j<24?['A','A7/G','F','E'][j%4]:['A','A7','Dm','E','E'][j-24]
 if(!name)return
 const root=(names.indexOf(name[0])+shift()+12)%12,suffix=name.split('/')[0].slice(1)
 Object.assign(b,{name:chordLabel(name),root,suffix,degree:roman(root,suffix),source:'低音与和弦模型',text:['低音落在 A，听稳定感','G 低音，留意上方 C♯ 与 E','借用小调色彩，听 C♯ 降到 C','属和弦，听 G♯ 向 A 的倾向'][j%4]})
 if(j>=24)b.text='尾声，留意和声停留与渐弱'
}
ui.layer.onchange=changeLayer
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
  const notes=pack.notes.map(n=>({...n,beats:(n.e-n.t)/.48,bar:Math.max(1,lilacGrid.findLastIndex(x=>x<=n.t+.001)+1)}))
  parts=[{notes,name:'钢琴双谱表'}];track.replaceChildren(new Option('钢琴双谱表','0'))
  ui.song.textContent='Lilac · 岩崎太整'
  ui.status.textContent='分轨初稿 · 以 A 为练习基准 · 小节与指法估计 · 分轨切换保留钢琴谱 · 加配为建议'
  setup()
 }catch(e){ui.status.textContent='Lilac 加载失败 '+e.message;console.error(e)}
 finally{ui.lilac.disabled=false}
}
