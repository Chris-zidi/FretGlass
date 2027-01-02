// Scan every charted song with the player's own analysis pipeline and write
// knowledge.json — the cross-song knowledge index used by #chordInfo dialogs.
// Keyed by connection badge (属→主解决 / 调式借用 / 七音解决…) and outside-note
// type (过渡音 / 邻音 / 先现音…). Same song list as chordrailcheck --all.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const fs=require('node:fs')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
const catalog=require('./take_catalog.cjs')
const sample=['sweet-memories','kaiyu','first','forest','small','moonlight','chopin','bach']
const songs=[...new Set([...sample,'date','genshin','luft','lilac',...Object.keys(catalog)])]

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const page=await browser.newPage({viewport:{width:1280,height:950}})
 const out=[]
 for(const id of songs){
  try{
   await page.goto(site+'?song='+id,{waitUntil:'domcontentloaded'})
   await page.waitForSelector('#chordRail .now',{timeout:20000}).catch(()=>{})
   await page.waitForTimeout(250)
   const data=await page.evaluate(()=>window.__fretKnowledge?.()||null)
   if(data&&data.spans.length){
    out.push(data)
    const badges=new Set(data.spans.map(s=>s.badge).filter(Boolean))
    const outs=data.spans.flatMap(s=>(s.outs||[]).map(o=>o.type))
    console.log(id.padEnd(22),data.spans.length+' spans','badges:'+badges.size,'outs:'+outs.length)
   }else console.log(id.padEnd(22),'no chord data (skipped)')
  }catch(e){console.log(id.padEnd(22),'ERROR',String(e).slice(0,90))}
 }
 await browser.close()
 assert(out.length>5,'应有相当数量的歌曲产出和弦数据')
 const json={built:new Date().toISOString(),songs:out}
 fs.writeFileSync('knowledge.json',JSON.stringify(json))
 const spots={}
 for(const s of out)for(const sp of s.spans){
  if(sp.badge)spots[sp.badge]=(spots[sp.badge]||0)+1
  for(const o of sp.outs||[])spots[o.type]=(spots[o.type]||0)+1
 }
 console.log('knowledge.json written:',out.length,'songs,',Object.keys(spots).length,'knowledge keys')
 console.log('top:',Object.entries(spots).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>k+'×'+v).join('  '))
})()
