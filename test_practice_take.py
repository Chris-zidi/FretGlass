"""Offline checks for the score/recording recipe. No GPU, network or private recordings."""
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import mido
import numpy as np
import soundfile as sf

import practice_take as job
import take_align
from take_reference import normalize


class PracticeTakeTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        self.midi = self.folder / 'source.mid'
        # The higher track comes first. One attack per quarter, two bars, two hands.
        data = mido.MidiFile(ticks_per_beat=480)
        for base in (67, 43):
            track = data.add_track()
            track.append(mido.MetaMessage('time_signature', numerator=3, denominator=4))
            track.append(mido.MetaMessage('key_signature', key='D'))
            for step in range(6):
                track.append(mido.Message('note_on', note=base+step, velocity=50))
                track.append(mido.Message('note_off', note=base+step, time=480))
        data.save(self.midi)

    def test_two_tracks(self):
        score = normalize(self.midi)
        self.assertEqual((score['tonic'],score['meter'],len(score['bars'])), (2,'3/4',2))
        self.assertEqual([(n['m'],n['h']) for n in score['notes'][:2]], [(43,0),(67,1)])

    def test_missing_meter(self):
        data = mido.MidiFile(self.midi)
        for track in data.tracks:
            track[:] = [e for e in track if e.type!='time_signature']
        data.save(self.midi)
        with self.assertRaisesRegex(ValueError, 'meter'):
            normalize(self.midi)

    def test_retry_does_not_reserve_name(self):
        args = SimpleNamespace(job='fresh-lesson', score=self.midi, audio=None, key=None,
                               title=None, check=False, publish=False)
        with patch.object(job,'WORK',self.folder), patch.object(job,'ROOT',self.folder):
            with self.assertRaisesRegex(SystemExit,'both'):
                job.process(args)
            folder = self.folder / args.job
            self.assertFalse(folder.exists())
            args.audio = self.folder / 'input.wav'
            sf.write(args.audio,np.zeros(8000),8000)
            config = job.recipe_for(args,folder)
            job.validate_inputs(config)
            args.audio.write_bytes(b'other edition')
            with self.assertRaisesRegex(SystemExit,'changed'):
                job.validate_inputs(config)
            args.audio = args.score = None
            args.key = 'C'
            with self.assertRaisesRegex(SystemExit,'Already configured'):
                job.recipe_for(args,folder)

    def test_separate_clocks_and_review(self):
        score = normalize(self.midi)
        source = self.folder / 'score.json'
        job.write(source,score)
        recipe = dict(title='Test',group='first-test',label='Test',score=str(source),
                      chords=['D','A'],lessons=[])
        with patch.object(take_align,'WORK',self.folder):
            for name,times in [('first-test',[.2,.7,1.3,2.1,2.8,3.3]),
                               ('next-test',[.4,.9,1.5,2.5,3.1,3.9])]:
                out = self.folder / name
                # Leave out one inner note. The other hand still anchors its onset.
                attacks = [dict(midi=n['m'],start=times[int(n['q'])],dur=.45,vel=60)
                           for n in score['notes'] if n['m']!=45]
                job.write(out/'amt.json',[attacks,[dict(start=.6,dur=2)]])
                sf.write(out/'piano.wav',np.zeros(40000),8000)
                chart = job.build(recipe,dict(id=name))
                self.assertEqual(chart['starts'],[times[0],times[3]])
                self.assertEqual(len(chart['notes']),12)
                self.assertEqual(job.read(out/'take-review.json')['missing'],[[1,times[2],45]])
                self.assertLess(chart['notes'][0]['touch'],chart['pedals'][0][1])


if __name__=='__main__':
    unittest.main()
