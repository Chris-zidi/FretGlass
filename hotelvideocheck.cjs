// Browser contract for BV1Bw4m1k7N5. Keep hotelcheck.cjs for the studio chart.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { notes, starts, duration } = require('./hotel-video.json')
const url = (process.env.FRET_URL || 'http://127.0.0.1:48631/') + '?song=hotel'

function checkChart() {
  assert.equal(starts.length, 42)
  assert.equal(notes.filter(n => n.bar <= 24).length, 214)
  const ends = new Map()
  for (const [i, n] of notes.entries()) {
    assert(n.t >= starts[n.bar - 1] && n.t < (starts[n.bar] ?? duration))
    assert(n.e > n.t && n.e <= duration && (i === 0 || notes[i-1].t <= n.t))
    assert((ends.get(n.s) ?? 0) <= n.t, 'same string reused at ' + n.t)
    ends.set(n.s, n.e)
    assert.equal(n.m, [0,64,59,55,50,45,40][n.s] + n.f)
    assert(!n.voice, 'studio harmony in video chart')
    for (const path of [n.slide, n.bend]) {
      if (!path) continue
      assert.equal(path[0][0], 0)
      assert.equal(path.at(-1)[0], 1)
      path.forEach(([u, d], j) => {
        assert(Number.isFinite(d) && (!j || path[j-1][0] < u))
        if (path === n.slide) assert(n.f + d >= 0 && n.f + d <= 24)
      })
    }
  }
}

// Capture scheduled Web Audio pitch, including the initial pitch on a mid-note seek.
function capture() {
  window.curves = []
  const changes = new WeakMap()
  for (const key of ['setValueAtTime', 'linearRampToValueAtTime']) {
    const fn = AudioParam.prototype[key]
    AudioParam.prototype[key] = function(value, at) {
      if (!changes.has(this)) changes.set(this, [])
      changes.get(this).push(value)
      return fn.call(this, value, at)
    }
  }
  const start = OscillatorNode.prototype.start
  OscillatorNode.prototype.start = function(at) {
    curves.push({ freq:this.frequency.value, cents:changes.get(this.detune) || [] })
    return start.call(this, at)
  }
}
async function main() {
  checkChart()
  const b = await chromium.launch({ channel:'chrome' })
  try {
    const p = await b.newPage({ viewport:{width:1366,height:900} })
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    p.setDefaultTimeout(8000)
    await p.addInitScript(capture)
    await p.goto(url)
    await p.waitForFunction(() => window.__fretHotel?.().video)
    const state = () => p.evaluate(() => __fretHotel())
    const seek = time => p.locator('#seek').evaluate((el, time) => {
      el.value = time
      el.dispatchEvent(new Event('input'))
      return {
        dots: [...document.querySelectorAll('#neck circle[data-fret]')].map(el => [+el.dataset.string,+el.dataset.fret]),
        rise: +document.querySelector('#bendTrack').getAttribute('aria-valuenow'),
        action: document.querySelector('#bendAction').textContent,
        degree: document.querySelector('#playedName').textContent,
        detail: document.querySelector('#detail').textContent,
        chord: document.querySelector('#voicing').textContent
      }
    }, time)
    const attack = () => p.evaluate(() => {
      const play = document.querySelector('#play')
      window.curves = []
      play.click()
      play.click()
      return window.curves
    })
    assert.equal((await state()).rows, notes.length)
    assert(await p.isHidden('#hotelVoices'))
    assert(await p.isHidden('#hotelKey'))
    assert.equal(await p.textContent('#mix option:first-child'), '主奏分轨')
    assert.match(await p.textContent('#chordSource'), /1 = D/)
    assert.deepEqual((await seek(3)).dots, [])
    assert(!notes.some(n => n.review && !n.dead))
    assert.deepEqual((await seek(4.75)).dots, [[3,3]])
    assert.deepEqual((await seek(5.14)).dots, [[3,11]])
    assert.deepEqual((await seek(22.26)).dots, [[1,10]])
    assert.deepEqual((await seek(22.43)).dots, [])
    assert.deepEqual((await seek(24.60)).dots, [[3,17]])
    assert.equal((await seek(54.84)).dots.length, 2)
    const ring = await seek(55.14)
    assert.deepEqual(ring.dots, [[2,17]])
    assert.match(ring.detail,/2 弦 17 品/)
    assert.equal((await seek(71.45)).dots.length, 2)
    assert.deepEqual((await seek(71.64)).dots, [[3,9]])
    const up = await seek(6)
    assert.equal(up.chord, 'Bm')
    assert.deepEqual(up.dots, [[2,12]])
    assert.equal(up.degree, '1')
    assert.equal(up.rise, 3)
    assert.equal(up.action, '稳住')
    const release = await seek(6.64)
    assert(release.rise > 0 && release.rise < 3)
    assert.equal(release.action, '回落')
    assert.deepEqual((await seek(11.916)).dots, [])
    assert.match((await seek(11.916)).detail,/闷音/)
    assert.equal((await seek(33.72)).dots.length, 2)
    assert.match((await seek(35.56)).detail,/推揉/)
    assert((await seek(36.39)).dots[0][1] > 12)
    const high = await seek(61.19), low = await seek(61.26)
    assert.deepEqual(high.dots, [[3,15]])
    assert.deepEqual(low.dots, high.dots)
    assert(Math.abs(high.rise-low.rise) > .3)
    assert.deepEqual((await seek(89)).dots, [[1,18]])
    assert.equal((await seek(135.3)).dots.length, 2)
    await p.click('#hotelSections button:nth-child(3)')
    assert.equal((await state()).bar, 18)
    await p.click('#hotelHalf')
    await p.click('#hotelLoop')
    await p.waitForFunction(() => __fretHotel().time>57.6 && document.querySelector('#level').value>.01)
    assert.deepEqual((await state()).loop, starts.slice(17,19))
    const a = await p.evaluate(() => __fretAudio())
    assert(a.src.endsWith('bv-solo.mp3') && a.rate === .5 && a.pitch)
    await p.click('#play')
    await p.selectOption('#mix', {index:1})
    await seek(5.57)
    const start = (await attack())[0]
    assert(Math.abs(start.freq - 493.883) < .1)
    assert(start.cents.includes(300) && start.cents.at(-1) === 0)
    await seek(6)
    assert.equal((await attack())[0].cents[0],300)
    await seek(34.688)
    const multi = (await attack())[0].cents
    assert(multi.length>15 && multi.at(-1)===900)
    await seek(60.663)
    assert((await attack())[0].cents.length > 30)
    await p.selectOption('#hotelEdition','studio')
    assert(!(await state()).video && await p.isVisible('#hotelVoices'))
    await p.selectOption('#hotelEdition','video')
    assert.equal((await state()).voice,-1)
    await p.click('#red')
    assert(await p.isHidden('#hotelTools'))
    await p.goto(url+'&bar=11')
    await p.waitForFunction(() => window.__fretHotel?.().bar === 11)
    for (const width of [1024,768,390]) {
      await p.setViewportSize({width,height:900})
      await seek(35.56)
      const size = await p.locator('#bendGauge').boundingBox()
      assert(size && size.x >= 0 && size.x + size.width <= width+1, 'gauge overflow at '+width)
    }
    assert.deepEqual(errors,[])
    console.log('hotelvideocheck OK', starts.length, 'bars', notes.length, 'events, pitch, vibrato, slide, mute, chord, audio, bar loop, edition, widths')
  } finally { await b.close() }
}
main().catch(e => { console.error(e); process.exitCode=1 })
