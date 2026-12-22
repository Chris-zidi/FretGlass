const {chromium}=require('playwright-core')
;(async()=>{let b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
let p=await b.newPage();p.setDefaultTimeout(4500);p.on('pageerror',e=>console.log(e.message))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
for(let name of ['Evening.gp','Hands.mid','Hands.musicxml']){
await p.setInputFiles('#file',name);await p.waitForTimeout(450)
console.log(await p.innerText('#status'),await p.innerText('#notes'),await p.innerText('#chord'))
await p.click('#next');console.log(await p.innerText('#notes'))
await p.click('#play');await p.waitForTimeout(700);console.log(await p.innerText('#time'));await p.click('#play')
}
await p.click('#demo')
await p.selectOption('#solo',{index:2})
console.log(await p.innerText('#notes'))
await p.selectOption('#solo',{index:0})
await p.click('#a')
await p.click('#next')
await p.click('#b')
await p.selectOption('#speed','0.5')
await p.click('#play')
await p.waitForTimeout(2500)
console.log(await p.innerText('#time'),await p.innerText('#play'))
}finally{await b.close()}})()


