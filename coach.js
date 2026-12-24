const inspectTexture=require('./texture.cjs')
let challenges=[],challengeAt=new Map()
function planPractice(){
 ui.coach.hidden=!piano||!!ui.solo.selectedIndex
 if(ui.coach.hidden)return
 const rows=inspectTexture(frames.flatMap(f=>f.hit))
 challenges=rows.filter((r,i)=>r.kind&&(r.relay||rows[i-1]?.kind!==r.kind||rows[i-1]?.bar!==r.bar-1))
 challenges.sort((a,b)=>Number(b.relay)-Number(a.relay)||a.bar-b.bar)
 challengeAt=new Map(rows.map(r=>[r.bar,r]))
 ui.drillPick.replaceChildren(...challenges.map(r=>new Option((r.relay?'换手 · ':'')+r.bar+' 小节　'+r.kind,r.bar)))
 ui.coach.hidden=!challenges.length
}
function practiceTip(row){
 const m=row.anchor
 const anchor=m==null?'重复音':flat[m%12]+(Math.floor(m/12)-1)
 const tip={
  '右手回到固定音':'试把 '+anchor+' 弹轻，先唱出变化的音，再把重复音填回去。',
  '双手交替':'先在桌上左右轮流拍，再弹单音，最后还原双音。交接处别抢拍。',
  '右手八度':'先单弹上方旋律，再用手腕带动八度。放松虎口，别硬撑。',
  '右手分解候选':'把右手同一和声内的音先合起来弹，再逐个拆开，听哪条线像旋律。',
  '左手分解候选':'先弹每组低音，再把同一和声的音合弹，最后还原分解，右手唱旋律。',
  '左手往返':'先把左手的 '+anchor+' 弹轻，换方向时手腕跟过去，再叠右手。'
 }
 return tip[row.kind]||'先听左右手各自的节奏，再合手。'
}
function showPractice(bar){
 if(ui.coach.hidden||!piano)return
 const now=challengeAt.get(bar),next=challengeAt.get(bar+1)
 const ahead=next?.relay||(!now?.relay&&next?.kind==='双手交替'&&now?.kind!==next.kind)
 const row=ahead?next:now
 if(!row||row.silent){ui.drillTitle.textContent='第 '+bar+' 小节';ui.drillTip.textContent='留意延音和休止，准备下一句。';return}
 const label=row.relay?(row.left?'左手减到 '+row.left+' 次，右手接连续音':'左手无新起音，右手接连续音'):row.kind||'两手配合'
 ui.drillTitle.textContent=(ahead?'下一小节 · ':'')+row.bar+'　'+label
 ui.drillTip.textContent='左 '+row.left+' 次 · 右 '+row.right+' 次　'+practiceTip(row)
}
ui.drillPlay.onclick=()=>{
 const bar=+ui.drillPick.value
 const i=barOrder.findIndex(b=>b.bar===bar)
 if(i<0)return
 repeatBars(barOrder[Math.max(0,i-1)].bar,barOrder[Math.min(barOrder.length-1,i+1)].bar)
}
