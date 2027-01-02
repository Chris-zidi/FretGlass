// Run from any folder. No downloads, server restarts, builds or changes to Git.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process')
const {createHash}=require('node:crypto')
process.chdir(__dirname)
const site='http://127.0.0.1:48631/'
const log='.local-work/handoff-checks.json'
const checks=['bandcheck','firstcheck','forestcheck','classicalcheck','livecheck','gesturecheck','ipadcheck','guitarcheck','hotelcheck','hotelvideocheck','midicheck','procheck','cursorcheck','luftcheck','gripcheck','outsidecheck','pianocentercheck','colorcheck','takecheck','simplecheck','expressioncheck','expressionhear']
const git=(...args)=>spawnSync('git',args,{encoding:'utf8'}).stdout.trim()
const bundles={'player.js':'player.portable.js','':'index.html','stage.css':'stage.css','touch.css':'touch.css','luft_views.css':'luft_views.css'}
const stems=['left','right','low','high'].flatMap(h=>['','-clean','-c','-clean-c'].map(s=>h+s+'.mp3'))
const local={
 luft:['mix.mp3','piano.mp3','piano-c.mp3','guitar.mp3','drums.mp3','bass.mp3','other.mp3'],
 lilac:['analysis.json','mix.mp3','piano.mp3','guitar.mp3','other.mp3'],
 first:['piano.mp3','piano-c.mp3'],
 chopin:['piano.mp3','piano-c.mp3'],'chopin-var':['piano.mp3','piano-c.mp3'],
 forest:['piano.mp3','piano-c.mp3','backing.mp3','backing-c.mp3']
}
const run=process.argv.includes('--test')
async function main(){
 console.log(__dirname,'\n'+git('status','-sb'),'\n'+git('log','-1','--oneline'))
 const digest=createHash('sha256')
 for(const [url,file] of Object.entries(bundles)){
  const r=await fetch(site+url,{signal:AbortSignal.timeout(6000)})
  const bytes=fs.readFileSync(file)
  if(!r.ok||!Buffer.from(await r.arrayBuffer()).equals(bytes))throw Error(file+' 与当前入口不同，先核对 48631 进程和工作目录')
  digest.update(bytes)
 }
 console.log('入口与磁盘一致',site)
 for(const [id,item] of Object.entries(require('./take_catalog.cjs')))local[id]=[item.take.original||'piano.mp3','piano-c.mp3']
 const missing=[]
 let count=0
 const media=['hotel.mp3','hotel-lead.mp3','.local-work/hotel/bv-solo.mp3','piano-pro-bank.json']
 for(const song of ['moonlight','chopin-full','bach','genshin','date'])local[song]=local.chopin
 media.push('.local-work/date/isolated.mp3')
 for(const voice of ['melody','arp','bass'])for(const key of ['','-c'])media.push('.local-work/moonlight/'+voice+key+'.mp3')
 for(const {camera:c} of [require('./chopin-var.json'),...require('./chopin-lessons.json')]){
  if(c)for(let i=0;i<Math.ceil(c.count/120);i++)media.push('.local-work/chopin/frames-'+c.id+'-'+i+'.jpg')
 }
 for(const {id,twoHands} of require('./chopin-lessons.json')){
  const song='chopin-'+id
  if(twoHands)local[song]=local.chopin
  else media.push(...local.chopin.map(file=>'.local-work/'+song+'/'+file))
 }
 for(const [song,files] of Object.entries(local)){
  media.push(...files.map(n=>'.local-work/'+song+'/'+n),...stems.map(n=>'.local-work/hands/'+song+'/'+n))
 }
 for(const file of media){
   const res=await fetch(site+file,{headers:{Range:'bytes=0-31'},signal:AbortSignal.timeout(5000)})
   if(res.status!==206||(await res.arrayBuffer()).byteLength!==32){missing.push(file);continue}
   const stat=fs.statSync(file)
   digest.update(file+':'+stat.size+':'+stat.mtimeMs)
   count++
 }
 if(missing.length)throw Error('音频或接口缺少 '+missing.join('、')+'。先检查 .local-work 和 server.cjs 白名单。')
 console.log(count+' 个音频与数据文件可读取，未在本步试听')
 for(const name of checks)digest.update(fs.readFileSync(name+'.cjs'))
 const key=digest.digest('hex')
 let previous
 if(fs.existsSync(log))previous=JSON.parse(fs.readFileSync(log,'utf8'))
 if(previous?.key===key){
  console.log('此版本上次检查记录',previous.time,previous.results)
  if(previous.current)console.log('当前或上次停留的步骤，若已中断可单跑 node '+previous.current+'.cjs')
 }else console.log('此页面或本地音轨尚无匹配的验收记录')
 if(!run){console.log('完整浏览器验证请执行 node handoff.cjs --test');return}
 const report={key,time:new Date().toISOString(),current:'',results:{}}
 const save=()=>{
  const tmp=log+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify(report,null,2))
  fs.renameSync(tmp,log)
 }
 for(const [i,name] of checks.entries()){
  report.current=name;save()
  console.log('['+(i+1)+'/'+checks.length+'] '+name)
  const r=spawnSync(process.execPath,[name+'.cjs'],{stdio:'inherit',timeout:name==='livecheck'?300000:150000,windowsHide:true,env:{...process.env,FRET_URL:site}})
  if(r.status!==0)throw Error(name+' 未通过，请单独跑 node '+name+'.cjs')
  report.results[name]='OK';report.current='';save()
 }
 console.log(checks.length+'/'+checks.length+' 浏览器回归通过，记录在 '+path.resolve(log))
}
main().catch(e=>{console.error(e.message);if(e.cause)console.error(e.cause.message);process.exitCode=1})
