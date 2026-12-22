const {chromium}=require('playwright-core')
;(async()=>{let b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{let p=await b.newPage({viewport:{width:1200,height:820}});p.setDefaultTimeout(4000)
p.on('pageerror',e=>console.log(e.message))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.click('#red');await p.waitForTimeout(400)
await p.screenshot({path:'preview.png'})
await p.click('#adjust button:nth-child(2)');console.log(await p.innerText('#onset'));await p.click('#adjust button:last-child');await p.selectOption('#version',{index:1});console.log(await p.innerText('#onset'));await p.selectOption('#version',{index:0});await p.click('#play');await p.waitForTimeout(1150);console.log(await p.innerText('#notes'),await p.innerText('#time'))
await p.click('#play')
await p.click('#a');await p.click('#next');await p.click('#b')
await p.selectOption('#speed','0.5');await p.click('#play');await p.waitForTimeout(3200)
console.log(await p.innerText('#a'),await p.innerText('#b'),await p.innerText('#time'),await p.innerText('#play'))
await p.selectOption('#mix',{index:1});await p.waitForTimeout(450);console.log(await p.innerText('#time'))
await p.click('details:last-of-type summary')
for(let i of [0,1]){await p.setInputFiles('#clip'+i,'red-swan.mp3');await p.waitForSelector('#hear'+i+':enabled')}
console.log(await p.innerText('#compare'));await p.click('#hear1');await p.waitForTimeout(300);console.log(await p.locator('#listen').evaluate(e=>e.currentTime))
}finally{await b.close()}})()





