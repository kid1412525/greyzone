// Written by tools/guns/files.mjs — do not edit.
// Models with two files: <name>.glb for the hand and the bench, <name>_lo.glb for icons, racks, the ground and other people.
export const TWO_GUNS = new Set(['autoshot', 'autoshot_aa12', 'autoshot_usas', 'battle_fal', 'battle_m7', 'battle_mk17', 'dmr', 'dmr_m1a', 'dmr_mk20', 'lmg', 
  'pdw', 'pistol', 'pistol_deagle', 'pistol_g17', 'revolver', 'revolver_bhawk', 'revolver_raitei', 'rifle', 'rifle_44carb', 
  'rifle_g36c', 'rifle_hk416', 'shotgun', 'shotgun_db', 'shotgun_m1014', 'smg', 'smg_kb', 'smg_mpx', 'smg_sd', 'smg_vector', 
  'sniper', 'sniper_mk22', 'sniper_mrad', 'sniper_r700', 'sniper_sav110', 'sniper_ssg08', 'sniper_t5000', 'sniper_trg42']);
export const TWO_PARTS = new Set(['agrip', 'agrip_half', 'barrel_long', 'barrel_match', 'barrel_short', 'brake', 'combo', 'comp', 'drum556', 'drum762', 'drum9', 
  'h_band', 'h_band2', 'h_band3', 'h_clear', 'h_clear2', 'h_clear3', 'h_gel', 'h_kit', 'h_kit2', 'h_kit3', 'h_light', 'h_pain', 
  'h_pain2', 'h_pain3', 'h_stim', 'h_stim2', 'h_stim3', 'h_surg', 'h_surg2', 'h_surg3', 'hider', 'holo', 'hstop', 'laser', 'light', 
  'mag556_40', 'mag68_45', 'mag762', 'mag762_30', 'mag9p', 'opendot', 'pg_cqb', 'pg_ergo', 'pg_heavy', 'pg_rubber', 'pg_std', 
  'pg_thumb', 'prism', 'prism_slim', 'reddot', 'riser', 'scope', 'scope6', 'scope6_netsu', 'scope8', 'scope8_hoshimi', 'scope8_senri', 
  'scope_hayate', 'scope_kitsune', 'scope_slim', 'stk_adj', 'stk_adj_cheek', 'stk_adj_cqb', 'stk_adj_skel', 'stk_fixed', 'stk_fixed_pad', 
  'stk_fold', 'stk_heavy', 'stk_heavy_mono', 'stk_pistol', 'stubby', 'stubby_hip', 'supp', 't_flash', 't_frag', 't_knife', 't_smoke', 
  'tube', 'vgrip', 'vgrip_balance', 'vgrip_basic', 'vgrip_bipod', 'vgrip_heavy', 'vgrip_vstab', 'x_hakko_barrel', 'x_hakko_grip', 
  'x_hakko_pg', 'x_hakko_stock', 'x_hakko_supp', 'x_irons', 'x_irons_ka', 'x_irons_os', 'x_irons_sp', 'x_kb_barrel', 'x_kb_grip', 
  'x_kb_mag', 'x_kb_sight', 'x_kb_stock', 'x_kb_supp', 'x_kb_tac', 'x_m7_grip', 'x_m7_mag', 'x_m7_pg', 'x_m7_sight', 'x_m7_stock', 
  'x_m7_supp', 'x_mrad_grip', 'x_mrad_pg', 'x_mrad_sight', 'x_mrad_stock', 'x_mrad_supp', 'x_rasetsu_barrel', 'x_rasetsu_grip', 
  'x_rasetsu_pg', 'x_rasetsu_stock', 'x_rasetsu_tac', 'x_yoiyami_barrel', 'x_yoiyami_grip', 'x_yoiyami_mag', 'x_yoiyami_pg', 
  'x_yoiyami_stock', 'x_yoiyami_supp']);
export const TWO_BLADES = new Set(['balisong', 'bowie', 'hotblade', 'karambit', 'knife', 'machete', 'oboro', 'sledge', 'tanto', 'tomahawk', 'tsurara']);
// every close-combat weapon and every attachment that has a model of its own
export const BLADE_FILES = ['balisong', 'bowie', 'hotblade', 'karambit', 'knife', 'machete', 'oboro', 'sledge', 'tanto', 'tomahawk', 'tsurara'];
export const PART_FILES = ['agrip', 'agrip_half', 'barrel_long', 'barrel_match', 'barrel_short', 'brake', 'combo', 'comp', 'drum556', 'drum762', 'drum9', 
  'g_ammo', 'g_battery', 'g_card', 'g_cash', 'g_cig', 'g_circuit', 'g_coffee', 'g_defib', 'g_fuel', 'g_goldbar', 'g_hdd', 'g_key', 
  'g_laptop', 'g_radio', 'g_sake', 'g_tape', 'g_tea', 'g_tools', 'g_whiskey', 'g_wire', 'h_band', 'h_band2', 'h_band3', 'h_clear', 
  'h_clear2', 'h_clear3', 'h_gel', 'h_kit', 'h_kit2', 'h_kit3', 'h_light', 'h_pain', 'h_pain2', 'h_pain3', 'h_stim', 'h_stim2', 
  'h_stim3', 'h_surg', 'h_surg2', 'h_surg3', 'hider', 'holo', 'hstop', 'laser', 'light', 'mag556_40', 'mag68_45', 'mag762', 
  'mag762_30', 'mag9p', 'opendot', 'pg_cqb', 'pg_ergo', 'pg_heavy', 'pg_rubber', 'pg_std', 'pg_thumb', 'prism', 'prism_slim', 
  'reddot', 'riser', 'scope', 'scope6', 'scope6_netsu', 'scope8', 'scope8_hoshimi', 'scope8_senri', 'scope_hayate', 'scope_kitsune', 
  'scope_slim', 'stk_adj', 'stk_adj_cheek', 'stk_adj_cqb', 'stk_adj_skel', 'stk_fixed', 'stk_fixed_pad', 'stk_fold', 'stk_heavy', 
  'stk_heavy_mono', 'stk_pistol', 'stubby', 'stubby_hip', 'supp', 't_flash', 't_frag', 't_knife', 't_smoke', 'tube', 'vgrip', 
  'vgrip_balance', 'vgrip_basic', 'vgrip_bipod', 'vgrip_heavy', 'vgrip_vstab', 'x_hakko_barrel', 'x_hakko_grip', 'x_hakko_pg', 
  'x_hakko_stock', 'x_hakko_supp', 'x_irons', 'x_irons_ka', 'x_irons_os', 'x_irons_sp', 'x_kb_barrel', 'x_kb_grip', 'x_kb_mag', 
  'x_kb_sight', 'x_kb_stock', 'x_kb_supp', 'x_kb_tac', 'x_m7_grip', 'x_m7_mag', 'x_m7_pg', 'x_m7_sight', 'x_m7_stock', 'x_m7_supp', 
  'x_mrad_grip', 'x_mrad_pg', 'x_mrad_sight', 'x_mrad_stock', 'x_mrad_supp', 'x_rasetsu_barrel', 'x_rasetsu_grip', 'x_rasetsu_pg', 
  'x_rasetsu_stock', 'x_rasetsu_tac', 'x_yoiyami_barrel', 'x_yoiyami_grip', 'x_yoiyami_mag', 'x_yoiyami_pg', 'x_yoiyami_stock', 
  'x_yoiyami_supp'];
