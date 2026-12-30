// CC BY-SA 3.0 (Chopin) and 2.5 (Beethoven). Credits and adaptations travel with the score.
import chopinOpening from './chopin.json'
import chopinVariation from './chopin-var.json'
import chopinScore from './chopin-score.json'
import moonlight from './moonlight.json'
import practiceClips from './chopin-lessons.json'
const chopinVersions={opening:chopinOpening,variation:chopinVariation,score:chopinScore}
for(const [i,clip] of practiceClips.entries()){
 chopinVersions[clip.id]=clip
 ui.chopinClips.append(new Option((i+1)+'　'+clip.title,clip.id))
}
const classic=()=>piano?parts[0]?.classic:null
const rightHandDemo=()=>classic()?.twoHands===false
const isMoon=()=>classic()===moonlight
const inMoonLayer=(n,layer)=>n.layer===layer||n.layers?.includes(layer)
const classicBar=bar=>classic().bars[bar-(classic().first??1)]
const moonLessons=[
 [1,'三连音铺底','先弹低音八度，再加三连音。每小节数两大拍，每拍两组三连音。'],
 [5,'旋律进入','第 5 小节最后一组三连音上方加入旋律。先唱长音，再把内声放轻。'],
 [10,'明暗转换','比较第 9、10 小节。保持三连音均匀，听大三度变成小三度。'],
 [15,'内声流动','听清低音支点，右手上声部连成一句。同键重合时只落一次。'],
 [23,'换调回应','先连低音，再把上方旋律放回来。留意同一动机换了起点。'],
 [28,'持续低音','低音暂时停住，上方和声继续变化。试着只弹每组三连音的第一个音。'],
 [35,'分解和弦','先练每组的落点。手腕随音区移动，换位时别突然加重。'],
 [42,'主题再现','和第 5 小节对听。先抓旋律，再把伴奏放回同样的速度。'],
 [51,'尾声铺垫','分清内声与旋律。先听低音方向，再连上方的长句。'],
 [59,'大跨度','后半小节右手跨大九度。够不到时可低音先落，借踏板接上高音。'],
 [60,'低声回应','把旋律和三连音分开练。伴奏保持轻，听低声部的回应。'],
 [66,'收束','让低音稳定落地，最后两和弦弹足时值再放松。']
]
const nocturneLessons=[
 [1,'弱起与落点','先唱弱起，再让左手低音和右手高音一起落下。左手一低、两轻。'],
 [2,'回音','把右手回音拆成五个音慢练。左手保持三音一组，不要跟着加速。'],
 [3,'低音引路','先连四个低音，再补每组两个轻和弦，听属七和弦向小和弦解决。'],
 [4,'第一句收尾','放轻内声，留出句尾的呼吸。旋律连到下一句的起音。'],
 [5,'主题变奏','和开头对听。保持左手落点，右手装饰音贴键弹，不要一颗颗加重。'],
 [6,'装饰音','把装饰音前后的骨干音先连好，再把小音符放回拍内。'],
 [7,'颤音与低音','手腕轻转，右手交替。两个相同高音之间先松键，第二次稍响。'],
 [8,'变奏收尾','左手稳定，右手轻轻收尾。对照第 4 小节听旋律的变化。'],
 [9,'对比句','先听低音移动，再分辨大和弦和小和弦的色彩。'],
 [13,'主题回归','复用开头的左手，右手先去掉装饰音练骨架。'],
 [17,'对比再现','把右手快音分组，检查每组结束时与低音的关系。'],
 [21,'再变奏','旋律保持连贯，内声轻一点。每小节听四次低音。'],
 [25,'尾声','听持续低音上方的小和弦如何回到主和弦。'],
 [29,'蓄势','左手保持脉动，旋律逐步推向华彩。'],
 [32,'自由华彩','先用半速分组找换指点，再逐步连起来。这里采用练习时值。'],
 [33,'回到主音','在主和弦上放松，留出最后的余韵。']
]
const pulseLights=Array.from({length:12},(_,i)=>{
 const el=document.createElement('i');el.textContent=i%3?'':1+i/3
 ui.classicPulse.append(el);return el
})
let classicLessons=[],classicStamp=''
function classicPulseAt(row,time){
 if(isMoon())return Math.max(0,Math.min(11,Math.floor((time+.00051-row.at)*moonlight.bpm/20)))
 const i=row.pulse.findLastIndex(s=>s<=time+.0005)
 return i<0?-1:i+(row.firstPulse??0)
}
function classicChordAt(bar,time){
 const row=classicBar(bar)
 const beat=row.chordTimes?row.chordTimes.findLastIndex(at=>at<=time+.0005):Math.floor(classicPulseAt(row,time)/3)
 const raw=isMoon()?(row.changes.findLast(c=>c.at<=time+.00051)??row.changes[0]).name:
  row.chords[Math.max(0,beat)]
 const p=parseChord(raw)
 const name=chordDisplay(p,shiftAt(time)).replaceAll('#','♯').replaceAll('b','♭')
 return {...p,name}
}
function classicHarmony(b){
 const p=classicChordAt(b.bar,b.at)
 b.root=(p.root+shiftAt(b.at)+12)%12
 b.name=p.name;b.suffix=p.suffix;b.degree=roman(b.root,b.suffix,tonicAt(b.at))
 b.source='和声分析'
 const row=classicBar(b.bar),changes=row.changes?.map(c=>c.name)??row.chords
 const names=changes.filter((n,i)=>n!==changes[i-1]).map(n=>chordDisplay(parseChord(n),shiftAt(b.at)).replaceAll('#','♯').replaceAll('b','♭'))
 b.text=names.length>1?names.join(' → ')+'。':isMoon()&&b.degree==='i'?'小调主和弦，听低音怎样落回主音。':functionHint(b)
}
function classicSync(bar){
 const data=classic(),row=classicBar(bar),pulse=classicPulseAt(row,t)
 syncTeacherFrame(data.camera)
 const step=data.steps?Math.max(0,data.steps.findLastIndex(s=>s.at<=t+.0005)):-1
 const group=data.groups?.findLastIndex(at=>at<=t+.0005)
 const chord=classicChordAt(bar,t).name
 const stamp=[data.id,isMoon(),inC,bar,pulse,step,group,chord].join('/')
 if(stamp===classicStamp)return
 classicStamp=stamp
 const section=step>=0?step:classicLessons.findLastIndex(s=>s[0]<=bar)
 ui.classicalPart.selectedIndex=section
 ui.classicalHint.textContent=data.steps?data.steps[step].hint:
  bar>classicLessons.at(-1)[0]&&recording?'下一句的落点，听完余韵再松手。':classicLessons[section][2]
 ui.classicMeter.textContent=isMoon()?'2/2':bar===32?'华彩':data.id==='trill'?'颤音':pulse<0?'弱起':'12/8'
 ui.classicPulse.hidden=!row.pulse?.length&&!data.groups&&!isMoon()
 pulseLights.forEach((el,i)=>el.classList.toggle('on',i===(group??pulse)))
 ui.classicChord.textContent=chord
}
function openClassical(data){
 leaveCourse();stop();red=false;inC=analysisMode=false
 const moon=data===moonlight,source=!!data.steps||data===chopinOpening||data===chopinVariation
 const clipIndex=practiceClips.indexOf(data)
 ui.clipNext.hidden=clipIndex<0||clipIndex===practiceClips.length-1
 ui.clipLoop.hidden=clipIndex<0
 ui.classicalLoop.textContent=data.steps?'循环这一步':'循环本段'
 ui.trillLink.hidden=moon||clipIndex>=0&&data.id!=='trill'
 ui.trillLink.textContent=data.id==='trill'?'听第 7 小节合手':'第 7 小节慢练'
 ui.classicPulse.classList.toggle('counting',!!data.groups)
 ui.classicPulse.setAttribute('aria-label',data.groups?'华彩报数进度':'每组三个音')
 ui.solo.selectedIndex=0;mode.selectedIndex=1
 pulseLights.forEach((el,i)=>{el.textContent=data.groups?i+1:i%3?'':moon?['1','+','2','+'][i/3]:1+i/3})
 ui.moonLayer.hidden=!moon;ui.moonLayer.value='all';ui.chopinEdition.hidden=moon
 if(!moon)ui.chopinEdition.value=Object.keys(chopinVersions).find(k=>chopinVersions[k]===data)
 if(source)selectAudio(true,data.steps?'chopin-'+data.id:data===chopinVariation?'chopin-var':'chopin')
 else{
  setListening(null);recording=false;recordingSong='';keyModules=[];shiftUpTritone=false
  ui.tonic.value=moon?'1':'3';ui.mix.hidden=true;ui.mix.selectedIndex=1
 }
 parts=[{notes:data.notes,classic:data,name:'钢琴双谱表',pedals:data.pedals}]
 track.replaceChildren(new Option('钢琴双谱表','0'))
 ui.song.textContent=moon?'月光奏鸣曲 · 第一乐章':'降 E 大调夜曲 · Op. 9 No. 2'
 ui.status.textContent=moon?'贝多芬 · 升 C 小调 · 69 小节 · 钢琴采样 ♩=54 · 指法与和声为练习建议':
  data.steps?'老师慢练 '+(clipIndex+1)+' / '+practiceClips.length+' · 视频 '+Math.floor(data.offset/60)+':'+String(Math.floor(data.offset%60)).padStart(2,'0')+' · '+(data.twoHands?'双手原声 · 分手为估算':data.counted?'右手原声含老师报数 · 切到谱音可去掉人声':'右手原声 · 和弦参考全谱'):
  source?'肖邦 · 教学视频示范原声 · 含弱起和下一句落点 · 分手音频与踏板为估算':'肖邦 · 34 小节全谱 · 钢琴采样 ♩=66 · 装饰音与华彩为练习弹法'
 if(data.camera)ui.status.textContent+=data.steps?' · 指法据画面推定，踏板据录音估算':' · 第 7 小节指法据画面推定'
 else if(data.steps)ui.status.textContent+=data.twoHands?' · 踏板为估算':' · 指法为建议'
 ui.classicCredit.href=moon?'https://rolls.orchestrion.app/s/beethoven-moonlight-sonata-1/':data.credit.source
 ui.classicCredit.textContent=moon?'Mutopia 276 · CC BY-SA 2.5 ↗':'Mutopia 1590 · CC BY-SA 3.0 ↗'
 ui.classicCredit.title=(moon?data.credit:data.credit.engraving)+' · FretGlass 练习改编'
 classicLessons=(moon?moonLessons:nocturneLessons).filter(([bar])=>!source||bar>=data.first&&bar<data.first+4)
 if(data.steps)ui.classicalPart.replaceChildren(...data.steps.map((step,i)=>new Option((i+1)+' · '+step.title,i)))
 else ui.classicalPart.replaceChildren(...classicLessons.map(([n,title])=>new Option('第 '+n+' 小节 · '+title,n)))
 classicStamp=''
 setup()
}
ui.chopinSong.onclick=()=>openClassical(chopinOpening)
ui.moonSong.onclick=()=>openClassical(moonlight)
ui.chopinEdition.onchange=()=>openClassical(chopinVersions[ui.chopinEdition.value])
ui.classicalPart.onchange=()=>{
 resetLoop()
 const steps=classic().steps,i=ui.classicalPart.selectedIndex
 jump(steps?(i===0?0:steps[i].at):barMap.get(+ui.classicalPart.value).at)
}
function repeatClip(i){
 const clip=classic()
 resetLoop()
 A=i>0?clip.steps[i].at:0
 B=i==null?end:clip.steps[i+1]?.at??end
 ui.a.textContent='A '+A.toFixed(2);ui.b.textContent='B '+B.toFixed(2)
 ui.rangeText.textContent=i==null?'循环整段示范':'循环 · '+clip.steps[i].title
 jump(A)
 if(!playing)play.click()
}
ui.clipLoop.onclick=()=>repeatClip()
ui.clipNext.onclick=()=>openClassical(practiceClips[practiceClips.indexOf(classic())+1])
ui.trillLink.onclick=()=>{
 if(classic().id!=='trill')openClassical(chopinVersions.trill)
 else{openClassical(chopinVariation);jump(barMap.get(7).at)}
}
ui.classicalLoop.onclick=()=>{
 const i=ui.classicalPart.selectedIndex
 if(classic().steps)return repeatClip(i)
 repeatBars(classicLessons[i][0],(classicLessons[i+1]?.[0]??barOrder.at(-1).bar+1)-1)
}
ui.moonLayer.onchange=()=>{
 const at=t,run=playing
 setListening(null);ui.solo.selectedIndex=0
 setup()
 const first=frames.find(f=>f.hit.length)
 jump(Math.max(at,first.at))
 if(run)play.click()
}
window.__fretClassical=()=>classic()&&({
 bar:frames[index].bar,notes:frames.reduce((s,f)=>s+f.hit.length,0),bars:barOrder.length,
 t,end,playing,inC,A,B,heardHand,original:!!original(),source:original()?backing.src:'sample',
 roll:wristRoll(1),handsReady:readyHands,
 contacts:frames[index].ns.filter(n=>n.t<=t&&n.up>t).map(n=>[n.m,n.h,n.finger,n.up,keys[n.m]?.userData.depth,
  readyHands&&n.finger?tips[n.h*5+n.finger-1].distanceTo(keyTarget(n,n.finger-1)):null]),
 hits:frames[index].hit.map(n=>[n.m,n.h,n.finger]),missing:frames.reduce((s,f)=>s+f.hit.filter(n=>!n.finger).length,0)
})

