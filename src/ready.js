// ============================================================
// GREYZONE — the picture opens when its material is there. Ground, walls, props, guns and people are first built with the simple look
// of the code and change over when their files arrive; the cover (#loading) stays on until that has happened, so nobody sees the change.
// This file has to be the first import of weapon-models.js: it counts every file three.js asks for, from the first one on.
// ============================================================
import { DefaultLoadingManager as LM } from 'three';

let open = 0, last = 0;
const { itemStart, itemEnd, itemError } = LM;
/** 取れなかったファイル（出撃の読み込みで原因を案内する）。cover() で空にする。 */
export const failed = new Set();
LM.itemError = (u) => { failed.add(u); itemError(u); };
LM.itemStart = (u) => { open++; last = performance.now(); itemStart(u); };
LM.itemEnd = (u) => { open = Math.max(0, open - 1); last = performance.now(); itemEnd(u); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Resolves when no file has been on its way for a moment (a model asks for its pictures only once it is here), or at the time `end`. */
export async function quiet(end) { while (performance.now() < end && (open || performance.now() - last < 120)) await sleep(40); return !open; }
/** p, but not longer than until `end`; a failure counts as arrived (the simple look stays). */
export const within = (p, end) => Promise.race([Promise.resolve(p).catch((e) => console.warn('[ready]', e)), sleep(Math.max(0, end - performance.now()))]);

let on = false; const late = [];      // on: put up by cover(); late: what waits for the picture
/** Now, or once the cover is off: messages and sounds nobody should miss. */
export const whenOpen = (fn) => { if (on) late.push(fn); else fn(); };
const el = () => (typeof document === 'undefined' ? null : document.getElementById('loading'));
/** Put the cover on at once; uncover() takes it off after the first pictures behind it have been drawn. */
export function cover(text = '素材を読み込み中…') { const l = el(); if (!l) return; failed.clear(); const m = l.querySelector('.l-msg'); if (m) m.textContent = text; l.style.transition = 'none'; l.classList.remove('done'); on = true; }
export const note = (text) => { const m = on && el()?.querySelector('.l-msg'); if (m) m.textContent = text; };
export async function uncover() { const l = el(); if (!l) return; await sleep(80); await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), sleep(400)]); l.style.transition = ''; l.classList.add('done'); on = false; for (const f of late.splice(0)) try { f(); } catch (e) { console.error('[ready]', e); } }
