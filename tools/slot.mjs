// Test browsers wait for a free place (GZ_SLOTS, default 2 per machine) so parallel runs never starve the PC.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

export async function takeSlot(max = Number(process.env.GZ_SLOTS || 2), name = 'browser') {
  const dir = path.join(os.tmpdir(), 'greyzone-slots'); fs.mkdirSync(dir, { recursive: true });
  for (let waited = 0; ; waited++) {
    for (let i = 0; i < max; i++) {
      const f = path.join(dir, `${name}.${i}`);
      try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); const free = () => { try { fs.unlinkSync(f); } catch { /* already gone */ } }; process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1)); return free; } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        try { const pid = Number(fs.readFileSync(f, 'utf8')); if (pid && !alive(pid)) fs.unlinkSync(f); } catch { /* raced with the owner */ }
      }
    }
    if (waited === 0) console.error('(waiting for a free test browser …)');
    await new Promise((r) => setTimeout(r, 700));
  }
}
