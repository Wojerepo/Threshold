# Making a set of levels

Several people can add levels at once. Each works on one set (`a` to `k`) and touches only these files:

| File | Holds |
|---|---|
| `packages/content/src/sets/floors_<set>.ts` | The levels. Split into `sets/<set>/level_N.ts` if long, and import them here |
| `packages/content/src/sets/keys_<set>.ts` | One key per level |
| `packages/content/src/sets/creatures_<set>.ts` | New creatures and their archive entries |
| `packages/shared/src/props_<set>.ts` | New landmarks: size, solidity, loot, `hide: true` if a player can hide in it |
| `packages/client/src/render/places_<set>.ts` | The model for each of those landmarks, how high it hangs, the light it gives |

**Read first:** `packages/content/src/floors/helpers.ts` (the room builder), `floors/level_33.ts` and `level_36.ts` (indoor), `level_80.ts` and `level_46.ts` (open country), `level_37.ts` (water, `pristine`), `render/places.ts` (models), `packages/shared/src/content-types.ts` (every field), `content/src/entities.ts` and the start of `content/src/archive.ts` (creatures and how entries are written).

## What a finished level has

- 10 to 14 rooms: one with `role: 'threshold'` whose first door is `n0`, several ordinary ones, at least one `role: 'anomaly'` (props marked with `anomaly('orb')`, `'stairs_nowhere'`, `'wrong_clock'` or another existing slug), one `role: 'deep'` with `minDepth: 5`. Usually an `outpost` with M.E.G. things in it. 2 to 4 doors a room.
- 3 to 5 rooms marked `doc: true`.
- A look of its own: palette, light, fog, ambience, footsteps, and 2 to 4 landmarks made for it. Two levels must never be mistaken for each other in a screenshot. Only surfaces flagged `tint` take the palette colour strongly; wallpaper, brick, rock and wood keep most of their own.
- Creatures that belong there (`spawns`), at sensible depths. Prefer the existing ones (`content/src/entities.ts` and `sets/creatures_*.ts`). Add a new one only when the level is known for it.
- `loot: stock([...], {...})` listing every container kind its props use, plus finds that suit the place.
- `unlock`: a key, how many documented subjects it needs, a hint that says where the key is.
- `killEvent`, `radio`, `megCache`, `outpost`, `scarcity`, `danger`, `quirks`, `runSeconds`, `canonNote` in your own words, `wikiUrl`.

## Rules

- Rooms are flat and their floor is y = 0. Anything up to 1.5 m tall can be jumped onto; taller things block.
- Keep the way between doors walkable. `along`, `row`, `grid` and `scatter` skip doorways by themselves; `put` and `wall` do not.
- Keep one room under about 60,000 vertices. No model over about 6,000 unless there is only one of it.
- `rooms` is multiplied by 1.6. Use 18 to 28 for ordinary rooms and 8 to 12 for rooms 80 m long.
- Text is plain, dry and slightly wrong. No jokes that explain themselves, no em dashes, no real brands, films, games, songs or living people. Never copy wiki prose.
- Never name another video game anywhere.
- New creature: build its model with `art/creatures/beings.py` (people-shaped) or `beasts.py` (the rest). Until then, borrow one with `look: { like: 'entity.hound', ... }`, a `tint` and a `scale`, and pick the `behavior` closest to it. It needs an `archive.entity.<slug>` entry.

## Things to do, and things that happen

A floor is not only rooms. `FloorDef.jobs` and `FloorDef.events` (types `JobDef` and `HazardDef` in `content-types.ts`, examples in `content/src/jobs.ts`, engine in `sim/src/jobs.ts`) are plain data:

- **Job**: `count` copies of a prop are put in different rooms by the engine. Players work each by hand, in any order or in a stamped order, with or without an item used up. Finishing it can open a locked prize somewhere deep, bring the lights back, buy quiet, buy time, or call company. You may use your own prop for `prop` and `prize.prop` (the prop gets `on` in its context once worked, `locked` while the prize is shut).
- **Event**: on its own clock the level warns everyone, then for a while one thing is a bad idea: moving, standing up, showing a light, being in the dark, being outdoors, being alone, not being hidden. It can hurt, wear on the mind, or tell everything where you are. `look` changes the picture: `dark`, `red`, `flash`, `quake`, `fog`.
- **Guns** live in `content/src/arms.ts`. `ARMORY` is the loot table for soldiers' lockers; give a floor `loot: { armory: ARMORY }` and props with `loot: 'armory'` (`gun_safe`, `weapon_rack`).
- Test yours with `tests/arms.test.ts`, which plays every job and event on every floor.

## Learned the hard way

- Something standing in a sunk pool is drawn at the bottom unless its name contains `tile_block`, `tile_plinth`, `float_ring` or `buoy`.
- A `water.rect` of 0.2 m or less outdoors shows its edges. Model a puddle instead.
- `T.paintmetal` is chipped and rusty even on `pristine` levels. Use `T.flat` with gloss for clean metal and plastic.
- Glossy floors outdoors reflect an indoor room. Keep them matte.
- `wallTex: 'field'` with a sky turns that level's indoor rooms into wood panelling.
- Search every existing `props*.ts` before naming a prop. `tests/names.test.ts` catches clashes.

## Check it

```
pnpm typecheck
pnpm validate
npx vitest run tests/content.test.ts
```

Then look at every room. The viewer:

```
cd packages/client/src/render/harness && npx vite build --outDir <your scratch folder>/hv --emptyOutDir --base ./
```
