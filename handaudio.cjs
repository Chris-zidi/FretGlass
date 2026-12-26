const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage()
  p.setDefaultTimeout(6500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message.slice(0,90)))
  await p.addInitScript(()=>{
   window.synth=0
   const sample=AudioBufferSourceNode.prototype.start,play=HTMLMediaElement.prototype.play
   AudioBufferSourceNode.prototype.start=function(...a){synth++;return sample.apply(this,a)}
   HTMLMediaElement.prototype.play=function(){window.activeTrack=this;return play.call(this)}
  })
  await p.goto('http://127.0.0.1:48631/')
  for(const song of ['small','lilac']){
   await p.click(song==='small'?'#love':'#lilac')
   if(song==='lilac')await p.waitForSelector('#bandHint')
   await p.fill('#speed','0.5')
   await p.click('[data-hand="0"]')
   await p.selectOption('#isolation',process.argv.includes('--clean')?'-clean':'')
   await p.click('[data-hand=both]')
   await p.click('#play')
   for(const split of ['hands','pitch']){
   await p.selectOption('#splitBy',split)
   for(const key of ['','-c']){
    if(key)await p.click('#cKey')
    for(const h of [0,1]){
     await p.click('[data-hand="'+h+'"]')
     const id=song+'/'+(split==='pitch'?['low','high']:['left','right'])[h]+(process.argv.includes('--clean')?'-clean':'')+key
     const start=+await p.inputValue('#seek')
     await p.waitForFunction(({id,start})=>{
      const a=window.activeTrack
      return +document.querySelector('#seek').value>start+.12&&a&&!a.paused&&a.readyState>2&&a.playbackRate===.5&&
       (a.src.endsWith('/hands/'+id+'.mp3')||a.src===window.localHands?.[id])&&
       document.querySelector('#level').value>0
     },{id,start})
     console.log(id,await p.innerText('#handSource'),await p.inputValue('#seek'))
    }
   }
   await p.click('#homeKey')
   await p.click('[data-hand=both]')
   await p.waitForFunction(()=>activeTrack.readyState>2&&!activeTrack.paused&&!document.querySelector('#handSource').textContent)
   }
   await p.selectOption('#solo',{index:1})
   await p.click('#play')
   await p.waitForFunction(()=>activeTrack.readyState>2&&!activeTrack.paused&&document.querySelector('#handSource').textContent.includes('左手'))
   await p.click('#play')
   assert.equal(await p.evaluate(()=>synth),0)
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
