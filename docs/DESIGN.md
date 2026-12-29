# Design, as built

The original design document is the specification. This page maps each of its sections to the code and states the behaviour that shipped. Update it when behaviour changes.

| Spec | Where | As built |
|---|---|---|
| 2.1 Platform | `packages/desktop`, `client`, `server` | Electron shell, Three.js (WebGL 2) client, Node server on Colyseus, SQLite through `node:sqlite`, IndexedDB for solo |
| 2.2 Lobbies | `packages/server/src/lobby.ts`, `client/src/net` | Up to 6, five-letter codes, host-authoritative at 20 Hz, 60 s reconnect, WebRTC voice, radios |
| 2.3 Saves | `packages/shared/src/save.ts`, `saves/`, `tests/saves.test.ts` | Schema 5. Ids only, unknown ids quarantined and restored, migrations tested on fixtures, backup before migrating |
| 3, 7 Threshold | `packages/sim/src/world.ts` | One door, open to come and go until closed at the console. Optional limit, a random 15 to 30 minutes (`HOLDS`), with 90 s of warning by light, sound and compass. A new layout every time it opens, which then holds still until the door seals. Caches turn up again somewhere in the new layout. Relay |
| Trails | `packages/sim/src/trail.ts` | The door's signal reaches 3 rooms, each extender 4 more, an anchor beacon 6. Past that the compass and radios are dead. 60 m guide rope that leads home, glowsticks, chalk arrows |
| 4 Survival | `world.ts` `tickPlayer`, `sanity` | Food empties in 28 min, water in 18 min, separate killers. Sanity is never sent to the client as a number |
| 5 Inventory | `shared/src/grid.ts`, `client/src/ui/inventory.ts` | Pockets, rig, backpack, secure pouch, hands, stash. 30 kg hard cap. Seven worn slots around the character; see `GEAR.md` |
| 6 Weapons | `content/src/items.ts` | Improvised first. Pistol and Kalthoff ammo is loot only |
| 8 Base | `sim/src/hub.ts` | Free placement, cables wired by hand at the machine (`cord` in `hub.ts`) or on the plan, outlet limits, voltage drop, brownout, blackout, breaches. 29 pieces to build and upgrade on a half-metre grid. A reinforced core in four sizes, and ground around it to dig out in 1.5 m sections (`shared/src/bunker.ts`): 16, 36, 64 or 110 of them depending on the core. Papers, paint, floors and ceilings per part of the base (`shared/src/finishes.ts`), ceiling 2.9 to 3.8 m |
| 9 Terminal | `hub.ts` `rollCatalog` | Flat weighted roll of 4 to 8, price always above resale value (validated) |
| 10 Generation | `sim/src/worldgen.ts` | Directed room graph. About 32 to 49 rooms. Every room always has a route home, tested over 60 seeds per floor and after every rearrangement |
| 11 Look | `client/src/render`, `client/src/ui` | Stencil portals, scanned CC0 materials, baked soft light and torch shadows, skinned and dressed characters, one corruption struct, per-floor palettes, camcorder HUD. Art is built by scripts in `art/`; see `ART_PIPELINE.md` |
| 12 Audio | `client/src/audio` | All synthesised; captions for every meaningful cue |
| 14 Floors | `content/src/floors` | 0 to 11, 16, 17, 20, 31, 33, 34, 36, 37, 40, 46, 52, 80, 128 |
| 15 Entities | `content/src/entities.ts`, `sim/src/ai.ts` | 19, each with its own state machine rules |
| 16 Research | `hub.ts` `document`, `world.ts` `subjectFor` | Photo, video and scan with quality gates; 105 Archive entries; 57 recipes; 21 blueprints |
| 19 Accessibility | `client/src/ui/settings.ts` | Warning, glitch slider, no-flicker mode, motion options, mask edges on or off, captions, colour modes, difficulty modifiers |
