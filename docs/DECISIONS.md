# Decisions

1. **Electron, not Tauri.** The host server is Node and runs inside the app, so hosting needs no second runtime. Cost: about 115 to 145 MB per download.
2. **Rooms have their own coordinate spaces.** Doors are rigid portals between them. This makes non-Euclidean space the normal case instead of a trick, for movement, sight, sound and rendering alike.
3. **One simulation package.** `packages/sim` runs in the page for solo play and on the server for co-op, so there is one set of rules.
4. **Levels 1 and 3 are included.** The spec said to add them once their Fandom pages were accessible; both loaded during this build.
5. **Level 6 follows the spec, not the current wiki page.** The spec says tundra and dead forest; the page now describes metal walls and hot pipes. A few such rooms are mixed in. Easy to change either way.
6. **One entry per player per run**, with 60 seconds of grace. Otherwise shuttling loot through the first room beats going deep.
7. **Space sometimes stays put.** 25% of the time (45% if you left a cache there) a floor reopens with the same layout, which is what makes cache recovery possible.
8. **Nothing notices you for the first 45 seconds.** Bot runs showed deaths within 10 seconds of entry, which is not dread.
9. **Brownout scales with how empty the bank is.** Any deficit counts as a brownout, as specified, but a full bank barely sags, so storing power for an expedition is worthwhile.
10. **Quitting mid-expedition costs the run, not your kit.** Your loadout returns to what it was at the door. This protects against crashes, and it can be abused by quitting before a death.
11. **Two-person furniture can be dragged alone**, very slowly, because solo has to be viable.
12. **"Short reservations"** means an item being picked up is held for that player, and an opened container belongs to one person at a time.
13. **Unlocks count fully documented subjects**, plus a key and research points.
14. **The clock only runs while the base is open.** Food does not rot while nobody is playing.
15. **The threshold wall is the origin of the base.** Its room has a fixed depth measured from that wall, so the base can grow in any other direction without anything already built moving. Schema 5 shifts older saves by one constant to match.
16. **Dug ground becomes ordinary inner walls.** Movement, light, sound and sight already understood those, so a bunker of any outline needed no special cases.
17. **Everyone goes in with a respirator.** The head slot is issued if it is empty. Better masks trade weight, noise and comfort for protection.
18. **Worn, not photoreal.** Real scans, graded together and pushed toward grime and age, with a camcorder grade on top. Readability in the dark wins over fine detail.
