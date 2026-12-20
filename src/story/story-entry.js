// ============================================================
// GREYZONE — ストーリーモードの入口 (拠点ヘッダーの「ストーリー」ボタン).
// mountStoryButton(hideout): 射撃場ボタンの左に追加。モード名は STORY_MODE_NAME (story-data.js) の 1 か所。
// ============================================================
import { STORY_MODE_NAME, STORY_MODE_EN } from './story-data.js';

export function mountStoryButton(hideout) {
  const game = hideout.game;
  const deploy = hideout.root.querySelector('[data-deploy]');
  if (!game?.story || !deploy || hideout.root.querySelector('[data-story]')) return;
  const b = document.createElement('button');
  b.className = 'gz-range-btn gz-story-btn';
  b.dataset.story = '1';
  b.title = `${STORY_MODE_NAME}：通常のゲームとは別のキャンペーン（別セーブ・支給装備で出撃）`;
  b.innerHTML = `<b>${STORY_MODE_NAME}</b><em>${STORY_MODE_EN}</em>`;
  const range = hideout.root.querySelector('[data-range]');
  (range || deploy).parentElement.insertBefore(b, range || deploy);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (hideout.busy || hideout.mode !== 'menu') return;
    hideout.sfx?.('uiClick');
    game.story.openMenu();
  }, { signal: hideout.ac?.signal });
}
