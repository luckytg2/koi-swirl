"""Cut the silence before each watch sound and bring them to an even level. The sounds are CC0 recordings."""
import array, sys, wave
for path in sys.argv[1:]:
    with wave.open(path) as w:
        info = w.getparams(); a = array.array('h', w.readframes(info.nframes))
    peak = max(map(abs, a)); start = next(i for i, v in enumerate(a) if abs(v) > peak * .08)
    start = max(0, start - info.framerate // 200); gain = 26000 / peak
    cut = array.array('h', (int(v * gain) for v in a[start:]))
    for i in range(min(64, len(cut))): cut[i] = cut[i] * i // 64          # no click at the start
    with wave.open(path, 'wb') as w:
        w.setparams(info._replace(nframes=len(cut))); w.writeframes(cut.tobytes())
