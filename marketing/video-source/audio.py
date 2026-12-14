import json, numpy as np, wave, subprocess
SR = 44100
tl = json.load(open('timeline.json')); S = {s['id']: s for s in tl['scenes']}
TOTAL = tl['total']; N = int(TOTAL * SR) + SR
taps = json.load(open('taps.json'))

def env(n, a=0.005, d=0.3):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)

def tone(freq, length, decay, harm=((1, 1), (2, .35), (3, .12))):
    n = int(length * SR); t = np.arange(n) / SR
    w = sum(g * np.sin(2 * np.pi * freq * h * t) for h, g in harm)
    return w * env(n, .004, decay)

def add(buf, sig, at, gain):
    i = int(at * SR)
    if i < 0 or i >= len(buf): return
    j = min(len(buf), i + len(sig)); buf[i:j] += sig[:j - i] * gain

# ---------- music: soft plucked progression C G Am F, 96 bpm ----------
mus = np.zeros(N)
beat = 60 / 96
midi = lambda m: 440 * 2 ** ((m - 69) / 12)
prog = [[48, 55, 64, 67], [43, 50, 59, 62], [45, 52, 60, 64], [41, 48, 57, 60]]  # C, G, Am, F
arp = [0, 1, 2, 3, 2, 1, 2, 3]
t = 0.0; bar = 0
end_music = TOTAL - 0.5
while t < end_music:
    ch = prog[bar % 4]
    add(mus, tone(midi(ch[0] - 12 + 12), 4 * beat * 1.2, 1.6, ((1, 1), (2, .2))), t, .22)       # bass
    for k, idx in enumerate(arp):
        add(mus, tone(midi(ch[idx] + 12), .9, .35), t + k * beat / 2, .10 if k % 2 == 0 else .07)  # pluck
    t += 4 * beat; bar += 1
# gentle fade in/out
fade = np.ones(N); fi = int(1.2 * SR); fade[:fi] = np.linspace(0, 1, fi)
fo0 = int((TOTAL - 3) * SR); fade[fo0:] = np.linspace(1, 0, N - fo0).clip(0)
mus *= fade

# ---------- sound effects ----------
sfx = np.zeros(N)
click = tone(1500, .08, .018, ((1, 1),)) + tone(900, .08, .025, ((1, .6),))
for tt in taps: add(sfx, click, tt, .35)
chime = np.concatenate([tone(1047, .5, .18), np.zeros(1)])
def ding(at, g=.3):
    add(sfx, tone(1047, .7, .22), at, g); add(sfx, tone(1568, .7, .25), at + .09, g * .9)
def sparkle(at):
    for i, f in enumerate([1319, 1568, 2093, 2637]): add(sfx, tone(f, .5, .15), at + i * .06, .18)
def whoosh(at):
    n = int(.7 * SR); x = np.random.default_rng(1).standard_normal(n)
    # band-ish filter via cumulative moving average + envelope rise/fall
    k = 12; x = np.convolve(x, np.ones(k) / k, 'same')
    e = np.sin(np.linspace(0, np.pi, n)) ** 2
    add(sfx, x * e, at, .35)
def bubble(at):
    n = int(.16 * SR); t = np.arange(n) / SR
    f = 500 + 900 * t / .16
    add(sfx, np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .003, .06), at, .3)

P = S['problem']
for d in (1.75, 3.25, 4.75): bubble(P['start'] + P['voAt'] + d)
whoosh(S['reveal']['start'] - .4); sparkle(S['reveal']['start'] + .35)
ding(S['approve']['start'] + 3.65)
sparkle(S['levels']['start'] + .8)            # time skip / level 16
ding(S['levels']['start'] + 7.45)             # reward bought
for d in (2.75, 4.85, 7.95): ding(S['games']['start'] + d, .25)
ding(S['report']['start'] + 4.05)             # bonus stars
whoosh(S['end']['start'] - .4); sparkle(S['end']['start'] + .3)

# ---------- voice ----------
voice = np.zeros(N)
for s in tl['scenes']:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', s['vo'] + '.mp3', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
    v = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768
    add(voice, v, s['start'] + s['voAt'], 1.0)
peak = np.abs(voice).max(); voice *= 0.85 / peak

# duck music under voice
act = np.convolve((np.abs(voice) > .02).astype(float), np.ones(int(.25 * SR)) / int(.25 * SR), 'same')
duck = 1 - .45 * np.clip(act * 3, 0, 1)
mix = voice + sfx * .8  # no background music
mix /= max(1, np.abs(mix).max() / .95)
pcm = (mix * 32767).astype(np.int16)
with wave.open('mix.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('audio seconds', len(pcm) / SR)
