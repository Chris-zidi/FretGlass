// Advertise http://fretglass.local:<port>/ over mDNS so an iPad on the same Wi-Fi needs no IP.
const dgram=require('node:dgram'),os=require('node:os')
const ALIAS='fretglass.local'
const isPrivate=a=>/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)
const isWifi=n=>/wi-?fi|wlan|wireless|无线/i.test(n)
function candidates(){
 const out=[]
 for(const [name,list] of Object.entries(os.networkInterfaces()))for(const n of list||[]){
  if(n.family!=='IPv4'||n.internal||!isPrivate(n.address))continue
  out.push({name,address:n.address})
 }
 return out
}
// Answer with the local address on the same subnet as the asking device; prefer Wi-Fi.
function pick(list,from){
 const subnet=a=>a.split('.').slice(0,3).join('.')
 const same=from?list.filter(c=>subnet(c.address)===subnet(from)):[]
 const pool=same.length?same:list
 return pool.find(c=>isWifi(c.name))||pool[0]
}
module.exports=()=>{
 let lib,mdns,socket
 try{
  lib=require('multicast-dns')
  socket=dgram.createSocket({type:'udp4',reuseAddr:true})
  mdns=lib({socket})
 }catch(e){console.warn('mDNS alias unavailable:',e.message);return null}
 mdns.on('error',e=>console.warn('mDNS alias:',e.message))
 mdns.on('warning',()=>{})
 mdns.on('query',(query,rinfo)=>{
  const asked=query.questions?.some(q=>q.type==='A'&&String(q.name).toLowerCase().replace(/\.$/,'')===ALIAS)
  if(!asked)return
  const target=pick(candidates(),rinfo.address)
  if(!target)return
  try{socket.setMulticastInterface(target.address)}catch{}
  mdns.respond({answers:[{name:ALIAS,type:'A',ttl:120,data:target.address}]})
 })
 return mdns
}
