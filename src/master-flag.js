// MASTER CUSTOM の公開の切り替え。ここだけを true にすると、専用パーツ15点（品・製作・モデルの読み込み）と完成の効果が一度に出る。
// 何も読み込まない小さなファイルにしてある（items.js からも master-custom.js からも読むため）。
export const MASTER_LIVE = false;
/** まだ出さないモデル（公開前は先読みしない） */
export const heldModel = (name) => !MASTER_LIVE && /^x_(rasetsu|hakko|yoiyami)_/.test(name);
