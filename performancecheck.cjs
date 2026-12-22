const {chromium}=require('playwright-core')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1366,height:860}})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
 p.setDefaultTimeout(5000)
 for(const sec of [3,124,259.6]){
  await p.locator('#seek').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},sec)
  await p.click('#play');await p.waitForTimeout(530);await p.click('#play')
  console.log(await p.innerText('#time'),await p.innerText('#notes'))
 }
 for(let file of ['Small Happiness.mid','Small Happiness.musicxml']){
  await p.setInputFiles('#file',file);await p.waitForFunction(name=>document.querySelector('#song').textContent===name,file)
  console.log(file,await p.innerText('#time'),await p.innerText('#notes'))
 }
 await p.click('#red')
 await p.locator('#seek').evaluate(el=>{el.value=9.06;el.dispatchEvent(new Event('input'))})
 await p.waitForTimeout(300);console.log(await p.innerText('#notes'),await p.innerText('#detail'))
 await p.screenshot({path:'.local-work/bend.png'})
 if(errors.length)throw Error(errors.join(';'))
}finally{await b.close()}})()
