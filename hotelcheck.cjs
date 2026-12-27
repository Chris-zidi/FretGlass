// Hotel California 尾奏 solo 回归：?song=hotel 入口、285 行谱（v2 谱面对齐重建）、和弦条 33 组、
// 推弦/揉弦曲线渲染、原声↔吉他分轨切换、时间轴偏移、切回 Red Swan/Small Happiness 不回归。
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const lead=require('./hotel-lead.json')
const BASE=process.env.FRET_URL||'http://127.0.0.1:48631/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1440,height:1000}})
  p.setDefaultTimeout(6000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(BASE+'?song=hotel')
  await p.waitForFunction(()=>window.__fretHotel?.().hotel)
  const info=()=>p.evaluate(()=>window.__fretHotel())
  await p.waitForTimeout(200)
  let s=await info()
  assert.equal(s.rows,lead.rows.length,'谱面行数')
  assert.equal(lead.rows.length,285)
  assert(s.bends>=40,'推弦曲线数量: '+s.bends)
  // v2 奏法覆盖：推弦/揉弦/勾弦/滑弦/和声 双吉他声部
  const kinds={}
  for(const r of lead.rows)if(r.kind)kinds[r.kind]=(kinds[r.kind]||0)+1
  assert(kinds['全音推弦']>=15,'全音推弦: '+(kinds['全音推弦']||0))
  assert(kinds['揉弦']>=5,'揉弦: '+(kinds['揉弦']||0))
  assert(kinds['勾弦']>=38,'勾弦: '+(kinds['勾弦']||0))
  assert(kinds['和声']>=40,'和声声部: '+(kinds['和声']||0))
  // 尾奏主题首小节必须含 e14p10+B12 双音组
  const b25=lead.rows.filter(r=>r.bar===25).map(r=>r.m)
  assert(b25.includes(78)&&b25.includes(74)&&b25.includes(71),'尾奏主题 14p10/12 缺失: '+b25.join(','))
  assert(lead.rows.filter(r=>r.bar===26).some(r=>r.slide&&r.slide.at(-1)[1]===9),'F# 段 e9→e18 滑弦揉弦缺失')
  assert(lead.rows.filter(r=>r.bar===32).some(r=>r.slide&&r.slide.at(-1)[1]===5),'尾奏第 8 小节 e9→e14 滑弦缺失')
  assert.equal(s.end,lead.duration,'播放终点')
  // 和弦条（每页 8 个，随播放翻页）
  const prog=await p.locator('#progression button').count()
  assert.equal(prog,8,'和弦条当前页数量')
  assert.equal(lead.chords.length,33)
  assert.equal(lead.chords[0].name,'Bm');assert.equal(lead.chords[3].name,'E')
  const firstName=await p.locator('#progression button span').first().textContent()
  assert.match(firstName,/Bm|第/)
  // 时间轴显示原曲时间（04:19 起）
  await p.locator('#seek').evaluate(e=>{e.value=0;e.dispatchEvent(new Event('input'))})
  await p.waitForTimeout(150)
  assert.match(await p.textContent('#time'),/^4:(19|2[01])/,await p.textContent('#time'))
  // 播放一小段确认谱音合成与音频同步无报错
  await p.click('#play');await p.waitForTimeout(1500);await p.click('#play')
  assert((await p.textContent('#time')).length>0)
  // 混音三态：原声 / 谱音对照 / 吉他分轨
  await p.selectOption('#mix',{index:2});await p.waitForTimeout(150)
  assert.match((await p.evaluate(()=>window.__fretAudio())).src,/hotel-lead\.mp3/)
  await p.selectOption('#mix',{index:0});await p.waitForTimeout(150)
  assert.match((await p.evaluate(()=>window.__fretAudio())).src,/hotel\.mp3/)
  // 切到 Red Swan 再回来，两首互不污染
  await p.click('#red');await p.waitForTimeout(300)
  assert.match(await p.textContent('#song'),/Red Swan/)
  await p.click('#hotelSolo');await p.waitForTimeout(300)
  assert.match(await p.textContent('#song'),/Hotel California/)
  // 回主页不回归
  await p.click('#love');await p.waitForTimeout(400)
  assert.match(await p.textContent('#song'),/Small Happiness/)
  assert.deepEqual(errors,[],'无页面错误: '+errors.join(' | '))
  console.log('hotelcheck ok:',lead.rows.length,'rows /',lead.chords.length,'chords /',s.bends,'bends /',Object.keys(kinds||{}).length,'kinds')
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exit(1)})
