// iPad / touch regression: viewport, 44px targets, hit testing, tap flows, fullscreen fallback.
// Run: node ipadcheck.cjs   (server must be started from server.cjs, which binds the LAN too)
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),os=require('node:os'),http=require('node:http')
const URL='http://127.0.0.1:48631/'
// Same Wi-Fi reachability: mDNS alias fretglass.local plus a direct private-IPv4 request.
async function networkAudit(){
 const local=Object.entries(os.networkInterfaces()).flatMap(([name,ips])=>
  (ips||[]).filter(n=>n.family==='IPv4'&&!n.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
   .map(n=>({name,address:n.address})))
 if(!local.length){console.log('[network] 无局域网 IPv4，跳过别名检查');return}
 // The OS multicast default may be a tunnel. Prefer the same Wi-Fi
 // interface as mdns-alias.cjs for this test socket only.
 const wifi=local.find(n=>/wi-?fi|wlan|wireless|无线/i.test(n.name))
 const answer=await new Promise(resolve=>{
  const socket=require('node:dgram').createSocket({type:'udp4',reuseAddr:true})
  const m=require('multicast-dns')({socket}),timer=setTimeout(()=>{m.destroy();resolve(null)},3500)
  m.on('response',r=>{for(const a of r.answers||[])if(a.name==='fretglass.local'&&a.type==='A'){clearTimeout(timer);m.destroy();resolve(a.data)}})
  m.on('error',e=>console.error('mDNS',e.message))
  m.once('ready',()=>{
   if(wifi)socket.setMulticastInterface(wifi.address)
   m.query({questions:[{name:'fretglass.local',type:'A'}]})
  })
 })
 assert(answer&&local.some(n=>n.address===answer),'mDNS 未广播 fretglass.local 或指向了非本机局域网地址：'+answer)
 const body=await new Promise((resolve,reject)=>{
  http.get('http://'+answer+':48631/',res=>{let s='';res.on('data',c=>s+=c);res.on('end',()=>resolve({status:res.statusCode,body:s}))}).on('error',reject)
 })
 assert.equal(body.status,200,'局域网直连失败')
 assert(body.body.includes('FretGlass'),'局域网直连页面异常')
 console.log(`[network] mDNS fretglass.local -> ${answer}，http://${answer}:48631/ 返回 200`)
}
const IPAD_UA='Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const profiles=[[820,1180,'10.9 竖屏'],[1180,820,'10.9 横屏'],[768,1024,'9.7 竖屏'],[1024,768,'9.7 横屏']]
const auditLayout=p=>p.evaluate(()=>{
 const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'}
 const sel='button,select,label,a[href],summary,input:not([type=hidden]),#paper,#timeline'
 const controls=[...document.querySelectorAll(sel)].filter(vis).filter(e=>!e.closest('details:not([open])'))
 const small=[],covered=[]
 for(const e of controls){
  const r0=e.getBoundingClientRect()
  if(r0.height<40||r0.width<40)small.push((e.id||e.textContent.trim().slice(0,10)||e.tagName)+' '+Math.round(r0.width)+'x'+Math.round(r0.height))
 }
 for(const e of controls){
  e.scrollIntoView({block:'center',inline:'center'})
  const r=e.getBoundingClientRect()
  const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
  const ok=hit&&(hit===e||e.contains(hit)||hit.contains(e))
  if(!ok)covered.push((e.id||e.textContent.trim().slice(0,10)||e.tagName)+' -> '+(hit?.id||hit?.tagName||'none'))
 }
 scrollTo(0,0)
 return {innerWidth,scrollWidth:document.documentElement.scrollWidth,count:controls.length,small,covered,
  hoverNone:matchMedia('(hover:none)').matches,coarse:matchMedia('(pointer:coarse)').matches}
})
async function touchDrag(cdp,from,to,steps=6){
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:from.x,y:from.y,id:1}]})
 for(let i=1;i<=steps;i++){
  const x=from.x+(to.x-from.x)*i/steps,y=from.y+(to.y-from.y)*i/steps
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]})
  await new Promise(r=>setTimeout(r,25))
 }
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
}
async function pinch(cdp,cx,cy,from,to,steps=6){
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx-from,y:cy,id:1},{x:cx+from,y:cy,id:2}]})
 for(let i=1;i<=steps;i++){
  const d=from+(to-from)*i/steps
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx-d,y:cy,id:1},{x:cx+d,y:cy,id:2}]})
  await new Promise(r=>setTimeout(r,30))
 }
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
}
;(async()=>{
 await networkAudit()
 const b=await chromium.launch({channel:'chrome'})
 try{
  for(const [w,h,name] of profiles){
   const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true,deviceScaleFactor:2,userAgent:IPAD_UA})
   const p=await ctx.newPage(),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto(URL);await p.waitForTimeout(900)
   const a=await auditLayout(p)
   console.log(`[layout] ${name} ${w}x${h}: innerWidth ${a.innerWidth}, scrollWidth ${a.scrollWidth}, controls ${a.count}, hover:none ${a.hoverNone}, coarse ${a.coarse}`)
   if(a.small.length)console.log('  小块:',a.small)
   if(a.covered.length)console.log('  被遮挡:',a.covered)
   assert.equal(a.innerWidth,w,name+' 视口宽度未按设备宽度布局（缺少 viewport meta？）')
   assert(a.scrollWidth<=w+1,name+' 出现横向溢出 '+a.scrollWidth)
   assert(a.hoverNone&&a.coarse,name+' 未识别为粗指针触摸设备')
   assert.deepEqual(a.small,[],name+' 存在小于 40px 的触控目标')
   assert.deepEqual(a.covered,[],name+' 存在被遮挡的控件')
   assert.deepEqual(errors,[],name+' 页面报错')
   await ctx.close()
  }
  // Interaction flows on the 10.9 portrait tablet.
  const ctx=await b.newContext({viewport:{width:820,height:1180},hasTouch:true,isMobile:true,deviceScaleFactor:2,userAgent:IPAD_UA})
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const cdp=await ctx.newCDPSession(p)
  const tap=async sel=>{await p.locator(sel).tap()}
  const txt=sel=>p.locator(sel).innerText()
  await p.goto(URL);await p.waitForTimeout(900)
  // Stage lock: touching or dragging the 3D keyboard must not move the camera.
  const cam=()=>p.evaluate(()=>window.__fretStage())
  const c0=await cam()
  await p.locator('#scene canvas').scrollIntoViewIfNeeded()
  const cb=await p.locator('#scene canvas').boundingBox()
  await touchDrag(cdp,{x:cb.x+cb.width*.35,y:cb.y+cb.height*.5},{x:cb.x+cb.width*.65,y:cb.y+cb.height*.62},6)
  await p.waitForTimeout(250)
  assert.equal(await cam(),c0,'拖动钢琴键盘后视角发生漂移')
  await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(150)
  // Tempo strip and the sound hand-isolation switch (双手/左手/右手) sit inside the transport bar beside the seek slider.
  const bar=await p.evaluate(()=>{
   const box=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right}}
   const t=document.querySelector('nav .tempo'),s=document.getElementById('seek'),h=document.getElementById('listenHands'),b=document.getElementById('seekBack'),f=document.getElementById('seekFwd')
   return {t:t&&box(t),s:box(s),h:h&&box(h),b:b&&box(b),f:f&&box(f),backText:b?.textContent,backAria:b?.getAttribute('aria-label'),fwdText:f?.textContent,fwdAria:f?.getAttribute('aria-label'),old:!!document.querySelector('#cameras .tempo'),listenInTop:!!document.querySelector('#keyTools #listenHands'),listenInNav:h?.parentElement===document.querySelector('nav'),camerasHands:['both','left','right'].every(id=>!!document.querySelector('#cameras #'+id)),btns:h?[...h.children].map(e=>e.dataset.hand+'='+e.textContent.trim()):[],soloShown:(()=>{const e=document.getElementById('solo'),r=e.getBoundingClientRect();return getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0})()}
  })
  assert(bar.t&&!bar.old,'倍速条未从舞台工具行移入播放栏')
  assert.equal(bar.soloShown,false,'分手练习下拉项仍在播放栏显示（应只用平级 tab）')
  assert(bar.b&&bar.f&&bar.backText==='−3s'&&bar.fwdText==='+3s'&&/3/.test(bar.backAria||'')&&/3/.test(bar.fwdAria||''),'±3 秒前进/后退按钮缺失或文案不符')
  const sameRow=(a,b)=>(a.y<a.y+a.h)&&Math.abs((a.y+a.h/2)-(b.y+b.h/2))<6
  assert(sameRow(bar.t,bar.s)&&bar.b.x-bar.t.right>=0&&bar.b.x-bar.t.right<24,'倍速条未紧邻进度条左侧（同行且相邻）')
  assert(sameRow(bar.b,bar.s)&&bar.s.x-bar.b.right>=0&&bar.s.x-bar.b.right<24,'−3s 按钮未紧贴进度条左侧')
  assert(sameRow(bar.s,bar.f)&&bar.f.x-bar.s.right>=0&&bar.f.x-bar.s.right<24,'+3s 按钮未紧贴进度条右侧')
  assert(sameRow(bar.f,bar.h)&&bar.h.x-bar.f.right>=0&&bar.h.x-bar.f.right<24,'声音切换未紧接在 +3s 按钮之后（同行）')
  assert(bar.h&&bar.listenInNav&&!bar.listenInTop,'分手试听声音切换未从上方工具行移入播放栏')
  assert.deepEqual(bar.btns,['both=双手','0=左手','1=右手'],'分手试听声音切换按钮缺失或文案不符')
  assert(bar.camerasHands,'视角切换按钮应保留在舞台工具行')
  const view0=await cam()
  await tap('#left');await p.waitForTimeout(250)
  const viewLeft=await cam();assert.notEqual(viewLeft,view0,'点击左手未切换到左手视角')
  await tap('#right');await p.waitForTimeout(250)
  const viewRight=await cam();assert.notEqual(viewRight,viewLeft,'点击右手未切换到右手视角')
  await tap('#both');await p.waitForTimeout(250)
  assert.equal(await cam(),view0,'点击双手未回到双手视角')
  // ±3 s touch buttons flanking the seek bar move playback time by three seconds each way.
  const tv=async()=>+(await p.inputValue('#seek'))
  const st0=await tv();await tap('#seekFwd');await p.waitForTimeout(250);const st1=await tv()
  assert(Math.abs((st1-st0)-3)<0.12,'前进按钮未前进约 3 秒：'+(st1-st0).toFixed(2))
  await tap('#seekBack');await p.waitForTimeout(250);const st2=await tv()
  assert(Math.abs(st2-st0)<0.12,'后退按钮未回到约原位置：'+(st2-st0).toFixed(2))
  // No sticky hover from the wrapped hover rules.
  const bg=()=>p.locator('#handReset').evaluate(e=>getComputedStyle(e).backgroundColor)
  const base=await bg();await tap('#handReset');await p.waitForTimeout(150);assert.equal(await bg(),base,'触摸后出现粘滞 hover 底色')
  // Double-tap on the stage toggles playback; a quick double tap on a button must not.
  await tap('#handReset');await p.waitForTimeout(70);await tap('#handReset');await p.waitForTimeout(150)
  assert.match(await txt('#play'),/播放/,'快速双击按钮误触发了播放')
  await p.locator('#scene canvas').scrollIntoViewIfNeeded()
  const db=await p.locator('#scene canvas').boundingBox()
  const dxp=db.x+db.width/2,dyp=db.y+db.height*.55
  await p.touchscreen.tap(dxp,dyp);await p.waitForTimeout(80);await p.touchscreen.tap(dxp,dyp)
  await p.waitForTimeout(650)
  assert.match(await txt('#play'),/暂停/,'双击舞台未开始播放')
  assert((await p.locator('#time').innerText()).split(' ')[0]!=='0.0','双击舞台播放后时间未推进')
  await p.touchscreen.tap(dxp,dyp);await p.waitForTimeout(80);await p.touchscreen.tap(dxp,dyp)
  await p.waitForTimeout(250)
  assert.match(await txt('#play'),/播放/,'双击舞台未暂停')
  await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(120)
  // Transport: tap plays real audio and pauses again.
  await tap('#play');await p.waitForTimeout(700)
  assert.match(await txt('#play'),/暂停/,'首次轻点未开始播放')
  assert((await p.locator('#time').innerText()).split(' ')[0]!=='0.0','播放时间未推进')
  const a0=await p.evaluate(()=>window.__fretAudio())
  assert.equal(a0.graph,false,'iPad 上原声仍接入 WebAudio 图，会触发 AVFoundation 重采样杂音')
  assert.equal(a0.rate,1,'初始倍速不是 1')
  await tap('#play');assert.match(await txt('#play'),/播放/,'再次轻点未暂停')
  // 0.9x while playing: rate reaches the element directly, pitch stays preserved, still no WebAudio graph.
  await p.fill('#speed','0.9');await tap('#play');await p.waitForTimeout(500)
  const a1=await p.evaluate(()=>window.__fretAudio())
  assert.equal(a1.rate,.9,'播放中调到 0.9× 未写入播放速率')
  assert.equal(a1.pitch,true,'降速后未保持音高')
  assert.equal(a1.graph,false,'iPad 上原声仍接入 WebAudio 图')
  assert.match(await txt('#play'),/暂停/,'0.9× 下未处于播放状态')
  await tap('#play');await p.waitForTimeout(150);assert.match(await txt('#play'),/播放/,'0.9× 测试后暂停失败')
  await p.fill('#speed','1')
  // Tempo minus/plus and reset.
  await tap('#faster');assert.equal(await txt('#normalRate'),'1.05×','＋ 调速无效')
  await tap('#normalRate');assert.equal(await txt('#normalRate'),'1.00×','恢复原速无效')
  // Key switch.
  await tap('#cKey');await p.waitForTimeout(250);assert.match(await txt('#keyName'),/1 = C/,'C 调按钮无效')
  await tap('#homeKey');await p.waitForTimeout(250);assert.match(await txt('#keyName'),/1 = B♭/,'原调按钮无效')
  // Per-hand listening buttons (sound isolation) now live in the playback bar. They only switch the audio
  // stem and must never change the camera framing (the old dropdown filtered notes and reset the view).
  await tap('#right');await p.waitForTimeout(250)
  const listenCam=await cam()
  await tap('#listenHands [data-hand="0"]');await p.waitForTimeout(400)
  assert.equal(await p.locator('#listenHands [data-hand="0"]').getAttribute('aria-pressed'),'true','只听左手按钮无效')
  assert.equal(await cam(),listenCam,'切到左手试听后视角被改变')
  assert.equal(await p.locator('#mix').isDisabled(),true,'单手试听未锁定混音选择')
  const aL=await p.evaluate(()=>window.__fretAudio())
  assert(aL.rate>0&&aL.pitch===true,'分手试听切到左手后音频状态异常')
  await tap('#listenHands [data-hand="1"]');await p.waitForTimeout(400)
  assert.equal(await p.locator('#listenHands [data-hand="1"]').getAttribute('aria-pressed'),'true','只听右手按钮无效')
  assert.equal(await p.locator('#listenHands [data-hand="0"]').getAttribute('aria-pressed'),'false','切到右手后左手仍高亮')
  assert.equal(await cam(),listenCam,'切到右手试听后视角被改变')
  await tap('#listenHands [data-hand="both"]');await p.waitForTimeout(200)
  assert.equal(await cam(),listenCam,'回到双手试听后视角被改变')
  assert.equal(await p.locator('#mix').isDisabled(),false,'听双手未恢复混音选择')
  await tap('#both');await p.waitForTimeout(200)
  // Key color toggle.
  await tap('#keyColorToggle');assert.equal(await p.locator('#keyColorToggle').getAttribute('aria-pressed'),'true','隐藏全部键色无效')
  await tap('#keyColorToggle');assert.equal(await p.locator('#keyColorToggle').getAttribute('aria-pressed'),'false','恢复键色无效')
  // Slider drag (speed) with a real touch pointer.
  await p.locator('#speed').scrollIntoViewIfNeeded()
  const sb=await p.locator('#speed').boundingBox()
  const ratio=0.4286,ty=sb.y+sb.height/2
  await touchDrag(cdp,{x:sb.x+14+ratio*(sb.width-28),y:ty},{x:sb.x+14+0.1429*(sb.width-28),y:ty},8)
  await p.waitForTimeout(200)
  const sp=+await p.inputValue('#speed')
  assert(sp<0.8&&sp>0.35,'拖动倍速滑块无效 '+sp)
  await tap('#normalRate');assert.equal(await txt('#normalRate'),'1.00×')
  // Bar strip: single tap jumps.
  const bars=p.locator('#bars button')
  await bars.nth(1).scrollIntoViewIfNeeded()
  const b1=await bars.nth(1).boundingBox()
  await p.touchscreen.tap(b1.x+b1.width/2,b1.y+b1.height/2)
  await p.waitForTimeout(400)
  assert.equal(await p.locator('#bars .now').getAttribute('data-bar'),'2','轻点和弦条未跳到第 2 小节')
  assert.match(await txt('#pos'),/第 2 小节/,'跳转后小节标题未更新')
  // Bar strip: drag selects and loops a range.
  const box=await p.locator('#bars').boundingBox()
  const bl=await bars.nth(0).boundingBox(),br=await bars.nth(1).boundingBox()
  await touchDrag(cdp,{x:bl.x+bl.width*0.5,y:box.y+box.height/2},{x:br.x+br.width*0.6,y:box.y+box.height/2},8)
  await p.waitForTimeout(500)
  assert.match(await txt('#rangeText'),/循环 第 1–2 小节/,'拖选和弦条未生成循环区段：'+await txt('#rangeText'))
  assert.match(await txt('#play'),/暂停/,'拖选后未自动播放')
  await tap('#play');await tap('#clear');await p.waitForTimeout(200)
  assert.match(await txt('#rangeText'),/拖选上方和弦条/,'取消循环未复位')
  // Paper tap jumps to a bar on the visible page.
  await p.locator('#paper').scrollIntoViewIfNeeded()
  const pb=await p.locator('#paper').boundingBox()
  await p.touchscreen.tap(pb.x+pb.width*0.72,pb.y+pb.height*0.5)
  await p.waitForTimeout(300)
  assert.equal(await p.locator('#bars .now').getAttribute('data-bar'),'2','轻点五线谱未定位到第 2 小节')
  // Fullscreen fallback: iPad Safari lacks requestFullscreen; body.show + exit button must work.
  await p.evaluate(()=>Object.defineProperty(document.documentElement,'requestFullscreen',{value:undefined,configurable:true}))
  await p.locator('#show').scrollIntoViewIfNeeded()
  await tap('#show');await p.waitForTimeout(400)
  assert((await p.evaluate(()=>document.body.className)).includes('show'),'全屏演示回退未进入 show 模式')
  assert.equal(await p.locator('#exitShow').isVisible(),true,'退出演示按钮未显示')
  const eb=await p.locator('#exitShow').boundingBox()
  assert(eb.height>=44&&eb.width>=44,'退出演示按钮过小')
  await tap('#exitShow');await p.waitForTimeout(300)
  assert(!(await p.evaluate(()=>document.body.className)).includes('show'),'退出演示按钮无效')
  assert.equal(await p.locator('#exitShow').isVisible(),false,'退出后按钮仍显示')
  if((await txt('#play')).includes('暂停'))await tap('#play')
  // Learn mode panel: opens on tap, layout stays touch friendly, exits cleanly.
  await p.locator('#learnToggle').scrollIntoViewIfNeeded()
  await tap('#learnToggle');await p.waitForTimeout(600)
  assert.equal(await p.evaluate(()=>window.__fretLearn().on),true,'学习模式未开启')
  assert.equal(await p.locator('#learnPanel').isVisible(),true,'学习面板未显示')
  const la=await auditLayout(p)
  if(la.small.length)console.log('  学习面板小块:',la.small)
  if(la.covered.length)console.log('  学习面板被遮挡:',la.covered)
  assert.deepEqual(la.small,[],'学习模式存在小于 40px 的触控目标')
  assert.deepEqual(la.covered,[],'学习模式存在被遮挡的控件')
  await tap('#learnExit');await p.waitForTimeout(250)
  assert.equal(await p.evaluate(()=>window.__fretLearn().on),false,'退出学习模式失败')
  assert.deepEqual(errors,[],'交互过程页面报错')
  console.log('[touch] 适配 iPad 10.9 竖屏：播放/暂停、调速、切调、分手试听、键色、拖滑块、点选与拖选小节、点谱面、全屏回退全部通过')
  // Guitar gestures must not pan the fret numbers or reveal the legacy 3D stage.
  await tap('#guitar');await p.waitForTimeout(1300)
  const ga=await auditLayout(p)
  if(ga.small.length)console.log('  吉他小块:',ga.small)
  if(ga.covered.length)console.log('  吉他被遮挡:',ga.covered)
  assert.deepEqual(ga.small,[],'吉他模式存在小于 40px 的触控目标')
  assert.deepEqual(ga.covered,[],'吉他模式存在被遮挡的控件')
  const neck=p.locator('#neck svg')
  await neck.waitFor({state:'visible'})
  for(const sel of ['#scene canvas','#playerView','#resetView'])assert.equal(await p.locator(sel).isVisible(),false,'吉他仍显示旧舞台 '+sel)
  await neck.scrollIntoViewIfNeeded()
  const fretXs=()=>neck.evaluate(svg=>[...svg.querySelectorAll('text')]
   .filter(t=>/^\d+$/.test(t.textContent.trim()))
   .map(t=>[t.textContent.trim(),Math.round(t.getBoundingClientRect().x*10)]))
  const g0=await fretXs()
  assert(g0.length>=6,'指板未显示品号')
  const cv2=await neck.boundingBox(),mx=cv2.x+cv2.width/2,my=cv2.y+cv2.height/2
  await touchDrag(cdp,{x:mx-90,y:my},{x:mx+40,y:my+10},6)
  assert.deepEqual(await fretXs(),g0,'拖动指板后品号横坐标发生漂移')
  await pinch(cdp,mx,my,40,140,8)
  await p.waitForTimeout(350)
  assert.deepEqual(await fretXs(),g0,'捏合指板后品号横坐标发生漂移')
  assert.deepEqual(errors,[],'吉他触控过程页面报错')
  console.log('[touch] 吉他：旧舞台隐藏，单指拖动和双指捏合后品号横坐标保持固定')
  await ctx.close()
  // Other built-in content at tablet width: layout audit only.
  for(const [id,ready,label] of [['lilac','#band:not([hidden])','Lilac 合奏'],['firstLove','#course:not([hidden])','First Love 教学'],['red','#timing','Red Swan']]){
   const c2=await b.newContext({viewport:{width:820,height:1180},hasTouch:true,isMobile:true,deviceScaleFactor:2,userAgent:IPAD_UA})
   const q=await c2.newPage(),errs=[];q.on('pageerror',e=>errs.push(e.message))
   await q.goto(URL);await q.waitForTimeout(700)
   await q.locator('#'+id).tap();await q.waitForSelector(ready);await q.waitForTimeout(500)
   const r=await auditLayout(q)
   if(r.small.length)console.log(`  ${label} 小块:`,r.small)
   if(r.covered.length)console.log(`  ${label} 被遮挡:`,r.covered)
   assert(r.scrollWidth<=821,label+' 横向溢出 '+r.scrollWidth)
   assert.deepEqual(r.small,[],label+' 存在小于 40px 的触控目标')
   assert.deepEqual(r.covered,[],label+' 存在被遮挡的控件')
   assert.deepEqual(errs,[],label+' 页面报错')
   console.log(`[layout] ${label} 820x1180: controls ${r.count} OK`)
   await c2.close()
  }
  // Desktop (fine pointer): tempo strip now also lives beside the progress bar; the rest of the PC layout stays as before.
  {
   const c3=await b.newContext({viewport:{width:1280,height:800}})
   const q=await c3.newPage()
   await q.goto(URL);await q.waitForTimeout(900)
   const d=await q.evaluate(()=>{
    const t=document.querySelector('nav .tempo'),s=document.getElementById('seek')
    const tr=t?.getBoundingClientRect(),sr=s?.getBoundingClientRect()
    const box=r=>r?{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),right:Math.round(r.right)}:null
    return {
     coarse:matchMedia('(hover:none) and (pointer:coarse)').matches,
     cameras:['both','left','right'].every(id=>!!document.querySelector('#cameras #'+id)),
     tempoInCameras:!!document.querySelector('#cameras .tempo'),
     tempoInNav:!!document.querySelector('nav .tempo'),
     t:box(tr),s:box(sr),
     sameRow:!!tr&&!!sr&&Math.abs((tr.top+tr.bottom)/2-(sr.top+sr.bottom)/2)<14,
     adjacent:tr&&sr?Math.round(sr.left-tr.right):-999,
     listenInTop:!!document.querySelector('#keyTools #listenHands'),
     listenInNav:!!document.querySelector('nav #listenHands'),
     seekBack:!!document.getElementById('seekBack'),seekFwd:!!document.getElementById('seekFwd'),
     rowBreak:!!document.querySelector('.navBreak'),
     overflow:document.documentElement.scrollWidth-innerWidth,
     labels:[...document.querySelectorAll('#listenHands button')].map(e=>e.textContent.trim())
    }
   })
   assert.equal(d.coarse,false,'桌面视口被误判为触屏设备')
   assert(d.tempoInNav&&!d.tempoInCameras,'PC 端倍速条未移到进度条旁: '+JSON.stringify(d))
   assert(d.sameRow&&d.adjacent>=0&&d.adjacent<24,'PC 端倍速条没有紧邻进度条左侧: '+JSON.stringify({t:d.t,s:d.s,adj:d.adjacent}))
   assert(d.cameras&&d.listenInNav&&!d.listenInTop,'PC 端分手试听应在进度条旁（nav 内）: '+JSON.stringify(d))
   assert(!d.seekBack&&!d.seekFwd&&!d.rowBreak,'PC 端不应出现触屏专用 ±3s 按钮或换行符: '+JSON.stringify(d))
   assert(d.overflow<=0,'PC 端 1280 宽出现横向溢出: '+d.overflow)
   const before=await q.locator('#normalRate').textContent()
   await q.locator('#faster').click();await q.waitForTimeout(250)
   const after=await q.locator('#normalRate').textContent()
   assert.notEqual(after,before,'PC 端倍速条移到进度条旁后失效 '+before+' -> '+after)
   await q.locator('#normalRate').click();await q.waitForTimeout(200)
   assert.equal(await q.locator('#normalRate').textContent(),'1.00×','恢复原速按钮失效')
   assert.deepEqual(d.labels,['听双手','只听左手','只听右手'],'PC 端分手试听文案被修改')
   console.log('[desktop] 1280x800: 倍速条已紧邻进度条左侧且可用，视角按钮仍在舞台工具行，分手试听已在进度条旁，无 ±3s/换行/横向溢出')
   await c3.close()
  }
  console.log('ipadcheck OK')
 }finally{await b.close()}
})()
