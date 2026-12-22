// Compare two recordings locally, without changing hardware monitoring.
const clips=[]
function measure(buf){
 const sr=buf.sampleRate,x=buf.getChannelData(0),len=Math.min(x.length,sr*29)
 const lo=Math.exp(-2*Math.PI*2200/sr),hi=Math.exp(-2*Math.PI*4200/sr)
 let l=0,h=0,total=0,band=0,peak=0
 for(let i=0;i<len;i++){
  const a=x[i]
  l=lo*l+(1-lo)*a;h=hi*h+(1-hi)*a
  total+=a*a;band+=(h-l)**2;peak=Math.max(peak,Math.abs(a))
 }
 if(!len||total<1e-9)throw Error('没有有效信号')
 return {level:10*Math.log10(total/len),brightness:10*Math.log10((band+1e-12)/total),peak}
}
for(let k of [0,1]){
 const el=$('clip'+k)
 el.onchange=async()=>{
  const file=el.files[0];if(!file)return
  ui.compare.textContent='正在分析 '+file.name;ui.meter.hidden=false
  const context=new AudioContext()
  try{
   const stats=measure(await context.decodeAudioData(await file.arrayBuffer()))
   if(clips[k])URL.revokeObjectURL(clips[k].url)
   clips[k]={...stats,url:URL.createObjectURL(file)}
   $('hear'+k).disabled=false
   ui.compare.textContent='已读取 '+file.name+'，请选择另一段相同乐句'
   if(clips[0]&&clips[1]){
    const [a,b]=clips,delta=b.brightness-a.brightness
    ui.compare.textContent='B 相对 A　平均电平差 '+(b.level-a.level).toFixed(1)+' dB　·　相对亮度差 '+delta.toFixed(1)+' dB　·　'+(Math.abs(delta)<1?'亮度接近，比较尾音延续':delta<0?'B 较暗，先听拨弦是否清晰':'B 较亮，先听高音是否刺耳')
   }
  }catch(e){ui.compare.textContent='读取失败，请选有声音的 WAV 或 MP3'}
  finally{ui.meter.hidden=true;context.close()}
 }
 $('hear'+k).onclick=()=>{
  stop()
  const c=clips[k]
  ui.listen.src=c.url
  ui.listen.volume=10**((Math.min(...clips.filter(Boolean).map(a=>a.level))-c.level)/20)
  ui.listen.play()
 }
}
play.addEventListener('click',()=>ui.listen.pause())

