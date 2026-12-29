# Known gaps

**Not verified**
- Frame rate on real graphics hardware. Only software rendering was available. Typical rooms are 25 to 46 draw calls and up to 310k triangles; the dead forest reaches 510k and was the slowest scene by far. Profile that one first.
- Whether it is fun. Balance came from bots and rules, not from people.
- How it sounds. Audio was checked for silence, clipping and errors, but nobody has listened to it.
- Windows and macOS packages were built on Linux and never launched. They are unsigned, so both systems will warn.
- Installers (NSIS, DMG), the GitHub workflow and the Dockerfile have never been run.
- Joining from a second physical machine, and voice between different networks. There is no TURN server, so voice can fail behind strict routers.

- Run length and level size were just raised (15 to 30 minutes, about 60% more rooms). Loot, danger and hunger have not been rebalanced for it by people yet.

**Missing or simplified**
- M.E.G. outposts give rest, loot and blueprints, but there is no trading.
- Perspective tricks and gravity shifts (10.3) are limited to impossible room connections, loops and rearranging rooms.
- Levels 5, 6 and 37 have no creatures, following the spec's canon table.
- On the plan, the shortest cable that reaches is used. By hand, R swaps between the cables you own.
- Anti-cheat is limited to host authority, rate limits, input checks and movement budgets.
- No controller or touch support. No custom app icon.
- Rooms take 30 to 170 ms to build (315 ms worst, in software) and can cause a hitch when a new one appears.
- Dug-out ground cannot be filled in again; build a wall instead.
- First-person swings, eating, treating, pouring and work motions are posed in code, with one motion per kind of item. The recorded first-person clips in `anims.glb` are not used yet.
- Water is still the older, simpler shader. Windows (the creature) and false puddles are drawn by code, not modelled.
- Clothes can still clip slightly at the hip and knee in extreme poses.
- Unlit rooms on Levels 6, 8 and 9 are very dark by design. The brightness setting helps.
- Content packs can be registered in code (`registerPack`), but there is no in-game mod loader.
- Wiki pages for Levels 9 and 11 did not load; those floors rest on the spec's own table.
