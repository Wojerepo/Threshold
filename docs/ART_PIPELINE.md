# Art pipeline

Goal: believable, worn and interesting to look at. Grounded realism, NOT hyperrealism: solid shapes, rich surfaces and strong light matter more than micro-detail. Dated. Mundane first, wrong second. Analog found footage of real places. No stylised low-poly, no flat colour surfaces.

**Direction.** Heavy, tactile, used. Materials are layered: base, wear on edges, dirt in creases, dust on top, stains with a cause. Muted, slightly desaturated colour with a few honest accents (safety orange, hazard yellow, rust, enamel green). High-frequency scanned detail up close, clear readable shapes at distance. Fabric has weight, seams, stitching and folds; rubber is matte and scuffed; metal is chipped paint over primer over steel. Light is practical: a fixture you can see, falling off hard, with deep but readable shadow, haze and dust in the beams. The base is a cramped, improvised shelter: concrete, welded steel, timber props, tarps, pipes, cable runs, enamel lamps, stencilled crates, things repaired many times by people who live there. Gear is surplus and industrial, bulky and plausible, layered on the body.

## Sources (all free for commercial use; record every asset in `art/SOURCES.md` with URL + licence)
- Poly Haven and ambientCG (CC0): scanned PBR materials, scanned props, HDRIs. Fetch politely once, cache downloads outside the repo.
- MakeHuman base mesh, rig and targets (CC0 exports). CMU motion capture (free for any use).
- Everything else is modelled by us in Blender (`python3` has `bpy` 5.3) with scripts in `art/`.
Nothing with a non-commercial, no-derivatives, unclear or editorial licence. No brands, logos or recognisable product designs, no copies of designs from films, games or artworks.

## Output: `packages/client/public/art/` (committed, total budget 60 MB, no single file above 20 MB)
- `materials/<name>_{col,nrm,orm}.webp` 1024 px tileable. nrm = OpenGL tangent normal. orm = R occlusion, G roughness, B metalness. `materials.json`: `{ "<name>": { "metres": 2.0, "col":..., "nrm":..., "orm":..., "tint?": true } }` (metres = real size of one tile).
- `props/<PropKind>[_a|_b].glb` metres, +Y up, front faces +Z, origin at floor centre, footprint and height matching `PROPS` in `packages/shared/src/props.ts`. meshopt-compressed geometry, webp textures (512 to 1024), metallic-roughness PBR with normal maps, 1.5k to 12k triangles, one or two materials. `props.json`: `{ "<PropKind>": ["file.glb", ...] }`.
- `items/<item id>.glb` hand-held and ground items, same rules, real size, grip at origin with the handle along +Y and the business end up/forward (-Z).
- `characters/human.glb` one skeleton + body; `characters/<wear model>.glb` skinned to the same skeleton (same joint names and order); `characters/anims.glb` clips only.
- `creatures/<shape or entity slug>.glb` own skeleton and clips.
- `hdri/*.hdr|webp` small environment maps (256 to 512 px) for reflections: office, industrial, hotel, night, overcast, pool.

## Characters
Joints (names fixed): root, hips, spine, chest, neck, head, shoulder_l/r, upperarm_l/r, forearm_l/r, hand_l/r, thumb1..2_l/r, index1..2_l/r, fingers1..2_l/r, thigh_l/r, shin_l/r, foot_l/r, toe_l/r. Attach points as extra leaf joints: attach_hand_r, attach_hand_l, attach_back, attach_head, attach_chest, attach_hip_l, attach_hip_r. Height 1.78 m, T or A pose bind, +Z forward in glTF space.
`characters/characters.json`: `{ "wear": { "<model>": { "file": "...", "slot": "...", "hides": ["body region", ...] } }, "regions": [...], "clips": { "<clip>": { "loop": true, "speed": m/s of the stride } } }`. Body is split into regions (head, hair, neck, torso, upperarms, forearms, hands, hips, thighs, shins, feet) so covered skin is not drawn.
Every player ALWAYS wears a respirator (slot `head`).
Clips: idle, idle_look, walk, walk_back, strafe_l, strafe_r, run, crouch_idle, crouch_walk, downed_idle, downed_crawl, get_up, death, carry_idle, carry_walk, swing_1h, swing_2h, thrust, throw, aim_gun, fire_gun, reload, use_item, drink, pick_up, search, camera_hold, video_hold, show_id, revive, hide_idle, talk, flinch.
Creature clips: idle, move, hunt, attack, stunned, die (+ special ones as needed).

## Quality bar
Stop when it looks solid and characterful in game at normal viewing distance. Do not polish past that.
Look at every asset rendered next to a 1.78 m human before accepting it. Silhouette, proportion, bevels on every hard edge, material breakup (wear on edges, dust on tops, grime in creases), no visible tiling, no faceting on curves, no floating or intersecting parts.
