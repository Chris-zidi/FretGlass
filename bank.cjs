// Extract only the Piano 1 preset from alphaTab's bundled SONiVOX bank.
const fs=require('fs')
const sf=fs.readFileSync('node_modules/@coderline/alphatab/dist/soundfont/sonivox.sf2')
const chunk=name=>{
 const at=sf.indexOf(name)
 if(at<0)throw Error('Missing SF2 chunk '+name)
 return at+8
}
const inst=chunk('inst'),bags=chunk('ibag'),generators=chunk('igen'),headers=chunk('shdr'),pcm=chunk('smpl')
const zones=[]
for(let i=sf.readUInt16LE(inst+20);i<sf.readUInt16LE(inst+42);i++){
 const gen={}
 for(let j=sf.readUInt16LE(bags+i*4);j<sf.readUInt16LE(bags+(i+1)*4);j++){
  const addr=generators+j*4
  gen[sf.readUInt16LE(addr)]=sf.readUInt16LE(addr+2)
 }
 if(gen[53]==null)continue
 const h=headers+46*gen[53],read=k=>sf.readUInt32LE(h+k)
 const lo=read(20),hi=read(24)
 zones.push({min:gen[43]&255,max:gen[43]>>8,rate:read(36),root:sf[h+40],cents:sf.readInt8(h+41),
  start:read(28)-lo,end:read(32)-lo,pcm:sf.subarray(pcm+lo*2,pcm+hi*2).toString('base64')})
}
if(zones.length!==11)throw Error('Unexpected Piano 1 bank')
fs.writeFileSync('piano-bank.json',JSON.stringify(zones))
