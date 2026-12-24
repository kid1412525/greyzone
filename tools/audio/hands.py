"""Weapon handling: magazines, slides, bolts, pumps, cylinders — real takes of the firearm library, brought up close.

Every sound = the recorded part (EQ, transient, light saturation) + the hand / cloth that causes it, and for the parts that
strike home a short low knock (the gun's own body, which the room microphones of the library hardly picked up).
"""
from kit import *

GEAR = F(405043)      # climbing gear and straps being handled


def near(x, low=1.5, mud=-3.0, pres=3.0, air=2.0, att=3.0, drive=1.3):
    x = hp(n1(x), 80, 2)
    x = transient(x, att, -1.0)
    x = eq(x, ('low', 190, low), ('peak', 480, mud, .9), ('peak', 3400, pres, .8), ('high', 9000, air), ('high', 4300, -3))        # (the last one: above 4 kHz the hands give way to somebody walking)
    return sat(n1(x) * 1.4, drive)


def rub(seed, dur=.34, g=1.0):
    """cloth / glove under the action: two or three moves of their own, not one breath"""
    r = rng(seed + 500)
    E = best(GEAR, 14, -26, .1, .5)
    L, t = [], 0.0
    for k in range(3 if r.random() < .5 else 2):
        y = lp(hp(E[(seed + 5 * k) % len(E)], 300, 1), 5600, 1)[:int(r.uniform(.07, .14) * SR)]
        L.append((fade(y, .012, .05), t * 1000, -r.uniform(0, 5) if k else 0))
        t += len(y) / SR + r.uniform(.02, .07)
    return lay(*L)[:int(max(dur, t) * SR)] * g


