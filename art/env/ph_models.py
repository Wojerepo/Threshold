"""Poly Haven models used as props/items. target = PROPS footprint (w,d,h) or None (own size). rot = degrees about Z in Blender (front must end at -Y)."""
# out: (slug, object-name regex or None, rot, tris, tex, options)
PROPS = {
 'desk': ('metal_office_desk', {}), 'chair_a': ('painted_wooden_chair_01', {}), 'chair_b': ('dining_chair_02', {}), 'armchair_a': ('ArmChair_01', {}), 'armchair_b': ('modern_arm_chair_01', {}),
 'couch_a': ('sofa_02', {}), 'couch_b': ('Sofa_01', {}), 'round_table': ('round_wooden_table_01', {}), 'nightstand': ('painted_wooden_nightstand', {}),
 'dresser_a': ('painted_wooden_cabinet', {}), 'dresser_b': ('GothicCommode_01', {}), 'bookshelf': ('wooden_bookshelf_worn', {}), 'shelf_a': ('worn_metal_rack', {}), 'shelf_b': ('steel_frame_shelves_01', {}),
 'barrel_a': ('Barrel_02', {}), 'barrel_b': ('barrel_03', {}), 'toolbox': ('metal_toolbox', {}), 'generator': ('portable_generator', {}), 'stove': ('electric_stove', {}), 'tv': ('television_02', {}),
 'desk_lamp': ('industrial_pipe_lamp', {}), 'plant': ('potted_plant_01', {}), 'trash_can': ('metal_trash_can', {}), 'extinguisher': ('korean_fire_extinguisher_01', {}), 'street_lamp': ('street_lamp_01', {}),
 'rock_a': ('boulder_01', {}), 'rock_b': ('namaqualand_boulder_05', {}), 'boulder': ('namaqualand_boulder_04', {}), 'dead_tree': ('dead_tree_trunk_02', {}), 'car_b': ('covered_car', {}), 'suitcase': ('vintage_suitcase', {}),
 'bench': ('painted_wooden_bench', {}), 'float_ring': ('lifebuoy', {}), 'radio_set': ('vintage_radio_transceiver', {}), 'ammo_crate': ('wooden_crate_01', {}), 'generator_large': ('old_military_compressor', {}), 'cardboard_boxes': ('cardboard_box_01', {}),
}
PARTS = ['barrel_stove', 'bench_vice_01', 'old_gas_mask']
ITEMS = {'crowbar': 'crowbar_01', 'pipe_wrench': 'pipe_wrench', 'fire_axe': 'wooden_axe', 'extinguisher': 'korean_fire_extinguisher_01', 'flashlight': 'small_plastic_torch', 'jug': 'plastic_bottle_gallon', 'fuel_can': 'metal_jerrycan', 'bat': 'baseball_bat',
 'hammer': 'cross_pein_hammer', 'knife': 'fish_knife', 'cleaver': 'machete', 'pan': 'brass_pan_01', 'welding_torch': 'propane_torch_02', 'lantern': 'Lantern_01', 'apple': 'food_apple_01', 'potato': 'sweet_potato', 'circuit': 'circuit_board', 'wall_clock': 'wall_clock', 'duck': 'rubber_duck_toy',
 'tape': 'medical_tape', 'search_lamp': 'pastic_torch_6v', 'notebook': 'binder_notebook'}
