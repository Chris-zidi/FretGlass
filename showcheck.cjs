const {chromium}=require('playwright-core')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
p.on('pageerror',e=>console.log(e.message))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.click('#red');await p.selectOption('#mix',{index:2});await p.click('#show')
await p.waitForTimeout(1750)
console.log(await p.innerText('#time'),await p.innerText('#notes'))
await p.screenshot({path:'stage.png'})
await p.keyboard.press('Escape');await p.waitForTimeout(250);console.log(await p.isVisible('#play'))
}finally{await b.close()}})()

