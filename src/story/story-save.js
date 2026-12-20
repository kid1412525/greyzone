// ============================================================
// GREYZONE — ストーリーモードのセーブ (通常のプロフィールとは別の localStorage キー).
// { v, clear: { missionId: { time, kills, deaths, at } }, docs: { docId: at }, cp: { missionId: objectiveIndex }, deaths: { missionId: n } }
// 通常側（倉庫・お金・レベル・図鑑・実績）には一切触れない。
// ============================================================
import { STORY_SAVE_KEY, CHAPTERS, MISSIONS } from './story-data.js';

function blank() { return { v: 1, clear: {}, docs: {}, cp: {}, deaths: {}, seenIntro: false }; }

export function loadStory() {
  const s = blank();
  try {
    const o = JSON.parse(localStorage.getItem(STORY_SAVE_KEY) || 'null');
    if (o && typeof o === 'object') {
      for (const k of ['clear', 'docs', 'cp', 'deaths']) if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) s[k] = o[k];
      s.seenIntro = !!o.seenIntro;
    }
  } catch (e) { /* ignore */ }
  return s;
}
export function saveStory(s) { try { localStorage.setItem(STORY_SAVE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } }
export function resetStory() { try { localStorage.removeItem(STORY_SAVE_KEY); } catch (e) { /* ignore */ } return blank(); }

/** 章の解放: 前の章の全ミッションをクリアしている（準備中の章は常に未解放）。 */
export function chapterUnlocked(s, chapter) {
  if (chapter.wip || !chapter.missions.length) return false;
  const i = CHAPTERS.indexOf(chapter);
  for (let j = 0; j < i; j++) { const c = CHAPTERS[j]; if (c.wip || !c.missions.length) continue; if (!c.missions.every((m) => s.clear[m.id])) return false; }
  return true;
}
/** ミッションの解放: 章が解放済みで、章内の前のミッションをクリア済み。 */
export function missionUnlocked(s, chapter, mission) {
  if (!chapterUnlocked(s, chapter)) return false;
  const i = chapter.missions.indexOf(mission);
  return chapter.missions.slice(0, i).every((m) => s.clear[m.id]);
}
export const chapterCleared = (s, c) => !c.wip && c.missions.length > 0 && c.missions.every((m) => s.clear[m.id]);
export const allCleared = (s) => MISSIONS.length > 0 && CHAPTERS.filter((c) => !c.wip && c.missions.length).every((c) => chapterCleared(s, c));
