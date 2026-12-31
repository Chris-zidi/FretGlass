const {makePractice}=require('./grip_engine.cjs')
module.exports=makePractice(require('./luft.json'),require('./luft-guitar.json'),{
 capo:1,grips:require('./luft_grips.json'),
 // Two strong beats in 6/8. Follow written changes instead in uneven bars.
 beats:bar=>bar.chords.length===1?[0,3]:[]
})
