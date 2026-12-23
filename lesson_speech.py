import sys,json
from faster_whisper import WhisperModel
model=WhisperModel('small',device='cpu',compute_type='int8',local_files_only=True)
segs,_=model.transcribe(sys.argv[1],language=sys.argv[3] if len(sys.argv)>3 else None,vad_filter=True,beam_size=2,condition_on_previous_text=False)
with open(sys.argv[2],'w',encoding='utf8') as out:
 for s in segs: print(round(s.start,1),s.text,file=out,flush=True)

