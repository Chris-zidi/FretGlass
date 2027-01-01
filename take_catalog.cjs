// Public chart metadata only. Media remains under .local-work.
const fs=require('node:fs'),path=require('node:path')
const dir=path.join(__dirname,'takes')
const {arrange}=require('./playable.cjs')
const catalog={}
for(const file of fs.readdirSync(dir).sort()){
 if(!/^[a-z][a-z0-9-]+\.json$/.test(file))continue
 const item=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'))
 if(item.recording+'.json'!==file||!item.take||!item.notes?.length)throw Error('Invalid take '+file)
 for(const url of [item.take.url,item.take.studyUrl]){
  if(url&&!/^https?:\/\//.test(url))throw Error('Invalid credit link '+file)
 }
 if(item.take.original&&!['performance.m4a','piano.mp3'].includes(item.take.original))throw Error('Media type '+file)
 catalog[item.recording]=arrange(item)
}
module.exports=catalog
