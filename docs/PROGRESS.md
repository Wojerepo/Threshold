# Progress

**2026-12-30, 0.1.0.** Milestones 0 to 9 are playable. Milestone 10 is partly done.

| Milestone | State |
|---|---|
| 0 Foundation | Done |
| 1 Core loop | Done |
| 2 Multiplayer | Done, with invites and automatic port opening; tested with 6 simulated players, and with 2 real browsers on one machine |
| 3 Survival depth | Done |
| 4 Hub systems | Done, with building, upgrades, digging, finishes and hands-on wiring |
| 5 Research and Archive | Done |
| 6 Non-Euclidean and glitch | Done |
| 7 Content | Done, still growing: 108 floors, 1,371 authored rooms and 200 army caches, 62 entities, 556 items |
| 8 Terminal | Done |
| 9 Audio and polish | Built; needs human ears |
| 10 Hardening | Save tests, soak test, input fuzzing and dedicated server done. Cross-platform launch, signing and real-GPU performance open |

**Art pass:** scanned materials, modelled props, 17 creatures, two bodies, 46 worn models, 51 animation clips and a new renderer replaced the first version's generated look.

**Interface:** every screen is drawn as the thing it stands for. The level selector is a lever for somewhere random, with a tuning rack behind it for somewhere in particular.

**Power:** breaker box, generators that idle, wall switches, motion sensors, auto-start relay, load shedder, pedal generator.

**Movement:** jumping, including onto low things and across stepping stones.

**Open country:** Levels 24, 28, 41, 46, 48, 49, 80, 84, 94, 97, 98, 118, 128, 144, 217, 361 and 377 are wholly or partly outdoors, by day or night, with rooms up to 130 m long.

**The second thirty:** 20 more levels from the wiki (12, 15, 18, 19, 24, 28, 41, 43, 48, 49, 56, 57, 78, 84, 94, 97, 98, 118, 144, 151) and ten silly ones (211, 214, 217, 240, 261, 304, 318, 333, 361, 377), with 16 more creatures. Built from `docs/LEVEL_KIT.md`. Tested by automated players, not yet by people.

**With Astra:** new graphics for the player window, see `docs/handoff/ASTRA_PLAYER_WINDOW.md`.

**Next:** play it with people and tune, profile on an integrated GPU, launch the Windows and macOS builds, add a TURN option, outpost trading.

**Weapons:** 20 guns, 5 kinds of ammunition, reloads you walk through, and no counter. Armour, and army caches that can turn up on any floor.

**Things to do:** jobs with a locked prize, hazards on a clock, a bench that takes things apart, a catalogue shop, 14 emotes, a host console.

**Motion:** creatures plant their feet and carry weight, door leaves, lids, lamps, belts and clocks move, dropped things tumble. Trampolines throw you, and gravity can change by room or by event.
