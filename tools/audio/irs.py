"""Impulse responses of the game's spaces → out/ir/ir_<space>.wav (runtime reverb)."""
import os
import sys
from dsp import *
from spaces import build
OUT = os.environ.get('GZ_OUT', '/private/tmp/claude-501/s/760798487519/scratchpad/soundtest/out')
for k, x in build().items():
    e = env_ms(x, 20)
    n = min(len(x), np.nonzero(e > e.max() * amp(-62))[0][-1] + int(.05 * SR))
    save(f'{OUT}/ir/ir_{k}.wav', norm(fade(x[:n], 0, .06), -6))
