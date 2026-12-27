// Timing overlay for this particular 04:18.800 cut. Keep v2 unchanged for comparison.
import hotelReview from './hotel-review.json'
const hotelStarts=hotelReview.starts
const hotelBar=sec=>Math.max(0,hotelStarts.findLastIndex(at=>at<=sec))
const hotelMarkers=hotelStarts.map((at,i)=>{
 const {name}=hotelLeadData.chords[i]
 const degree=['i','V','♭VII','IV','♭VI','♭III','iv','V'][i%8]
 return {at,name,written:name,caption:'第 '+(i+1)+' 小节 · '+degree}
})
function hotelNotes(){
 const rows=hotelLeadData.rows.filter(({t})=>t<hotelStarts[24]&&
  !(t>=30.22&&t<33.97)&&!(t>=55.94&&t<60.05)&&t!==53.197).map(r=>{
   // Two contradictory unisons 8 ms before a bent pair in v2. Keep one
   // tentative gesture, not four attacks on the same two strings.
   if(r.t===53.205)return {...r,e:53.85,review:true}
   return {...r}
  })
 rows.push(
  // Opening pickup (peaks.py .30/.42/.48/.54/.66/.102 frames): the recording
  // ascends on the 2nd string 2-7-10-12 before the notated 15th-fret D5.
  // 0.15-0.30s is slide scrape left un-notated.
  {t:0.30,e:0.50,s:2,f:2,m:61,kind:'上滑',slide:[[0,0],[0.8,3],[1,5]],review:true},
  {t:0.50,e:0.62,s:2,f:7,m:66,review:true},
  {t:0.62,e:1.02,s:2,f:10,m:69,review:true},
  {t:1.02,e:1.265,s:2,f:12,m:71,kind:'上滑',slide:[[0,0],[0.6,0],[1,3]],review:true},
  {t:30.302,e:31.86,s:3,f:9,m:64,kind:'全音推弦',bend:[
   [0,0],[.031,0],[.117,1],[.204,1.9],[.288,2.3],[.377,2.1],
   [.461,1.5],[.551,2.6],[.634,2.6],[.724,1.9],[.897,2.1],[1,2]]},
  {t:33.47,e:33.94,s:2,f:10,m:69},
  {t:55.949,e:56.17,s:4,f:8,m:58},
  {t:56.18,e:59.25,s:2,f:11,m:70,kind:'揉弦',bend:Array.from({length:37},(_,k)=>[k/36,.105*Math.sin(k*2.8)])},
  {t:59.50,e:60.03,s:1,f:14,m:78,review:true})
 rows.sort((a,b)=>a.t-b.t)
 // End the previous group at the next distinct attack, never its own partner.
 let next=hotelStarts[24]
 for(let i=rows.length-1;i>=0;i--){
  const n=rows[i]
  if(rows[i+1]&&rows[i+1].t>n.t)next=rows[i+1].t
  n.e=Math.min(n.e,next)
  // An early double stop may have a bend on just one string. Give its
  // partner a separate MIDI channel without claiming a second lead part.
  if(rows[i-1]?.t===n.t)n.midiChannel=1
  n.bar=hotelBar(n.t)+1
 }
 return rows.concat(hotelReview.duet)
}

window.__hotelOpen=()=>hotelNotes().filter(r=>r.t<1.4).map(r=>[r.m,r.s,r.f,r.t,r.e,r.kind||''])
let hotelVoice=-1
function hotelAudible(n){return !hotel||hotelVoice<0||n.voice==null||hotelVoice===n.voice}
const hotelSections=[0,8,16,24]
function hotelSection(j){return hotelSections.findLastIndex(i=>i<=j)}
function hotelControls(){
 ui.hotelTools.hidden=!hotel
 document.body.classList.toggle('hotel',hotel)
 if(hotel)ui.mix.hidden=false
 hotelVoice=-1
 if(hotel)paintHotelVoice()
}
function paintHotelVoice(){
 for(const btn of ui.hotelVoices.children)
  btn.setAttribute('aria-pressed',String(+btn.dataset.voice===hotelVoice))
 old=''
}
function selectHotelVoice(voice){
 // Single parts are score playback. The recording always contains both guitars.
 if(voice>=0){
  backing.pause()
  ui.mix.selectedIndex=1
 }
 hotelVoice=voice
 paintHotelVoice()
 jump(voice>=0&&(t<hotelStarts[24]||t>=end)?hotelStarts[24]:t)
}
for(const btn of ui.hotelVoices.children)btn.onclick=()=>selectHotelVoice(+btn.dataset.voice)
for(const [i,btn] of Array.from(ui.hotelSections.children).entries()){
 btn.onclick=()=>{resetLoop();jump(hotelStarts[hotelSections[i]])}
}
ui.hotelHalf.onclick=()=>{ui.speed.value=.5;changeRate(0)}
ui.hotelLoop.onclick=()=>{
 const j=hotelBar(t)
 resetLoop();A=hotelStarts[j];B=hotelStarts[j+1]??end
 ui.a.textContent='A '+A.toFixed(2);ui.b.textContent='B '+B.toFixed(2)
 jump(A)
 if(!playing)ui.play.click()
}
function hotelPosition(j){
 const section=hotelSection(j)
 for(const [i,btn] of Array.from(ui.hotelSections.children).entries())
  btn.setAttribute('aria-pressed',String(section===i))
 ui.pos.textContent='第 '+(j+1)+' 小节　'+(index+1)+' / '+frames.length
}
function hotelHint(j){
 if(j===9)return '3 弦 9 品只拨一次，从 4 推到 5，稳住目标音。'
 if(j===17)return '2 弦 11 品保持近三秒。轻揉导音 7，先别急着换弦。'
 if(j>=24)return '每拍四音，三个一组。手上重音错开，脚下四拍不变。'
 return ['先唱出乐句的落音，注意每次推弦后在哪一拍收音。','留意回答句的起拍。先跟低音换和弦，再把旋律放回去。','先分清长音和再次拨弦，听清两把吉他的交接。'][hotelSection(j)]
}
function drawHotelBars(g,x,w,h){
 g.save();g.textAlign='left'
 for(const [j,{at,name}] of hotelMarkers.entries()){
  const b=hotelStarts[j+1]??end
  if(x(b)<0||x(at)>w)continue
  for(let beat=0;beat<4;beat++){
   const px=x(at+(b-at)*beat/4)
   g.fillStyle=beat?'#294346':'#61ddc9aa'
   g.fillRect(px,22,beat?1:2,h-23)
   g.fillStyle=beat?'#87a7ab':shade
   g.fillText(beat?String(beat+1):'第 '+(j+1)+' 小节  '+name,px+6,16)
  }
 }
 g.restore()
}
