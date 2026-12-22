"""What goes into the prop pack of the 宇宙基地 map (shared by models.py and modelpack.py).

name: (source, node filter, triangles, texture px, kind, options)
  source  'ph:<asset>' Poly Haven (CC0) · 'nasa:<file>' NASA 3D Resources (public domain)
  kind    'solid' opaque atlas · 'plant' cut-out atlas · 'flat' colours / AO baked into the vertices
"""
P = {
    # ---- furniture, storage
    'desk': ('ph:metal_office_desk', None, 3000, 512, 'solid', {}),
    'stool': ('ph:metal_stool_02', None, 1100, 256, 'solid', {}),
    'barchair': ('ph:bar_chair_round_01', None, 2200, 256, 'solid', {}),
    'shelf': ('ph:steel_frame_shelves_02', None, 1500, 256, 'solid', {}),
    'shelfwide': ('ph:steel_frame_shelves_03', None, 3000, 512, 'solid', {}),
    'rack': ('ph:worn_metal_rack', None, 2200, 512, 'solid', {}),
    'wheelchair': ('ph:wheelchair_01', None, 5000, 512, 'solid', {}),
    'pillow_a': ('ph:throw_pillows_01', ['pillow01'], 700, 256, 'solid', {}),
    'pillow_b': ('ph:throw_pillows_01', ['pillow02'], 700, 256, 'solid', {}),
    # ---- workshop
    'toolchest': ('ph:metal_tool_chest', None, 2200, 512, 'solid', {}),
    'toolcart': ('ph:tool_cart', None, 5000, 512, 'solid', {}),
    'toolbox': ('ph:metal_toolbox', None, 1900, 256, 'solid', {}),
    'drillpress': ('ph:drill_press_01', None, 5000, 512, 'solid', {}),
    'vice': ('ph:bench_vice_01', None, 1200, 256, 'solid', {}),
    'weldcart': ('ph:portable_welding_cart', None, 5000, 512, 'solid', {}),
    'handtruck': ('ph:hand_truck', None, 2200, 256, 'solid', {}),
    'storagecart': ('ph:industrial_storage_cart', None, 4000, 512, 'solid', {}),
    'wrench_a': ('ph:combination_wrench', None, 300, 128, 'solid', {}),
    'wrench_b': ('ph:adjustable_wrench', None, 420, 128, 'solid', {}),
    'screwdriver': ('ph:screwdriver', None, 260, 128, 'solid', {}),
    'multimeter': ('ph:retro_multimeter', None, 2000, 256, 'solid', {}),
    'circuit': ('ph:circuit_board', None, 1800, 256, 'solid', {}),
    # ---- boxes, tanks
    'crate_a': ('ph:plastic_crate_01', None, 1800, 256, 'solid', {}),
    'crate_b': ('ph:plastic_crate_02', None, 1500, 256, 'solid', {}),
    'crate_c': ('ph:plastic_crate_03', None, 1800, 256, 'solid', {}),
    'bin': ('ph:industrial_pastic_container', None, 1800, 256, 'solid', {}),
    'tub': ('ph:plastic_container', None, 1200, 256, 'solid', {}),
    'carton': ('ph:cardboard_box_01', None, 1200, 256, 'solid', {}),
    'medbox': ('ph:medical_box', None, 1300, 256, 'solid', {}),
    'food_milk': ('ph:long_life_food', ['milk'], 260, 256, 'solid', {'tex': 'food'}),
    'food_tomato': ('ph:long_life_food', ['tomatoes'], 260, 256, 'solid', {'tex': 'food'}),
    'food_beans': ('ph:long_life_food', ['beans'], 260, 256, 'solid', {'tex': 'food'}),
    'food_sardine': ('ph:long_life_food', ['sardines'], 220, 256, 'solid', {'tex': 'food'}),
    'propane': ('ph:propane_tank', None, 1300, 256, 'solid', {}),
    'lpg': ('ph:small_lpg_tank', None, 1600, 256, 'solid', {}),
    'jerrycan': ('ph:metal_jerrycan', None, 1600, 256, 'solid', {}),
    'barrel': ('ph:barrel_03', None, 1400, 512, 'solid', {}),
    'trashcan': ('ph:metal_trash_can', ['metal_trash_can_handle', 'metal_trash_can_lid', '=metal_trash_can'], 1800, 256, 'solid', {}),
    'trashbag': ('ph:trashbag', None, 900, 256, 'solid', {}),
    # ---- electrics
    'powerbox': ('ph:power_box_01', None, 2200, 512, 'solid', {}),
    'utilbox': ('ph:utility_box_01', None, 2000, 512, 'solid', {}),
    'utilbox_b': ('ph:utility_box_02', None, 2200, 512, 'solid', {}),
    'camera': ('ph:security_camera_01', None, 1600, 256, 'solid', {}),
    'searchlight': ('ph:portable_searchlight', None, 1900, 256, 'solid', {}),
    'firealarm': ('ph:fire_alarm', None, 700, 128, 'solid', {}),
    # ---- desk top
    'laptop': ('ph:classic_laptop', ['=classic_laptop', 'classic_laptop_screen'], 2200, 512, 'solid', {}),
    'clipboard': ('ph:clipboard', None, 600, 256, 'solid', {}),
    'binder': ('ph:binder_notebook', ['=binder_notebook'], 1300, 256, 'solid', {'tex': 'binder'}),
    'binder_shut': ('ph:binder_notebook', ['binder_notebook_closed'], 700, 256, 'solid', {'tex': 'binder'}),
    'papers': ('ph:office_notepads', ['a4_stack'], 100, 256, 'solid', {'tex': 'notes'}),
    'paper_a': ('ph:office_notepads', ['a4_a'], 80, 256, 'solid', {'tex': 'notes'}),
    'paper_b': ('ph:office_notepads', ['a4_c'], 80, 256, 'solid', {'tex': 'notes'}),
    'notepad': ('ph:office_notepads', ['yellow_pad'], 100, 256, 'solid', {'tex': 'notes'}),
    'gamepad': ('ph:gamepad', None, 1300, 256, 'solid', {}),
    'dartboard': ('ph:dartboard', None, 900, 256, 'solid', {}),
    'microwave': ('ph:vintage_microwave', None, 1800, 512, 'solid', {}),
    # ---- laboratory
    'microscope': ('ph:industrial_microscope', None, 3200, 512, 'solid', {}),
    'chem_a': ('ph:chemistry_set', ['bottle_dark_a', 'bottle_dark_b'], 900, 256, 'solid', {'tex': 'chem'}),
    'chem_b': ('ph:chemistry_set', ['=chemistry_set_clamp_stand', '=chemistry_set_clamp'], 700, 256, 'solid', {'tex': 'chem'}),
    # ---- garden, farm
    'tray': ('ph:seeding_tray_01', None, 900, 256, 'solid', {}),
    'wateringcan': ('ph:watering_can_metal_01', None, 1400, 256, 'solid', {}),
    'compost': ('ph:compost_bag_02', None, 1300, 256, 'solid', {}),
    'fern_a': ('ph:fern_02', ['fern_02_a'], 1600, 512, 'plant', {'tex': 'fern'}),
    'fern_b': ('ph:fern_02', ['fern_02_b'], 1600, 512, 'plant', {'tex': 'fern'}),
    'fern_c': ('ph:fern_02', ['fern_02_c'], 1600, 512, 'plant', {'tex': 'fern'}),
    'calathea_a': ('ph:calathea_orbifolia_01', ['_01_a'], 2600, 512, 'plant', {'tex': 'cala'}),
    'calathea_b': ('ph:calathea_orbifolia_01', ['_01_c'], 2600, 512, 'plant', {'tex': 'cala'}),
    'anthurium_a': ('ph:anthurium_botany_01', ['_01_a'], 3200, 512, 'plant', {'tex': 'anth'}),
    'anthurium_b': ('ph:anthurium_botany_01', ['_01_c'], 3200, 512, 'plant', {'tex': 'anth'}),
    'pachira_a': ('ph:pachira_aquatica_01', ['bark_a', 'leaves_a'], 6500, 512, 'plant', {'tex': 'pach'}),
    'pachira_b': ('ph:pachira_aquatica_01', ['bark_c', 'leaves_c'], 6500, 512, 'plant', {'tex': 'pach'}),
    'iceplant': ('ph:crystalline_iceplant', ['_a_LOD0', '_b_LOD0'], 1800, 256, 'plant', {'tex': 'icep'}),
    'nettle': ('ph:nettle_plant', ['tall_a'], 2600, 256, 'plant', {'tex': 'nett'}),
    'periwinkle': ('ph:periwinkle_plant', ['_01_LOD0'], 2600, 256, 'plant', {'tex': 'peri'}),
    'shrub_a': ('ph:shrub_03', ['shrub_03_a'], 2100, 256, 'plant', {'tex': 'shr3'}),
    'shrub_b': ('ph:shrub_03', ['shrub_03_c'], 2100, 256, 'plant', {'tex': 'shr3'}),
    'sorrel_a': ('ph:shrub_sorrel_01', ['_k'], 400, 256, 'plant', {'tex': 'sorr'}),
    'sorrel_b': ('ph:shrub_sorrel_01', ['_b'], 400, 256, 'plant', {'tex': 'sorr'}),
    'pottedplant': ('ph:potted_plant_04', ['dirt', 'plant', 'pot'], 2600, 512, 'plant', {}),
    'quiver': ('ph:quiver_tree_02', None, 16000, 1024, 'plant', {'keep': True}),
    # ---- NASA (public domain)
    'sev': ('nasa:Space Exploration Vehicle', None, 26000, 2048, 'solid', {'bump': 0.02}),
    'suit_z2': ('nasa:Z2 Spacesuit', None, 9000, 1024, 'solid', {'bump': 0.01}),
    'suit_mk3': ('nasa:Mark III Spacesuit', None, 9000, 0, 'flat', {}),
    'dsn': ('nasa:Deep Space Network 34-meter', None, 24000, 0, 'flat', {}),
    'insight': ('nasa:InSight Cruise Lander (panels deployed)', None, 22000, 0, 'flat', {}),
    'robonaut': ('nasa:Robonaut 2', None, 9000, 0, 'flat', {}),
    'canadarm': ('nasa:Space Shuttle Remote Manipulator System (Canadarm)', None, 6000, 0, 'flat', {}),
}


SIZES = {'solid': 4096, 'plant': 2048}
# plain materials for 'flat' models: 4 x 4 swatches of 32 px — (roughness, metal)
SWATCH = [(0.45, 0.05), (0.7, 0.0), (0.9, 0.0), (0.3, 0.9), (0.5, 0.85), (0.2, 0.0), (0.25, 1.0), (0.6, 0.4)]
