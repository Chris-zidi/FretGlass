// Salamander 采样音色回归：懒加载解码完成、谱音对照播放时用 48kHz Salamander buffer
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 const p=await b.newPage({viewport:{width:1440,height:1000}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:48631/')
 await p.waitForTimeout(400)
 // 音色库懒加载就绪（fetch 完成）
 await p.waitForFunction(()=>window.__pianoPro&&window.__pianoPro(),null,{timeout:15000})
 console.log('pro bank fetched:',JSON.stringify(await p.evaluate(()=>window.__pianoPro())))
 await p.selectOption('#mix',{index:1}) // 谱音对照
 await p.click('#play')
 // 播放触发逐 zone 解码，等待至少 3 个 zone 解码完成
 await p.waitForFunction(()=>window.__pianoPro().decoded>=3,null,{timeout:15000})
 await p.click('#play')
 const s=await p.evaluate(()=>window.__pianoPro())
 console.log('decoded:',JSON.stringify(s))
 // 验证真的用上 Salamander buffer（48000Hz）
 const used=await p.evaluate(()=>{
  return new Promise(res=>{
   let hi=0,total=0
   const bs=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...a){total++;if(this.buffer&&this.buffer._pro)hi++;return bs.apply(this,a)}
   document.getElementById('play').click()
   setTimeout(()=>{document.getElementById('play').click();res({hi,total})},1200)
  })})
 console.log('salamander buffers:',JSON.stringify(used))
 assert(used.hi>=3,'Salamander buffer 未被使用: '+JSON.stringify(used))
 assert.deepEqual(errors.filter(e=>!/favicon/.test(e)),[],'页面错误: '+errors.join('|'))
 await b.close()
 console.log('procheck OK')
})().catch(e=>{console.error(e.message);process.exit(1)})
