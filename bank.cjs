// Extract Piano 1 and Steel-str.Gt from alphaTab's bundled SONiVOX bank.
const fs=require('fs')
const sf=fs.readFileSync('node_modules/@coderline/alphatab/dist/soundfont/sonivox.sf2')
const chunk=name=>{
 const at=sf.indexOf(name)
 if(at<0)throw Error('Missing SF2 chunk '+name)
 return at+8
}
const inst=chunk('inst'),bags=chunk('ibag'),generators=chunk('igen'),headers=chunk('shdr'),pcm=chunk('smpl')
function extract(instrument,expected){
 const index=inst+instrument*22
 const zones=[]
 for(let i=sf.readUInt16LE(index+20);i<sf.readUInt16LE(index+42);i++){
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
 if(zones.length!==expected)throw Error('Unexpected SONiVOX bank '+instrument)
 return JSON.stringify(zones)
}
fs.writeFileSync('piano-bank.json',extract(0,11))
fs.writeFileSync('steel-bank.json',extract(25,5))
