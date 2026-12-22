const a=require('@coderline/alphatab')
const s=a.importer.ScoreLoader.loadAlphaTex('\\title "Evening Tide" . :4 (0.5 2.4 2.3 1.2 0.1) 2.3 1.2 0.1 | (3.5 2.4 0.3 1.2 0.1) 0.3 1.2 3.1 | (3.4 2.3 1.2 1.1) 2.3 1.2 1.1 | (3.6 2.5 0.4 0.3 0.2 3.1) 0.3 3.2 3.1')
require('fs').writeFileSync('Evening.gp',new a.exporter.Gp7Exporter().export(s,new a.Settings()))
