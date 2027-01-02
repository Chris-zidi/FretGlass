const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const types={'index.html':'text/html; charset=utf-8','player.js':'text/javascript; charset=utf-8','stage.css':'text/css; charset=utf-8','touch.css':'text/css; charset=utf-8','red-swan.mp3':'audio/mpeg','lead.mp3':'audio/mpeg','hotel.mp3':'audio/mpeg','hotel-lead.mp3':'audio/mpeg','.local-work/piano.mp3':'audio/mpeg','.local-work/piano-c.mp3':'audio/mpeg','node_modules/@coderline/alphatab/dist/font/Bravura.woff2':'font/woff2','piano-pro-bank.json':'application/json','knowledge.json':'application/json'}
types['.local-work/hotel/bv-solo.mp3']='audio/mpeg'
for(const file of ['mix.mp3','piano.mp3','other.mp3','guitar.mp3','analysis.json','Piano.mid','strings.json']){
 types['.local-work/lilac/'+file]=file.endsWith('.mp3')?'audio/mpeg':file.endsWith('.mid')?'audio/midi':'application/json'
}
for(const file of ['piano.mp3','piano-c.mp3'])types['.local-work/first/'+file]='audio/mpeg'
for(const file of ['piano.mp3','piano-c.mp3','backing.mp3','backing-c.mp3'])types['.local-work/forest/'+file]='audio/mpeg'
const nocturneClips=require('./chopin-lessons.json')
// Only the cropped comparison sheets are available, never the source videos.
for(const {camera:c} of [require('./chopin-var.json'),...nocturneClips]){
 if(c)for(let i=0;i<Math.ceil(c.count/120);i++)types[`.local-work/chopin/frames-${c.id}-${i}.jpg`]='image/jpeg'
}
types['.local-work/date/isolated.mp3']='audio/mpeg'
types['luft_views.css']='text/css; charset=utf-8'
for(const part of ['mix','piano','piano-c','guitar','drums','bass','other'])types['.local-work/luft/'+part+'.mp3']='audio/mpeg'
const recordings=['chopin','chopin-var','chopin-full','moonlight','bach','genshin','date']
for(const part of ['melody','arp','bass'])for(const key of ['','-c'])types['.local-work/moonlight/'+part+key+'.mp3']='audio/mpeg'
for(const song of [...recordings,...nocturneClips.map(c=>'chopin-'+c.id)])for(const file of ['piano.mp3','piano-c.mp3'])types['.local-work/'+song+'/'+file]='audio/mpeg'
for(const song of ['small','lilac','first','forest','luft',...recordings,...nocturneClips.filter(c=>c.twoHands).map(c=>'chopin-'+c.id)])for(const hand of ['left','right','low','high'])for(const key of ['','-c','-clean','-clean-c']){
 types[`.local-work/hands/${song}/${hand}${key}.mp3`]='audio/mpeg'
}
const port=Number(process.env.PORT)||48631
// LAN binding lets an iPad on the same Wi-Fi open http://<computer-ip>:48631/.
const host=process.env.HOST||'0.0.0.0'
const app=http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 const fail=code=>{res.writeHead(code);res.end()}
 if(!['GET','HEAD'].includes(req.method))return fail(405)
 const name=req.url.split('?')[0].slice(1)||'index.html'
 if(!Object.hasOwn(types,name)){
  // Only a published chart can enable its own fixed set of local practice tracks.
  const hit=/^\.local-work\/(?:hands\/([a-z][a-z0-9-]+)\/(?:left|right|low|high)(?:-clean)?(?:-c)?\.mp3|([a-z][a-z0-9-]+)\/(?:piano(?:-c)?\.mp3|performance\.m4a))$/.exec(name)
  if(!hit||!fs.existsSync(path.join(__dirname,'takes',(hit[1]||hit[2])+'.json')))return fail(404)
 }
 const file=path.join(__dirname,name==="player.js"?"player.portable.js":name)
 fs.stat(file,(err,stat)=>{
  if(err)return fail(404)
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const start=range?Number(range[1]):0,end=Math.min(stat.size-1,range?.[2]?Number(range[2]):stat.size-1)
  if(start>end)return fail(416)
  res.setHeader('Content-Type',types[name]||(name.endsWith('.m4a')?'audio/mp4':'audio/mpeg'))
  res.setHeader('Accept-Ranges','bytes')
  res.setHeader('Content-Length',end-start+1)
  if(range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+stat.size)
  res.writeHead(range?206:200)
  if(req.method==='HEAD')return res.end()
  const stream=fs.createReadStream(file,{start,end})
  res.on('close',()=>stream.destroy())
  stream.on('error',()=>res.destroy()).pipe(res)
 })
}).listen(port,host)

const url=`http://127.0.0.1:${port}/`
function lanURLs(){
 const seen=new Set()
 return Object.values(os.networkInterfaces()).flat()
  .filter(n=>n&&n.family==='IPv4'&&!n.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
  .filter(n=>!seen.has(n.address)&&seen.add(n.address))
  .map(n=>`http://${n.address}:${port}/`)
}
function openPage(){
 console.log('FretGlass '+url)
 console.log('iPad 域名   http://fretglass.local:'+port+'/   (同一 Wi-Fi / 局域网，Bonjour mDNS)')
 for(const lan of lanURLs())console.log('iPad 直连   '+lan)
 if(process.argv.includes('--open'))require('node:child_process').execFile('C:/Program Files/Google/Chrome/Application/chrome.exe',[url],err=>{if(err)console.error(err.message)})
}
app.once('listening',()=>{openPage();require('./mdns-alias.cjs')()})
app.once('error',err=>{
 if(err.code!=='EADDRINUSE')throw err
 http.get(url,res=>{
  let html=''
  res.on('data',chunk=>html+=chunk)
  res.on('end',()=>{if(html.includes('FretGlass'))openPage();else console.error('Port in use')})
 }).on('error',console.error)
})
