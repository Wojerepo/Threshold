# Known gaps

**Not verified**
- Frame rate on real graphics hardware. Only software rendering was available. Heavy frames are about 14 draw calls and 97k triangles.
- Whether it is fun. Balance came from bots and rules, not from people.
- How it sounds. Audio was checked for silence, clipping and errors, but nobody has listened to it.
- Windows and macOS packages were built on Linux and never launched. They are unsigned, so both systems will warn.
- Installers (NSIS, DMG), the GitHub workflow and the Dockerfile have never been run.
- Joining from a second physical machine, and voice between different networks. There is no TURN server, so voice can fail behind strict routers.

**Missing or simplified**
- M.E.G. outposts give rest, loot and blueprints, but there is no trading.
- Perspective tricks and gravity shifts (10.3) are limited to impossible room connections, loops and rearranging rooms.
- Levels 5, 6 and 37 have no creatures, following the spec's canon table.
- Rigs and backpacks can be swapped but not taken off. The base plan picks the shortest cable that reaches; there is no manual choice.
- Anti-cheat is limited to host authority, rate limits, input checks and movement budgets.
- No controller or touch support. No custom app icon.
- Large rooms take 30 to 90 ms to build and can cause a small hitch.
- Unlit rooms on Levels 6, 8 and 9 are very dark by design. The brightness setting helps.
- Content packs can be registered in code (`registerPack`), but there is no in-game mod loader.
- Wiki pages for Levels 9 and 11 did not load; those floors rest on the spec's own table.
