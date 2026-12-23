// Test browsers wait for a free place (GZ_SLOTS, default 2 per machine) so parallel runs never starve the PC. First come, first served.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const gone = (f) => { try { fs.unlinkSync(f); } catch { /* somebody else removed it */ } };

export async function takeSlot(max = Number(process.env.GZ_SLOTS || 2), name = 'browser') {
  const dir = path.join(os.tmpdir(), 'greyzone-slots'), line = path.join(dir, `${name}.q`); fs.mkdirSync(line, { recursive: true });
  const mine = `${Date.now()}.${process.pid}`, ticket = path.join(line, mine); fs.writeFileSync(ticket, ''); let held = null;
  process.on('exit', () => { gone(ticket); if (held) gone(held); }); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1));
  const first = () => { for (const q of fs.readdirSync(line).sort((a, b) => Number(a.split('.')[0]) - Number(b.split('.')[0]))) { if (q === mine) return true; if (alive(Number(q.split('.')[1]))) return false; gone(path.join(line, q)); } return true; };
  // optional gate for turns between several programs: while gate.on is fresh, places are only given out as long as gate.open exists
  const gate = () => { try { return Date.now() - fs.statSync(path.join(dir, 'gate.on')).mtimeMs > 20000 || fs.existsSync(path.join(dir, 'gate.open')); } catch { return true; } };
  for (let waited = 0; ; waited++) {
    if (first() && gate()) for (let i = 0; i < max; i++) {
      const f = path.join(dir, `${name}.${i}`);
      try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); held = f; gone(ticket); const late = setTimeout(() => { console.error('(test browser held for too long: giving the place back)'); process.exit(3); }, Number(process.env.GZ_SLOT_MIN || 15) * 60000); late.unref(); return () => { clearTimeout(late); gone(f); held = null; }; } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        try { const pid = Number(fs.readFileSync(f, 'utf8')); if (pid && !alive(pid)) gone(f); } catch { /* raced with the owner */ }
      }
    }
    if (waited === 0) console.error('(waiting for a free test browser …)');
    await new Promise((r) => setTimeout(r, 700));
  }
}