def still(x, over=6.0, k=.9, lo=2500):
    """thin lines in a recording (a buckle singing, a whistle of the microphone) come down to their surroundings, so that no pitch repeats under every step"""
    from scipy.ndimage import median_filter
    N = 4096
    P = np.sqrt(signal.welch(np.pad(mono(x), N), SR, nperseg=N)[1] + 1e-16)
    ex = np.clip(20 * np.log10(P / (median_filter(P, 41) + 1e-9)) - over, 0, 30)
    ex[:int(lo / SR * N)] = 0
    ex = np.convolve(ex, np.ones(3) / 1.6, 'same')
    h = np.roll(np.fft.irfft(amp(-np.clip(ex * k + np.where(ex > .5, over * .8, 0), 0, 34))), N // 2) * np.hanning(N)
    return signal.fftconvolve(x, h, 'full')[N // 2:N // 2 + len(x)]


def knock(f0=170, f1=95, t60=.05):
    return thump(.09, f0, f1, .009, t60, 1.3, .0006)


def snd(parts, dur, i, body=None, cloth=-20, seed=0, sp=1.0, low=1.5):
    """parts: [(take, event, ms, dB)] on one clock"""
    L = []
    for k, e, t, g in parts:
        y = near(rate(ev(R(k), e, gap=.35, maxd=.8, thr=-24), sp), low)
        L.append((y, t, g))
    y, t0, _ = L[-1]
    if body is not None:       # the blow belongs to the loudest moment of the take
        L.append((knock(*body), t0 + 1000 * int(np.argmax(env_ms(y, 3))) / SR - 1, -9))
    if cloth is not None:
        L.append((rub(seed + i * 3), 0, cloth))
    x = lay(*L)
    return finish(x, dur, .001, min(.14, dur * .4), hpf=70)


# class: magazine out, magazine in, pull, release, drop, dry — lists of takes [(take, event)], speed, low shelf, knock
CLS = {
    'pistol': dict(out=[('X_3', 0), ('X_5', 0), ('X_5', 1)], ins=[('X_2', 0), ('X_4', 0), ('X_4', 1)], pull=[('X_6', 0), ('X_6', 1), ('X_7', 0)], rel=[('X_9', 1), ('X_10', 0), ('X_11', 0)],
                   drop=[('X_15', 0), ('X_16', 0), ('X_17', 0)], dry=[('X_18', 0), ('X_19', 0), ('X_19', 2)], sp=1.0, low=1.0, kn=(210, 130, .035)),
    'revolver': dict(out=[('V_9', 0), ('V_14', 0), ('V_0', 0)], ins=[('V_10', 0), ('V_15', 0), ('V_1', 0)], pull=[('V_6', 0), ('V_7', 0)], rel=[('V_8', 0), ('V_12', 0)],
                     drop=[('V_12', 0), ('V_1', 0)], dry=[('V_5', 0), ('V_8', 0)], sp=.94, low=2.0, kn=(190, 115, .04)),
    'smg': dict(out=[('G_9', 0), ('P_7', 0), ('F_3', 0)], ins=[('G_8', 0), ('P_6', 0), ('F_4', 0)], pull=[('G_2', 0), ('G_10', 0), ('P_0', 0)], rel=[('G_3', 0), ('P_1', 0)],
                drop=[('G_3', 0), ('P_8', 0)], dry=[('G_7', 0), ('P_5', 0)], sp=1.05, low=1.5, kn=(190, 115, .04)),
    'rifle': dict(out=[('D_3', 0), ('D_3', 1), ('D_3', 2)], ins=[('D_4', 0), ('D_2', 1), ('D_2', 2)], pull=[('D_6', 0), ('D_9', 0)], rel=[('D_7', 0), ('D_10', 0)],
                  drop=[('D_11', 0), ('D_12', 0), ('D_13', 0)], dry=[('D_16', 0), ('D_21', 0)], sp=1.0, low=2.0, kn=(165, 95, .05)),
    'battle': dict(out=[('C_11', 0), ('W_3', 0), ('W_5', 0)], ins=[('C_10', 0), ('W_2', 0), ('W_4', 0)], pull=[('C_0', 0), ('C_12', 0), ('U_3', 0)], rel=[('C_1', 0), ('C_13', 0), ('U_4', 0)],
                   drop=[('U_2', 0), ('C_13', 0)], dry=[('C_7', 0), ('U_6', 0)], sp=.95, low=3.0, kn=(145, 80, .06)),
    'lmg': dict(out=[('C_11', 0), ('N_3', 0)], ins=[('C_10', 0), ('N_2', 0)], pull=[('C_12', 0), ('C_0', 0)], rel=[('C_13', 0), ('C_1', 0)], drop=[('U_2', 0), ('C_1', 0)], dry=[('C_7', 0), ('C_9', 0)],
                sp=.84, low=4.0, kn=(125, 68, .08)),
    'bolt': dict(out=[('W_3', 0), ('W_5', 0), ('N_11', 0)], ins=[('W_2', 0), ('W_4', 0), ('N_10', 0)], pull=[('W_8', 0), ('W_7', 0)], rel=[('W_11', 0), ('W_12', 0)], drop=[('W_12', 0), ('T_5', 0)],
                 dry=[('W_13', 0), ('T_7', 0)], sp=.94, low=2.5, kn=(155, 88, .055)),
    'pump': dict(out=[('N_3', 0)], ins=[('N_2', 0)], pull=[('O_4', 0), ('H_4', 0)], rel=[('O_5', 0), ('H_5', 0)], drop=[('O_5', 0), ('K_5', 0)], dry=[('O_8', 0), ('H_8', 0)], sp=.95, low=3.0, kn=(150, 85, .06)),
}
SEED = {k: 7 * i for i, k in enumerate(CLS)}


def _reg(c):
    g = CLS[c]
    sd = SEED[c]

    @recipe(f'hand/mag_out_{c}', len(g['out']))
    def f(i):   # catch, then the magazine sliding free
        k, e = g['out'][i]
        return snd([(k, e, 0, 0)], .44 if c != 'lmg' else .52, i, None, -17, sd, g['sp'], g['low'])

    @recipe(f'hand/mag_in_{c}', len(g['ins']))
    def f(i):   # in, seated with the palm
        k, e = g['ins'][i]
        return snd([(k, e, 0, 0)], .56 if c != 'lmg' else .62, i, g['kn'], -19, sd + 3, g['sp'], g['low'])

    @recipe(f'hand/charge_pull_{c}', len(g['pull']))
    def f(i):
        k, e = g['pull'][i]
        return snd([(k, e, 0, 0)], .42, i, None, -20, sd + 5, g['sp'], g['low'])

    @recipe(f'hand/charge_release_{c}', len(g['rel']))
    def f(i):
        k, e = g['rel'][i]
        return snd([(k, e, 0, 0)], .28, i, g['kn'], None, sd, g['sp'], g['low'])

    @recipe(f'hand/slide_drop_{c}', len(g['drop']))
    def f(i):
        k, e = g['drop'][i]
        return snd([(k, e, 0, 0)], .30, i, g['kn'], None, sd, g['sp'], g['low'])

    @recipe(f'hand/dry_{c}', len(g['dry']))
    def f(i):
        k, e = g['dry'][i]
        return snd([(k, e, 0, 0)], .16, i, None, None, sd, g['sp'], g['low'] * .5)


for _c in CLS:
    _reg(_c)


def cycle(parts, i, sp, low, kn, dur, gap=None):
    """open … close, timed for the animation (the game calls it once per shot)"""
    L = []
    for j, (k, e, t, g) in enumerate(parts):
        y = near(rate(ev(R(k), e, maxd=.5), sp), low)
        L.append((y, t, g))
        if j in (len(parts) - 1, 1):
            L.append((knock(*kn), t + 2, -10))
    L.append((rub(40 + i * 2, .4), 0, -21))
    return finish(lay(*L), dur, .001, .16, hpf=65)


@recipe('hand/pump', 4)
def f(i):
    a, b = [('O_4', 'O_5'), ('H_4', 'H_5'), ('K_4', 'K_5'), ('O_0', 'O_1')][i]
    return cycle([(a, 0, 0, -1), (b, 0, 165 + 12 * (i % 3), 0)], i, 1.04, 3.0, (150, 82, .06), .56)


@recipe('hand/bolt_cycle', 3)
def f(i):
    up, back, fwd, dn = [('W_6', 'W_9', 'W_12', 'T_6'), ('T_1', 'T_3', 'T_5', 'B_6'), ('M_2', 'M_4', 'M_6', 'M_7')][i]
    return cycle([(up, 0, 0, -5), (back, 0, 95, -1), (fwd, 0, 340, -2), (dn, 0, 520, -1)], i, 1.02, 2.5, (150, 85, .055), .86)


@recipe('hand/shell_insert', 5)
def f(i):
    k, e = [('O_3', 0), ('O_3', 1), ('H_3', 1), ('H_3', 0), ('K_3', 1)][i]
    return snd([(k, e, 0, 0)], .34, i, (180, 110, .035), -18, 60, 1.0, 2.0)


@recipe('hand/selector', 4)
def f(i):
    k, e = [('D_19', 0), ('D_20', 0), ('C_4', 2), ('D_19', 2)][i]
    return snd([(k, e, 0, 0)], .12, i, None, None, 0, [1, 1, 1.1, 1.05][i], .5)


@recipe('hand/raise_rifle', 4)
def f(i):   # sling and gear, the gun settling into the shoulder
    E = best(GEAR, 16, -26, .1, .6)
    a, b = E[(i * 3) % len(E)], E[(i * 3 + 7) % len(E)]
    st = near(ev(R('D_18'), i % 3, maxd=.25), 1)
    return finish(lay((lp(a, 7500, 1), 0, -2), (lp(b, 6000, 1), 90, -6), (st, 190, -12), (knock(150, 90, .05), 194, -12)), .5, .004, .2, hpf=70)


@recipe('hand/raise_pistol', 3)
def f(i):
    E = best(GEAR, 16, -26, .1, .6)
    return finish(lay((hp(lp(E[(i * 4 + 1) % len(E)], 7000, 1), 250, 1), 0, -2), (near(ev(R('X_24'), 0, maxd=.2)), 120, -10)), .34, .003, .14, hpf=100)


@recipe('hand/ads', 4)
def f(i):   # sling against the sleeve
    E = best(GEAR, 16, -28, .1, .5)
    y = lp(hp(E[(i * 5 + 2) % len(E)], 220, 1), 4200, 1)
    return finish(transient(y, -4, 0), .24, .012, .12, hpf=120)


@recipe('hand/gear', 12)
def f(i):   # one jolt of pouches, buckles and sling: layered under running steps, landing, reloading. Every take another stretch, another speed, no singing buckle
    r = rng(i + 640)
    E = best(GEAR, 26, -28, .09, .5)
    a, b = E[(i * 2 + 1) % len(E)], E[(i * 5 + 9) % len(E)]
    y = still(rate(a, r.uniform(.80, 1.12)))
    y = eq(hp(y, 260, 1), ('peak', 5200, -4 + r.uniform(-2, 2), .8), ('high', 7500, -7))
    return finish(lay((y, 0, 0), (lp(still(rate(b, r.uniform(.8, 1.1))), 4200, 1), r.uniform(22, 58), r.uniform(-9, -5))), .28, .003, .14, hpf=180)


if __name__ == '__main__':
    run(sys.argv[1:])
