import litKeys from './course-notes.json'
let teaching=false,courseStart=0
const lessonChart='G D/F♯ Em7 Em7/D Cmaj7 C/D G G Em7 D C D Em7 Bm7 Cadd9 Cadd9 G D/F♯ Em7 Em7/D Cmaj7 C/D G D/F♯ Em7 Em7/D Cmaj7 C/D G G'.split(' ')
const shapes={G:[43,59,62,67],'D/F♯':[42,62,66,69],Em7:[40,59,62,67],'Em7/D':[38,59,62,67],Cmaj7:[36,59,64,67],'C/D':[38,60,64,67],D:[38,62,66,69],C:[36,60,64,67],Bm7:[35,62,66,69],Cadd9:[36,60,62,67],'C/G':[43,60,64,67]}
function leaveCourse(){
 if(teaching||ensemble){if(typeof strResetTabs==='function')strResetTabs();ensemble=null;ui.band.hidden=true;teaching=false;ui.course.hidden=true;ui.tonic.disabled=false;ui.tonic.value='0'}
}
function courseName(i,j=0){return j>=6&&i===6?'C/G':j>=6&&i===7?'D/F♯':lessonChart[i]}
function chordLabel(name){
 return name.split('/').map(x=>names[(names.indexOf(x[0]+(x[1]==='♯'?'♯':''))+shift())%12]+x.slice(x[1]==='♯'?2:1)).join('/')
}
function courseHarmony(b){
 const i=courseStart+b.bar-1,name=courseName(i),suffix=name.split('/')[0].slice(1)
 const root=(names.indexOf(name[0])+shift())%12
 Object.assign(b,{name:chordLabel(name)+(name!==courseName(i,6)?' → '+chordLabel(courseName(i,6)):''),root,suffix,degree:roman(root,suffix),source:'教学板书',text:'听低音与上方和弦的关系'})
}
function syncCourse(){
 const tick=Math.floor(t/.325+1e-6),i=courseStart+Math.floor(tick/8),j=tick%8
 const name=courseName(Math.min(i,29),j)
 const label=chordLabel(name)+'　'+['1','&','2','&','3','&','4','&'].map((x,k)=>k===j?'['+x+']':x).join(' ')
 if(ui.pulse.textContent!==label)ui.pulse.textContent=label
}
function startCourse(){
 leaveCourse()
 stop();setListening(null);red=recording=inC=analysisMode=false
 teaching=true;ui.course.hidden=false;ui.tonic.value='7';ui.tonic.disabled=true;ui.mix.hidden=true
 ui.solo.selectedIndex=0;mode.selectedIndex=1
 const section=ui.sectionPick.selectedIndex,level=ui.pattern.selectedIndex
 const [start,limit,talk,demo]=[[0,8,55,150],[8,16,201,264],[16,30,292,356],[0,30,55,366]][section]
 courseStart=start
 const url='https://www.bilibili.com/video/BV1LL4y1T7xn/?t='
 ui.teacher.href=url+talk;ui.exampleLink.href=url+demo
 ui.taskHint.textContent=['每小节第 1 拍，左手低音与右手和弦一起落下。','左手第 1 拍弹低音，第 2 拍和第 3 拍后半弹高八度。','右手弹第 1 拍、第 2 拍后半和第 4 拍，左手保持上一步。','按视频亮键量化。先单手听，再合手，难点循环一小节。'][level]
 const notes=[]
 function add(i,j,m,d,h){
  const t=((i-start)*8+j)*.325
  notes.push({m,h,t,e:t+d*.325,beats:d/2,bar:i-start+1,vel:75})
 }
 if(level===3){
  for(const [i,j,m,d] of litKeys)if(i>=start&&i<limit)add(i,j,m,d,+(m>=59))
 }else for(let i=start;i<limit;i++){
  const bass=shapes[courseName(i)][0]
  add(i,0,bass,level?2:8,0)
  if(level){add(i,2,bass+12,3,0);add(i,5,bass+12,3,0)}
  for(const j of level===2?[0,3,6]:[0]){
   if(j===6&&i===7)add(i,j,42,2,0)
   for(const m of shapes[courseName(i,j)].slice(1))add(i,j,m,level===2?(j===6?2:3):8,1)
  }
 }
 parts=[{notes:notes.sort((a,b)=>a.t-b.t),name:'双谱表'}]
 track.replaceChildren(new Option('双谱表','0'))
 ui.song.textContent='First Love · '+ui.sectionPick.selectedOptions[0].text
 ui.status.textContent='教学练习谱 · 钢琴采样 · 前三步为简化练习，亮键谱按八分音符量化，分手与指法为估计'
 setup()
}
ui.firstLove.onclick=ui.sectionPick.onchange=ui.pattern.onchange=startCourse
