# Known gaps

**Not verified**
- Frame rate on real graphics hardware. Only software rendering was available. Typical rooms are 25 to 46 draw calls and up to 310k triangles; the dead forest reaches 510k and was the slowest scene by far. Profile that one first.
- Whether it is fun. Balance came from bots and rules, not from people.
- How it sounds. Audio was checked for silence, clipping and errors, but nobody has listened to it.
- Windows and macOS packages were built on Linux and never launched. They are unsigned, so both systems will warn.
- Installers (NSIS, DMG), the GitHub workflow and the Dockerfile have never been run.
- Joining from a second physical machine, and voice between different networks. There is no TURN server, so voice can fail behind strict routers.
- Automatic port opening on a real router. It was tested against imitation routers, including ones that refuse, only allow permanent openings, or sit behind a shared address.
- How the open levels run on real graphics hardware. Grass is drawn in batches and skipped when out of view, but only software rendering was available.

- Run length and level size were just raised (15 to 30 minutes, about 60% more rooms). Loot, danger and hunger have not been rebalanced for it by people yet.

**Missing or simplified**
- M.E.G. outposts give rest, loot and blueprints, but there is no trading.
- Perspective tricks and gravity shifts (10.3) are limited to impossible room connections, loops and rearranging rooms.
- Levels 5, 6 and 37 have no creatures, following the spec's canon table.
- On the plan, the shortest cable that reaches is used. By hand, R swaps between the cables you own.
- Anti-cheat is limited to host authority, rate limits, input checks and movement budgets.
- No controller or touch support. No custom app icon.
- A new room can cause a short hitch when it first appears. Building its models is now about twice as fast (36 ms at worst for the models alone, in software).
- Players behind a shared provider address (CGNAT) cannot host for friends elsewhere. That needs a relay server, which costs money to run.
- Jumping has no recorded animation: other players tuck their legs, and the first-person view dips on landing.
- Nobody can climb onto anything taller than 1.5 m, on purpose: creatures would lose sight of them.
- Open levels are flat, and the edge of a map is a row of dunes, banks or field walls.
- The doors between open fields are visible frames standing in the landscape, on purpose.
- Dug-out ground cannot be filled in again; build a wall instead.
- First-person swings, eating, treating, pouring and work motions are posed in code, with one motion per kind of item. The recorded first-person clips in `anims.glb` are not used yet.
- Water is still the older, simpler shader. Windows (the creature) and false puddles are drawn by code, not modelled.
- Clothes can still clip slightly at the hip and knee in extreme poses.
- Unlit rooms on Levels 6, 8 and 9 are very dark by design. The brightness setting helps.
- Content packs can be registered in code (`registerPack`), but there is no in-game mod loader.
- Wiki pages for Levels 9 and 11 did not load; those floors rest on the spec's own table. Levels 16, 20, 40 and 52 were designed from their titles alone, because their pages did not load either.
- Levels 80 and 128 follow the Wikidot versions, not Fandom's. So do the twenty wiki levels added after them. Those pages were read as summaries, and each level's `canonNote` lists what was changed or added.
- The 16 newest creatures borrow the models of older ones with a new colour and size. Three do not match their descriptions well: the Trenchcleaner has no visible gun, the Collagen Leviathan looks like an anglerfish, and the Blue Knight is a shrouded figure without plate armour.
- The Kitchen Moth can clip low ceilings, and the Mouse can clip door frames.
- About ten of the newest rooms are slightly over the 60,000-vertex guide.
- Danger, loot and creature numbers on the thirty newest levels are estimates.
- The conveyor belts on Level 902 are drawn still and do not carry anybody.
- The Outline on Level 808 should glow turquoise and stays mostly dark.
- Many hazards and finished jobs have been played by tests but not looked at on screen.
- Levels 54, 64, 71, 72, 88, 405, 427, 448, 456 and 463 were checked by tests and stills, not by people. Their page authors still need adding to ATTRIBUTION.md.
- Unfinished work sits on branches: `set-i` (three dark outdoor levels), `set-k` (five showpiece levels), `set-c` (how creatures and doors move).
- About twenty foods and chemicals borrow a model that does not suit them (sandwich, cheese, fried egg, fire salt).
