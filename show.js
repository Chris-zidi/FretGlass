function leave(){
 document.body.classList.remove('show')
 if(document.fullscreenElement)document.exitFullscreen()
}
ui.show.onclick=()=>{
 document.body.classList.add('show')
 if(!playing)play.click()
 // iPad Safari may not expose requestFullscreen; body.show alone is the fallback.
 const root=document.documentElement
 if(root.requestFullscreen)root.requestFullscreen().catch(()=>{})
}
ui.exitShow.onclick=e=>{e.stopPropagation();leave()}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)leave()})
document.addEventListener('keydown',e=>{
 if(e.code==='Space'||e.key===' '){
  if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.target.isContentEditable||
     e.target.matches('textarea,input:not([type=range]),audio,video'))return
  e.preventDefault()
  if(!e.repeat)play.click()
  return
 }
 if(!document.body.classList.contains('show'))return
 if(e.code==='Escape')leave()
 if(e.code==='ArrowRight')ui.next.click()
 if(e.code==='ArrowLeft')ui.prev.click()
})
ui.stage.onclick=e=>{if(document.body.classList.contains('show'))play.click()}
ui.stage.ondblclick=()=>{if(document.body.classList.contains('show'))leave()}
// Touch browsers do not reliably fire dblclick; long-press-free double-tap leaves via exitShow.
ui.exitShow.addEventListener('pointerdown',e=>e.stopPropagation())


ui.neck.onclick=()=>{if(!piano)play.click()}
ui.neck.title='点击指板播放或暂停'
