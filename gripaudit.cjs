// node gripaudit.cjs — read-only. No local audio, server or packages needed.
const assert = require('node:assert/strict')

const natural = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 }
const intervals = {
  '':[0,4,7], m:[0,3,7], m7:[0,3,7,10], m9:[0,3,7,10,14],
  '7':[0,4,7,10], dim7:[0,3,6,9], maj7:[0,4,7,11], maj9:[0,4,7,11,14],
  add9:[0,4,7,14], sus4:[0,5,7], sus2:[0,2,7], '7sus4':[0,5,7,10]
}
const pc = note => natural[note[0]] + ({ b:-1, '#':1 }[note[1]] ?? 0)
const classes = notes => new Set(notes.map(n => (n + 12) % 12))

// A slash bass can add a pitch class outside the upper chord, e.g. Bdim7/C.
function chord(symbol, capo = 0) {
  const match = /^([A-G][b#]?)([^/]*)(?:\/([A-G][b#]?))?$/.exec(symbol)
  assert(match && Object.hasOwn(intervals, match[2]), 'Unsupported chord ' + symbol)
  const [, root, quality, bass = root] = match
  const low = pc(bass) + capo
  const notes = intervals[quality].map(i => pc(root) + capo + i)
  return { bass:(low + 12) % 12, tones:classes([...notes, low]) }
}

function checkFingers(label, frets, fingers) {
  assert.match(frets, /^[x0-9]{6}$/, label + ' frets')
  assert.match(fingers, /^[x0-4]{6}$/, label + ' fingers')
  const used = []
  for (let i = 0; i < 6; i++) {
    const openOrMuted = 'x0'.includes(frets[i])
    assert(openOrMuted ? fingers[i] === frets[i] : '1234'.includes(fingers[i]),
      label + ' finger on string ' + (6-i))
    if (!openOrMuted) used.push(Number(frets[i]))
  }
  assert(Math.max(...used) - Math.min(...used) <= 3, label + ' spans over four frets')
  for (const finger of '1234') {
    const from = fingers.indexOf(finger), to = fingers.lastIndexOf(finger)
    // A barre can pass behind a higher fret, but never an open or lower note.
    for (let i = from + 1; i <= to; i++) {
      const sameFinger = fingers[i] === finger
      assert(sameFinger ? frets[i] === frets[from] : Number(frets[i]) > Number(frets[from]),
        label + ' conflicting barre on finger ' + finger + ', string ' + (6-i))
    }
  }
}

function auditGrips({ bars, grips, tuning, capo = 1, simplified = {} }) {
  // The source lists open MIDI notes from string 1 to 6. Grips run from 6 to 1.
  assert(tuning.length === 6 && tuning.every((n,i) => Number.isInteger(n) &&
    (i === 0 || tuning[i-1] > n)), 'Expected six open MIDI notes, high to low')
  assert(Number.isInteger(capo) && capo >= 0, 'Invalid capo')
  const open = [...tuning].reverse()
  const changes = bars.flatMap(({ bar, chords }) => {
    assert(Array.isArray(chords) && chords.length, 'Missing chords at bar ' + bar)
    return chords
  })
  const symbols = new Set(changes)
  assert.deepEqual(new Set(Object.keys(grips)), symbols, 'Missing or unused grips')
  let simpleCount = 0
  for (const symbol of symbols) {
    const { name, frets, fingers, simple = false } = grips[symbol]
    const label = symbol + ' (' + name + ' ' + frets + ')'
    checkFingers(label, frets, fingers)
    const notes = open.flatMap((n,i) => frets[i] === 'x' ? [] : [n + capo + Number(frets[i])])
    assert(notes.length, label + ' has no sounding strings')
    const actual = { bass:Math.min(...notes) % 12, tones:classes(notes) }
    assert.deepEqual(actual, chord(name, capo), label + ' does not match its shape name or bass')
    const score = chord(symbol)
    assert.equal(simple, Object.hasOwn(simplified, symbol), label + ' unexpected simplification flag')
    if (simple) {
      assert.equal(name, simplified[symbol], label + ' unapproved substitution')
      assert([...actual.tones].every(n => score.tones.has(n)), label + ' non-chord tone')
      assert.notDeepEqual(actual, score, label + ' unnecessary simplification flag')
      simpleCount++
    } else {
      assert.deepEqual(actual, score, label + ' concert pitches or bass differ from score')
    }
  }
  return { bars:bars.length, changes:changes.length, shapes:symbols.size, simplified:simpleCount }
}

function auditLuft({ bars = require('./luft.json').bars, grips = require('./luft_grips.json'),
  tuning = require('./luft-guitar.json').tuning } = {}) {
  const result = auditGrips({ bars, grips, tuning, capo:1, simplified:{ 'Ab/Db':'G', Dbmaj9:'Cadd9' } })
  assert.deepEqual(result, { bars:53, changes:74, shapes:34, simplified:2 }, 'Luft P1 coverage')
  for (const { bar, chords } of bars.slice(0, 8)) {
    for (const symbol of chords) {
      const { frets, fingers } = grips[symbol]
      assert(frets[4] === '3' && fingers[4] === '3', 'Bar ' + bar + ' lost ring finger on string 2 fret 3')
    }
  }
  return result
}

// For a new song, resolve JSON paths beside its practice config. No audio or
// browser is required. A missing shape or unplayable stroke fails the preflight.
function previewConfig(file) {
  const fs = require('node:fs'), path = require('node:path')
  const config = JSON.parse(fs.readFileSync(file, 'utf8'))
  const read = key => JSON.parse(fs.readFileSync(path.resolve(path.dirname(file), config[key]), 'utf8'))
  const song = read('score'), track = read('guitar'), grips = read('grips')
  const { capo, simplified = {}, beats = [0] } = config
  const result = auditGrips({ bars:song.bars, tuning:track.tuning, grips, capo, simplified })
  assert(Number.isInteger(capo) && Number.isFinite(song.duration) && song.duration > 0, 'capo or duration')
  let prev = -Infinity
  for (const b of song.bars) {
    assert(b.chords.length === b.chordTimes.length && b.at === b.chordTimes[0], 'chordTimes '+b.bar)
    for (const t of b.chordTimes) {
      assert(Number.isFinite(t) && t > prev && t < song.duration, 'chord order '+b.bar)
      prev = t
    }
    if (b.chords.length === 1) assert(beats.every(i=>Number.isFinite(b.pulse[i])), 'pulse '+b.bar)
  }
  prev = -Infinity
  for (const n of track.notes) {
    assert(n.t >= prev && n.t < n.e && n.e <= song.duration, 'note timing '+n.t)
    assert(track.tuning[n.s-1] + n.f === n.m, 'fret/MIDI mismatch '+n.t)
    prev = n.t
  }
  const {tracks} = require('./grip_engine.cjs').makePractice(song,track,{
    capo, grips, beats:bar=>bar.chords.length === 1 ? beats : []
  })
  const equivalent = tracks.actual.flatMap(g=>g.notes)
  assert.equal(equivalent.length,track.notes.length)
  return { ...result, capo, strums:tracks.full.length, strokes:tracks.original.length,
    pitches:equivalent.length, outside:equivalent.filter(n=>n.outside).length }
}

module.exports = { auditGrips, auditLuft, previewConfig }
if (require.main === module) {
  if (process.argv[2]) console.log('Practice grips OK', previewConfig(process.argv[2]))
  else console.log('Luft grips OK (capo 1, ring finger held bars 1-8)', auditLuft())
}
