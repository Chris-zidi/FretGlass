// Preserve the video transcription. Only change the practice split at two
// audited attacks. A new video/score must not silently reuse these anchors.
const source=require('./first.json')
for(const [at,expected] of [[104.533,'61,68,75'],[192.511,'25,37,49,59,63,66']]){
 if(source.filter(n=>n.t===at).map(n=>n.m).join(',')!==expected)
  throw Error('Recheck First Love hand split at '+at)
}
module.exports=source.filter(n=>!(n.t===192.511&&n.m===25)).map(n=>
 (n.t===104.533&&n.m===61)||(n.t===192.511&&n.m===49)?{...n,h:0}:n)
