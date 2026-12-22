import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt,numpy as np,json,wave
from pathlib import Path
plt.rcParams.update({'font.family':'Microsoft YaHei','axes.facecolor':'#101824','figure.facecolor':'#090d14','text.color':'#e3eef6','axes.labelcolor':'#b4c1cf','xtick.color':'#95a6bc','ytick.color':'#95a6bc','axes.edgecolor':'#263343','axes.unicode_minus':False})
s,a,v,d=np.loadtxt('sync.csv',delimiter=',').T
fig,ax=plt.subplots(3,1,figsize=(12,6.9),layout='constrained')
with wave.open('.local-work/lead.wav') as f:
 x=np.frombuffer(f.readframes(f.getnframes()),'<i2').astype(float).reshape(-1,2).mean(1)
x=x[:len(x)//441*441].reshape(-1,441)
z=(x*x).mean(1)**.5
ax[0].fill_between(np.arange(len(x))*.01,-z,z,color='#49bfb2')
ax[0].vlines(s,-z.max(),z.max(),color='#ffda87',lw=.65)
ax[0].set(xlim=(0,29),yticks=[],xlabel='片段时间（秒）')
ax[0].set_title('吉他分轨能量包络   /   金线为候选音起点，不代表逐音真值',loc='left')
q=json.loads(Path('.local-work/test.json').read_text())
sr,origin,offset=q['checks'][0][6:9]
waveform=np.array(q['audioSamples'])[:,1:].flatten()
time=np.arange(len(waveform))/sr+offset-origin
mask=(time>12)&(time<15.1)
ax[1].plot(time[mask],waveform[mask],color='#729ad9',lw=.45)
ax[1].vlines(a,-.08,.08,color='#ffcc73',label='合成起音')
ax[1].vlines(v,-.08,.08,color='#70efdf',linestyles='dashed',label='画面首帧')
ax[1].legend(ncol=2,loc='upper right')
ax[1].set(xlim=(12,15.1),yticks=[],xlabel='片段时间（秒）')
ax[1].set_title('浏览器合成波形   /   快速下行片段',loc='left')
ax[2].bar(np.arange(1,len(s)+1),d,color='#7bcdbf')
ax[2].axhline(0,color='#dfe8f4',lw=.6)
ax[2].set(xlabel='音符序号',ylabel='毫秒',xlim=(0,len(s)+1))
ax[2].set_title('画面首帧相对合成起音   /   绝对差中位数 %.1f ms     最大 %.1f ms   （不含外部声卡与扬声器）'%(np.median(abs(d)),max(abs(d))),loc='left')
plt.savefig('wave-report.png',dpi=125)
