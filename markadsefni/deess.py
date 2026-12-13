# Kvikur s-dempari (ffmpeg 4.4 hefur engan adynamicequalizer). Hátíðnibandið (4,5–11 kHz) er lækkað aðeins þegar það
# rís yfir þröskuld miðað við heildarstyrk raddarinnar á sama augnabliki, svo s-hljóð dempast en röddin heldur skýrleika.
# Keyrt: python3 deess.py inn.wav út.wav [þröskuldur_dB=-14] [hámarkslækkun_dB=10]
import sys, numpy as np, subprocess
def load(f):
    raw = subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar","48000","-f","f32le","-"],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.float32).astype(np.float64)
def band(x, lo=4500, hi=11000, sr=48000):
    # Núllfasa bandsía með FFT (scipy ekki til staðar); mjúkar brúnir svo x − band sé hreint
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1/sr)
    m = np.clip((f-lo*0.8)/(lo*0.2), 0, 1) * np.clip((hi*1.2-f)/(hi*0.2), 0, 1)
    return np.fft.irfft(X*m, len(x))
def env(x, ms, sr=48000):
    n = max(1,int(sr*ms/1000)); k = np.ones(n)/n
    return np.sqrt(np.convolve(x**2, k, 'same') + 1e-12)
def deess(x, thr=-14.0, maxcut=10.0, sr=48000):
    hi = band(x)
    rest = x - hi
    eh, ea = env(hi, 6), env(x, 25)
    over = 20*np.log10(eh/ea) - thr             # dB yfir þröskuldi
    cut = np.clip(over, 0, maxcut)              # lækkun í dB
    cut = np.convolve(cut, np.ones(96)/96, 'same')  # ~2 ms mýking
    return rest + hi*10**(-cut/20), cut
def sib(x, sr=48000):
    hi = band(x)
    eh, ea = env(hi, 10), env(x, 25); m = ea > 0.02
    return np.percentile(20*np.log10(eh[m]/ea[m]), [50, 95, 99.5])
if __name__ == '__main__':
    x = load(sys.argv[1]); thr = float(sys.argv[3]) if len(sys.argv) > 3 else -14; mc = float(sys.argv[4]) if len(sys.argv) > 4 else 10
    y, cut = deess(x, thr, mc)
    print("s-mæling fyrir (p50/p95/p99.5 dB):", np.round(sib(x),1), " eftir:", np.round(sib(y),1), " mesta lækkun:", round(cut.max(),1))
    y = (np.clip(y, -1, 1)*32767).astype(np.int16)
    subprocess.run(["ffmpeg","-v","error","-y","-f","s16le","-ar","48000","-ac","1","-i","-",sys.argv[2]], input=y.tobytes(), check=True)
