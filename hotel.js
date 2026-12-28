// Timing overlay for this particular 04:18.800 cut. Keep v2 unchanged for comparison.
import hotelReview from './hotel-review.json'
import videoChart from './hotel-video.json'
let videoSolo=false,hotelPickup=.30,hotelStarts=hotelReview.starts
const hotelCue=()=>videoSolo?videoChart.notes[0].t-.12:hotelPickup
const hotelDuration=()=>videoSolo?videoChart.duration:hotelReview.duration
const hotelAudioFile=()=>videoSolo?'.local-work/hotel/bv-solo.mp3':ui.mix.selectedIndex===2?'hotel-lead.mp3':'hotel.mp3'
const hotelBar=sec=>Math.max(0,hotelStarts.findLastIndex(at=>at<=sec))
const studioMarkers=hotelStarts.map((at,i)=>{
 const {name}=hotelLeadData.chords[i]
 const degree=['i','V','♭VII','IV','♭VI','♭III','iv','V'][i%8]
 return {at,name,written:name,caption:'第 '+(i+1)+' 小节 · '+degree}
})
// Use the tab's relative major (1=D). These are inferred backing changes,
// never a second melodic part. Bar 1 contains three beats before the pickup.
const videoMarkers=videoChart.starts.map((at,i)=>{
 const j=(i+7)%8
 const name=['Bm','F♯','A','E','G','D','Em','F♯'][j]
 const degree=['vi · 6级','III · 3级','V · 5级','II · 2级','IV · 4级','I · 1级','ii · 2级','III · 3级'][j]
 return {at,name,caption:'第 '+(i+1)+' 小节 · '+degree}
})
let hotelMarkers=studioMarkers
function useHotelEdition(video){
 videoSolo=video
 hotelMarkers=video?videoMarkers:studioMarkers
 hotelStarts=video?videoChart.starts:hotelReview.starts
 hotelPickup=video?hotelStarts[0]:.30
 hotelSections=video?[0,9,17,25]:[0,8,16,24]
 ui.hotelEdition.value=video?'video':'studio'
 const labels=video?['起句','推揉','高把位','分解']:['起句','回应','对答','双吉他']
 Array.from(ui.hotelSections.children).forEach((btn,i)=>{
  const range=document.createElement('small')
  const pad=n=>String(n).padStart(2,'0')
  range.textContent=pad(hotelSections[i]+1)+'–'+pad(hotelSections[i+1]??hotelStarts.length)
  btn.replaceChildren(labels[i]+' ',range)
 })
 ui.bendGauge.hidden=!video
 ui.hotelVoices.hidden=ui.hotelKey.hidden=video
}
function hotelNotes(){
 if(videoSolo)return videoChart.notes.map((n,i,all)=>all[i-1]?.t===n.t?{...n,midiChannel:1}:{...n})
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
  // Bar 1-24 gap fill: onset-driven audit (verify_flags.py, odd-harmonic salience,
  // octave-resolved, bend-aware coverage, peaks.py spot-verified). High voice = lead,
  // low voice = second guitar harmony.
    {m:62,s:2,f:3,t:3.47,e:3.75,kind:'和声',voice:1,review:true},
  {m:58,s:3,f:3,t:4.33,e:4.96,kind:'和声',voice:1,review:true},
  {m:57,s:3,f:2,t:5.52,e:5.94,kind:'和声',voice:1,review:true},
  {m:59,s:2,f:0,t:8.425,e:8.705,kind:'和声',voice:1,review:true},
  {m:57,s:3,f:2,t:10.14,e:10.42,kind:'和声',voice:1,review:true},
  {m:50,s:4,f:0,t:17.29,e:17.57,kind:'和声',voice:1,review:true},
  {m:50,s:4,f:0,t:17.815,e:18.095,kind:'和声',voice:1,review:true},
  {m:62,s:2,f:3,t:18.445,e:18.725,kind:'和声',voice:1,review:true},
  {m:50,s:4,f:0,t:33.72,e:34.0,kind:'和声',voice:1,review:true},
  {m:55,s:3,f:0,t:40.485,e:40.765,kind:'和声',voice:1,review:true},
  {m:50,s:4,f:0,t:43.2,e:43.48,kind:'和声',voice:1,review:true},
  {m:57,s:3,f:2,t:45.72,e:46.0,kind:'和声',voice:1,review:true},
  {m:59,s:2,f:0,t:53.69,e:53.97,kind:'和声',voice:1,review:true},
  {m:57,s:3,f:2,t:66.55,e:66.83,kind:'和声',voice:1,review:true},
  {m:62,s:2,f:3,t:66.97,e:67.25,kind:'和声',voice:1,review:true},
  {m:62,s:2,f:3,t:67.565,e:67.845,kind:'和声',voice:1,review:true},
  {m:54,s:4,f:4,t:68.125,e:68.405,kind:'和声',voice:1,review:true},
  {m:50,s:4,f:0,t:68.51,e:68.79,kind:'和声',voice:1,review:true},
  {m:52,s:4,f:2,t:68.685,e:69.105,kind:'和声',voice:1,review:true},
  {m:54,s:4,f:4,t:68.965,e:69.245,kind:'和声',voice:1,review:true},
  {m:50,s:4,f:0,t:69.21,e:69.665,kind:'和声',voice:1,review:true},
  {m:62,s:2,f:3,t:71.555,e:71.835,kind:'和声',voice:1,review:true},
  {m:64,s:1,f:0,t:2.735,e:3.54,voice:0,review:true},
  {m:64,s:1,f:0,t:3.68,e:3.96,voice:0,review:true},
  {m:70,s:1,f:6,t:6.01,e:6.29,voice:0,review:true},
  {m:68,s:1,f:4,t:6.85,e:7.13,voice:0,review:true},
  {m:64,s:1,f:0,t:7.69,e:7.97,voice:0,review:true},
  {m:71,s:1,f:7,t:8.915,e:9.195,voice:0,review:true},
  {m:66,s:1,f:2,t:9.545,e:9.825,voice:0,review:true},
  {m:69,s:1,f:5,t:11.545,e:11.825,voice:0,review:true},
  {m:68,s:1,f:4,t:12.56,e:13.19,voice:0,review:true},
  {m:76,s:1,f:12,t:14.12,e:14.54,voice:0,review:true},
  {m:76,s:1,f:12,t:14.785,e:15.065,voice:0,review:true},
  {m:74,s:1,f:10,t:17.64,e:17.92,voice:0,review:true},
  {m:78,s:1,f:14,t:17.815,e:18.095,voice:0,review:true},
  {m:66,s:1,f:2,t:17.99,e:18.27,voice:0,review:true},
  {m:64,s:1,f:0,t:20.75,e:21.03,voice:0,review:true},
  {m:66,s:1,f:2,t:22.29,e:22.57,voice:0,review:true},
  {m:69,s:1,f:5,t:24.12,e:24.4,voice:0,review:true},
  {m:78,s:1,f:14,t:24.575,e:24.855,voice:0,review:true},
  {m:66,s:1,f:2,t:24.925,e:25.205,voice:0,review:true},
  {m:64,s:1,f:0,t:25.31,e:25.59,voice:0,review:true},
  {m:69,s:1,f:5,t:27.365,e:27.645,voice:0,review:true},
  {m:71,s:1,f:7,t:27.96,e:28.24,voice:0,review:true},
  {m:78,s:1,f:14,t:28.59,e:28.87,voice:0,review:true},
  {m:71,s:1,f:7,t:35.89,e:36.17,voice:0,review:true},
  {m:69,s:1,f:5,t:36.71,e:36.99,voice:0,review:true},
  {m:78,s:1,f:14,t:41.71,e:41.99,voice:0,review:true},
  {m:78,s:1,f:14,t:43.2,e:43.48,voice:0,review:true},
  {m:79,s:1,f:15,t:43.375,e:43.655,voice:0,review:true},
  {m:80,s:1,f:16,t:43.55,e:43.83,voice:0,review:true},
  {m:81,s:1,f:17,t:43.76,e:44.04,voice:0,review:true},
  {m:76,s:1,f:12,t:44.46,e:44.74,voice:0,review:true},
  {m:78,s:1,f:14,t:48.045,e:48.325,voice:0,review:true},
  {m:78,s:1,f:14,t:48.5,e:48.78,voice:0,review:true},
  {m:76,s:1,f:12,t:49.2,e:49.48,voice:0,review:true},
  {m:78,s:1,f:14,t:50.98,e:51.26,voice:0,review:true},
  {m:77,s:1,f:13,t:51.12,e:51.4,voice:0,review:true},
  {m:78,s:1,f:14,t:51.61,e:51.89,voice:0,review:true},
  {m:78,s:1,f:14,t:52.065,e:52.345,voice:0,review:true},
  {m:73,s:1,f:9,t:52.205,e:52.485,voice:0,review:true},
  {m:74,s:1,f:10,t:61.94,e:62.22,voice:0,review:true},
  {m:78,s:1,f:14,t:63.785,e:64.065,voice:0,review:true},
  {m:71,s:1,f:7,t:65.92,e:66.2,voice:0,review:true},
  {m:66,s:1,f:2,t:66.13,e:66.41,voice:0,review:true},
  {m:76,s:1,f:12,t:66.55,e:66.83,voice:0,review:true},
  {m:71,s:1,f:7,t:66.725,e:67.005,voice:0,review:true},
  {m:64,s:1,f:0,t:67.11,e:67.39,voice:0,review:true},
  {m:69,s:1,f:5,t:68.51,e:68.79,voice:0,review:true},
  {m:71,s:1,f:7,t:69.525,e:69.805,voice:0,review:true},
  {m:66,s:1,f:2,t:69.7,e:69.98,voice:0,review:true},
  {m:69,s:1,f:5,t:69.98,e:70.26,voice:0,review:true},
  {m:65,s:1,f:1,t:70.54,e:70.82,voice:0,review:true},
  {m:64,s:1,f:0,t:72.79,e:74.085,voice:0,review:true},
  {m:69,s:1,f:5,t:74.12,e:74.855,voice:0,review:true},
  {m:71,s:1,f:7,t:74.925,e:75.485,voice:0,review:true},
  {m:66,s:1,f:2,t:75.855,e:76.485,voice:0,review:true},
  {m:71,s:1,f:7,t:77.5,e:78.13,voice:0,review:true},
  {m:73,s:1,f:9,t:78.165,e:78.585,voice:0,review:true},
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
window.__hotelRows=()=>hotelNotes().map(r=>({m:r.m,s:r.s,f:r.f,t:r.t,e:r.e,kind:r.kind||'',bar:r.bar,voice:r.voice,bend:r.bend,slide:r.slide})) // audit dump
let hotelVoice=-1
function hotelAudible(n){return !hotel||hotelVoice<0||n.voice==null||hotelVoice===n.voice}
let hotelSections=[0,8,16,24]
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
 if(videoSolo)return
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
 btn.onclick=()=>{resetLoop();jump(i===0?hotelCue():hotelStarts[hotelSections[i]])}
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
 if(videoSolo){
  const tips={
   0:'先数三拍，第四拍沿 3 弦滑到 11 品，再在 2 弦击出 12 品。',
   1:'2 弦 12 品，先听 6，再推高三个半音到高音 1，稳住后回落到 6。',
   2:'三连音只拨一次，击到 7 品再勾回 4 品。长音推半音，再轻揉。',
   3:'两组相近的短句，3 弦 7 品只轻推一点，留意第二次的落音。',
   4:'推住 2 弦时让 1 弦发声。回到 2 弦时从推高的位置松回。',
   9:'听到两个音时，同时按住 1、2 弦 7 品。一个人就能弹出这个双音。',
   10:'3 弦 9 品先推高全音，在高处揉弦，回到原音后沿同一根弦上滑。',
   17:'闷扫后，1 弦 17 品从 5 推到 6，保持推力，再轻轻揉动。',
   18:'滑到 3 弦 15 品再揉，不要把每次音高起伏都弹成新的一音。',
   19:'连续推弦逐次收小幅度。先放慢练每个落点，再连起来。',
   21:'听清弱起，再跟随滑音。问号标出的轻音可以单独循环核听。',
   41:'最后两根弦一起响，等余音收干净。'
  }
  return tips[j]??(j>=25?'分组练习高音勾弦与跨弦。保持四拍，换把时沿同一弦滑向下一个落点。':'先按原品位起音。金点沿弦移动表示滑弦，弦线弯曲表示推弦或揉弦。')
 }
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
