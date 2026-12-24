"""all.py step[:name,name] … : run several pipeline steps in one process (one CPU slot), e.g. all.py irs hands steps:snow pack"""
import os
import runpy
import sys
import time
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, D)
for a in sys.argv[1:]:
    n, _, arg = a.partition(':')
    t, c = time.time(), time.process_time()
    sys.argv = [D + '/' + n + '.py'] + (arg.split(',') if arg else [])
    print(f'== {a}', flush=True)
    try:
        for m in [k for k, v in sys.modules.items() if (getattr(v, '__file__', None) or '').startswith(D) and k not in ('__main__', 'dsp', 'spaces')]:
            del sys.modules[m]
        runpy.run_path(sys.argv[0], run_name='__main__')
    except SystemExit:
        pass
    except Exception as e:
        import traceback
        traceback.print_exc()
        print('FAILED', a, e, flush=True)
    print(f'== {a} done in {time.time() - t:.0f} s (cpu {time.process_time() - c:.0f} s)', flush=True)
