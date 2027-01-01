const {arrange}=require('./piano_layout.cjs')
module.exports=require('./piano_layout.cjs')

if(require.main===module){
 const path=require('node:path'),fs=require('node:fs')
 for(const arg of process.argv.slice(2)){
  if(!/^[a-z][a-z0-9-]+$/.test(arg))throw Error('Bad song ID')
  const c=arrange(require('./takes/'+arg+'.json'))
  const file=path.join(__dirname,'.local-work',arg,'practice-layout.json')
  const data=JSON.stringify(c)
  fs.mkdirSync(path.dirname(file),{recursive:true})
  if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==data)fs.writeFileSync(file,data)
  console.log(arg,c.take.layout||'reference')
 }
}