// Piecewise mapping between score seconds and native video frames. Use
// the same anchors both ways, including when stepping backwards while paused.
function teacherMap(c,x,axis){
 const a=c.anchors,i=a.findLastIndex(k=>k[axis]<=x),other=1-axis
 const p=a[Math.max(0,i)],q=a[i+1]
 if(i<0||!q)return p[other]+(x-p[axis])*(axis?1/30:30)
 return p[other]+(x-p[axis])*(q[other]-p[other])/(q[axis]-p[axis])
}
// Keep the reference next to the keyboard. Reuse the live pedal, including
// its voice switch, instead of advancing a separate duplicate timer.
ui.stage.before(ui.frameStudy)
function showFrameStudy(on){
 if(ui.frameStudy.hidden===!on)return
 ui.frameStudy.hidden=!on
 if(on)ui.frameStudy.append(pedalPanel)
 else ui.musicTools.append(pedalPanel)
}
const frameCtx=ui.realHands.getContext('2d')
let frameSheet=null
function frameSheetFor(c,page){
 if(frameSheet?.c===c&&frameSheet.page===page)return frameSheet
 const img=new Image(),sheet={img,c,page,ready:false,last:-1}
 frameSheet=sheet
 frameCtx.clearRect(0,0,336,184)
 if(page+1<Math.ceil(c.count/120)){
  const preload=new Image()
  preload.src='.local-work/chopin/frames-'+c.id+'-'+(page+1)+'.jpg'
  sheet.next=preload
 }
 ui.frameProgress.hidden=false
 img.onload=()=>{
  if(sheet!==frameSheet)return
  sheet.ready=true;ui.frameProgress.hidden=true
  syncTeacherFrame(c)
 }
 img.onerror=()=>{
  if(sheet!==frameSheet)return
  ui.frameProgress.hidden=true
  ui.frameNote.textContent='本机缺少对应的原片画面，仍可使用谱面和虚拟手。'
 }
 img.src='.local-work/chopin/frames-'+c.id+'-'+page+'.jpg'
 return sheet
}
function syncTeacherFrame(c){
 ui.frameToggle.hidden=!c
 ui.frameToggle.disabled=inC
 ui.frameToggle.title=inC?'原片按原调演奏，切回原调查看':'对照原片手型，可暂停逐帧看'
 const hide=!c||inC||ui.frameToggle.getAttribute('aria-pressed')!=='true'
 showFrameStudy(!hide)
 if(hide){frameSheet=null;return}
 const at=teacherMap(c,t,0),i=Math.max(0,Math.min(c.count-1,Math.floor(at+1e-5)))
 const sheet=frameSheetFor(c,Math.floor(i/120))
 const outside=at<0||at>=c.count
 ui.framePrev.disabled=i===0||teacherMap(c,i-1,1)<0
 ui.frameNext.disabled=i===c.count-1||teacherMap(c,i+1,1)>end
 if(sheet.ready&&sheet.last!==i){
  const j=i%120
  frameCtx.drawImage(sheet.img,(j%12)*336,Math.floor(j/12)*184,336,184,0,0,336,184)
  sheet.last=i
 }
 const state=i+'-'+outside+'-'+index+'-'+frames[index].ns.map(n=>+(t<n.up&&t>=n.t)).join('')
 if(sheet.state===state)return
 sheet.state=state
 const s=c.start+i/30
 ui.frameLabel.textContent='原片 · 第 '+c.bar+' 小节'
 ui.frameStamp.textContent=Math.floor(s/60)+':'+(s%60).toFixed(3).padStart(6,'0')+'　30 帧/秒'
 const fingers=frames[index].ns.filter(n=>n.h===1&&n.t<=t&&t<n.up&&n.demoFinger).map(n=>n.finger)
 ui.frameKeys.textContent=outside?'原片范围外':fingers.length?'右手参考指法　'+fingers.join('、'):'右手离键'
 if(!sheet.img.complete||sheet.ready)
  ui.frameNote.textContent=outside?'对照画面停在片段边界。用乐句菜单返回第 '+c.bar+' 小节。':'按亮键逐音对齐。遮挡处指法为推断，踏板根据录音估算，原片未拍到脚。'
}
ui.frameToggle.onclick=()=>{
 const on=ui.frameToggle.getAttribute('aria-pressed')!=='true'
 ui.frameToggle.setAttribute('aria-pressed',String(on))
 const c=classic().camera
 if(on&&frames[index].bar!==c.bar){resetLoop();jump(c.anchors[0][0])}
 syncTeacherFrame(c)
 if(on)ui.frameStudy.scrollIntoView({block:'start'})
}
ui.frameClose.onclick=()=>ui.frameToggle.click()
function stepTeacherFrame(dir){
 const c=classic()?.camera
 if(!c||inC)return
 stop()
 const f=Math.floor(teacherMap(c,t,0)+1e-5)
 const next=Math.max(0,Math.min(c.count-1,f))+dir
 jump(Math.max(0,Math.min(end,teacherMap(c,next,1))))
}
ui.framePrev.onclick=()=>stepTeacherFrame(-1)
ui.frameNext.onclick=()=>stepTeacherFrame(1)
