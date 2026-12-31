# Canonical content ids (append-only)

Ids are permanent. Never rename or reuse one; retire by leaving it in place. Systems code refers to the ids below, so they must exist.

## Items the simulation refers to by name
Starter / systems: `item.food.canned_beans` `item.food.crackers` `item.water.clean_bottle` `item.water.dirty_bottle` `item.water.almond` `item.junk.empty_bottle`
`item.water.purification_tabs` `item.food.spoiled_mush` `item.medical.bandage` `item.medical.first_aid` `item.medical.sedatives` `item.medical.antibiotics`
`item.power.battery` `item.power.fuel_can` `item.power.fuel_cell` `item.power.generator_part`
`item.tool.flashlight` `item.tool.crowbar` `item.tool.repair_kit` `item.tool.camera` `item.tool.video_camera` `item.tool.scanner` `item.tool.film` `item.tool.beacon` `item.tool.portable_stove` `item.tool.portable_purifier`
`item.weapon.box_cutter` `item.weapon.extinguisher` `item.weapon.pipe_wrench` `item.weapon.nail_gun` `item.weapon.fire_axe` `item.weapon.kitchen_knife` `item.weapon.cleaver` `item.weapon.frying_pan` `item.weapon.pool_pole` `item.weapon.chain` `item.weapon.baton` `item.weapon.pistol` `item.weapon.kalthoff` `item.weapon.letter_opener` `item.weapon.stapler` `item.weapon.welding_torch` `item.weapon.spear` `item.weapon.net_pole` `item.weapon.chlorine` `item.weapon.pool_hook` `item.weapon.glitched_pipe` `item.weapon.null_blade`
`item.ammo.pistol` `item.ammo.nails` `item.ammo.kalthoff`
`item.tech.spray` `item.tech.fire_salt` `item.tech.greek_fire` `item.tech.radio` `item.tech.relay` `item.tech.party_cake` `item.tech.noisemaker`
`item.component.scrap` `item.component.wiring` `item.component.cloth` `item.component.glass` `item.component.electronics` `item.component.jelly`
`item.cable.short` `item.cable.extension` `item.cable.outlet_strip`
`item.pack.rig_basic` `item.pack.rig_meg` `item.pack.backpack_school` `item.pack.backpack_hiker` `item.pack.backpack_meg`
`item.research.document_page` `item.research.entity_sample` `item.research.water_sample`
Keys: `item.key.level_<n>` for 0 1 2 3 5 6 7 8 9 10 11 12 15 16 17 18 19 20 24 28 31 33 34 36 37 40 41 43 46 48 49 52 56 57 78 80 84 94 97 98 118 128 144 151 211 214 217 240 261 304 318 333 361 377 13 14 21 22 23 25 26 27 29 30 32 35 42 44 45 47 68 92 113 129 157 170 180 184 185 188 197 208 290 469 607 682 688 808 828 902 903 974 (Level 4 needs none).
Weapons and ammunition are in `packages/content/src/arms.ts`, armour in `armour.ts`, the second round of items, clothes and furniture in `items_more.ts`, `gear_more.ts` and `furniture_more.ts`.
Blueprints: `item.blueprint.<slug>`.

## Furniture (carry items)
`furniture.desk.office` `furniture.chair.office` `furniture.cabinet.filing` `furniture.cooler.water` `furniture.vending.machine` `furniture.plant.potted` `furniture.shelf.metal` `furniture.locker.steel`
`furniture.generator.portable` `furniture.table.workbench` `furniture.table.folding` `furniture.bed.frame` `furniture.mattress.single` `furniture.couch.threeseat` `furniture.chair.armchair` `furniture.chair.wooden`
`furniture.lamp.floor` `furniture.lamp.desk` `furniture.rug.woven` `furniture.tv.crt` `furniture.fridge.basic` `furniture.freezer.chest` `furniture.stove.electric` `furniture.hydroponics.tray` `furniture.radio.tabletop` `furniture.battery.bank` `furniture.purifier.unit`
Anomalous: `furniture.fridge.anomalous` `furniture.lamp.anomalous` `furniture.locker.anomalous` `furniture.generator.anomalous`

## Floors
`floor.level_0 _1 _2 _3 _4 _5 _6 _7 _8 _9 _10 _11 _16 _17 _20 _31 _33 _34 _36 _37 _40 _46 _52 _80 _128`. Module ids: `room.level_<n>.<slug>`; the entry module of each floor is `room.level_<n>.threshold` with role `threshold`.

## Entities
`entity.smiler` `entity.deathmoth_male` `entity.deathmoth_female` `entity.mortisdoptera` `entity.troglosidae` `entity.clump` `entity.duller` `entity.hound` `entity.faceling` `entity.faceling_hostile` `entity.skin_stealer` `entity.partygoer` `entity.neighborhood_watch` `entity.the_thing_on_level_7` `entity.mangled` `entity.observer` `entity.window` `entity.false_puddle` `entity.stalker` `entity.moon_mite` `entity.blue_knight` `entity.collagen_leviathan` `entity.trenchcleaner` `entity.ghoul` `entity.animation` `entity.doll` `entity.effulgentine` `entity.toy_hound` `entity.guest_of_honour` `entity.show_host` `entity.attendant` `entity.shop_assistant` `entity.kitchen_moth` `entity.mouse` `entity.other_gnome`

## Archive
Entities `archive.entity.<slug>` (deathmoth sexes share `archive.entity.deathmoth`, facelings share `archive.entity.faceling`), rooms `archive.room.level_<n>.<slug>` (3 to 5 per floor),
anomalies `archive.anomaly.<slug>`: must include `asymmetric_door` `rearrangement` `threshold` `phenomenon_15` `dead_light` `looping_hall` `stairs_nowhere` `static_tear` `wrong_clock` `orb`,
resources `archive.resource.<item id without the "item." prefix>`.

Army caches share five room entries on every floor: `archive.room.arms_cage` `quartermaster` `checkpoint` `billet` `dump`; their modules are `room.level_<n>.<slug>` with role `arms`.

## Milestones
`milestone.<slug>`
