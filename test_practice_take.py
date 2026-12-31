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

    def test_review_keeps_clock_and_guards_other_takes(self):
        notes = [dict(bar=1,beat=0,q=0,m=m) for m in [50,55,64]]
        report = [dict(t=0,sec=1.4)]
        gaps = [[1,1.4,m] for m in [50,55,64]]
        decisions = [dict(bar=1,beat=0,sec=1.4,m=m,decision=c,reason='test')
                     for m,c in zip([50,55,64],['omit','keep','open'])]
        played,pending = take_align.apply_review(notes,report,gaps,decisions)
        self.assertEqual([n['m'] for n in played],[55,64])
        self.assertEqual(pending,[[1,1.4,64]])
        self.assertEqual(len(notes),3)
        with self.assertRaisesRegex(ValueError,'no longer matches'):
            take_align.apply_review(notes,report,gaps,[dict(decisions[0],sec=2.0)])
        with self.assertRaisesRegex(ValueError,'Whole attack'):
            take_align.apply_review(notes,report,gaps,[dict(d,decision='omit') for d in decisions])

    def test_group_hands_by_score_location(self):
        from take_review import hand_differences
        score = normalize(self.midi)
        keys = [dict(n) for n in reversed(score['notes'])]
        for n in keys:
            if n['bar']==2 and n['beat']==1:
                n['h']=1-n['h']
        groups = hand_differences(score,keys)
        self.assertEqual(len(groups),1)
        self.assertEqual([n['m'] for n in groups[0]],[47,71])
        with self.assertRaisesRegex(ValueError,'pitches'):
            hand_differences(score,keys[:-1])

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
                               title=None, check=False, publish=False, frames=False)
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
