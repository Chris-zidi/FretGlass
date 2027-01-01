// Browser counterpart to inheritcheck.py. Check actual held contacts, not
// just new hits or overlapping sustain durations in the model export.
const {chromium}=require('playwright-core')
const {groupsOf}=require('./piano_layout.cjs')
const fs=require('node:fs')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
const catalog=require('./take_catalog.cjs')
const root=__dirname+'/.local-work/practice-audit/'
async function main(){
 const summary=JSON.parse(fs.readFileSync(root+'summary.json','utf8'))
 const target=summary.filter(r=>r.id==='first'||catalog[r.id])
 const browser=await chromium.launch({channel:'chrome'})
 const results=[]
 try{
  const page=await browser.newPage()
  for(const {id} of target){
   const notes=id==='first'?require('./first_practice.cjs'):catalog[id].notes
   const rows=groupsOf(notes).map(g=>[g[0].t,g[0].bar,g.map(n=>[n.m,n.h])])
   await page.goto(site+'?song='+id)
   await page.waitForFunction(id=>id==='first'?window.__fretFirst?.().first:window.__fretClassical?.()?.notes>0,id,{timeout:12000})
   const result=await page.evaluate(({rows,id})=>{
    const slider=document.getElementById('seek'),issues=[]
    for(const [at,bar,expected] of rows){
     slider.value=at+.005
     slider.dispatchEvent(new Event('input'))
     const {contacts}=id==='first'?window.__fretFirst():window.__fretClassical()
     const left=[],right=[],used=new Set(),problems=new Set()
     for(const [m,h,f] of contacts){
      const side=h?right:left, finger=h+'-'+f
      if(side.includes(m))problems.add('same key')
      if(!f||f>5||used.has(finger))problems.add('same finger')
      used.add(finger);side.push(m)
     }
     if(expected.some(([m,h])=>!(h?right:left).includes(m)))problems.add('missing')
     if(Math.max(...left)>=Math.min(...right))problems.add('crossed')
     if([left,right].some(s=>Math.max(...s)-Math.min(...s)>12||s.length>5))problems.add('span')
     if(problems.size)issues.push({bar,at,left,right,problems:[...problems]})
    }
    return {id,groups:rows.length,issues}
   },{rows,id})
   results.push(result)
   console.log(results.length+'/'+target.length,id,rows.length,'onsets',result.issues.length,'flags')
   fs.writeFileSync(root+'contacts.json',JSON.stringify(results))
  }
 }finally{await browser.close()}
 if(!results.length||results.some(r=>r.issues.length))process.exitCode=1
}
main().catch(e=>{console.error(e);process.exitCode=1})
