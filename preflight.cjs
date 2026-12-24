const inspectTexture=require('./texture.cjs')
const fs=require('fs'),src=JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''))
 const notes=src.notes||src
 if(!Array.isArray(notes)||!notes.every(n=>Number.isFinite(n.bar)&&Number.isFinite(n.m)&&Number.isFinite(n.t)&&[0,1].includes(n.h)))throw Error('需要带 bar、m、h、t 的分手谱')
 const rows=inspectTexture(notes)
 fs.writeFileSync(process.argv[3],JSON.stringify(rows,null,2))
 console.log('bars',rows.length,'candidates',rows.filter(r=>r.kind).length,'relay',rows.filter(r=>r.relay).map(r=>r.bar),process.argv[3])
