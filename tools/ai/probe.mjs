import { chromium } from 'playwright'; import { takeSlot } from '../slot.mjs';
const [url, map, js] = process.argv.slice(2); await takeSlot(); const B = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--enable-gpu', '--mute-audio'] }); const page = await B.newPage();
await page.goto(url); await page.waitForFunction(() => window.game?.titleMenu, null, { timeout: 90000 }); await page.waitForTimeout(1000);
console.log(JSON.stringify(await page.evaluate(async ([map, js]) => { const g = window.game; g.titleMenu?.dismiss?.(); g.raidPlan = null; await g.startRaid(map); await new Promise((r) => setTimeout(r, 3000)); return (0, eval)(js)(g); }, [map, js]), null, 1)); await B.close(); process.exit(0);
