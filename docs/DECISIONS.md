# Decisions

1. **Electron, not Tauri.** The host server is Node and runs inside the app, so hosting needs no second runtime. Cost: about 115 to 145 MB per download.
2. **Rooms have their own coordinate spaces.** Doors are rigid portals between them. This makes non-Euclidean space the normal case instead of a trick, for movement, sight, sound and rendering alike.
3. **One simulation package.** `packages/sim` runs in the page for solo play and on the server for co-op, so there is one set of rules.
4. **Levels 1 and 3 are included.** The spec said to add them once their Fandom pages were accessible; both loaded during this build.
5. **Level 6 follows the spec, not the current wiki page.** The spec says tundra and dead forest; the page now describes metal walls and hot pipes. A few such rooms are mixed in. Easy to change either way.
6. **The threshold stays open until it is closed at the console.** People come and go freely, and nobody dying or going home closes it. A random 15 to 30 minute limit still applies unless the host turns it off. This replaced one entry per run.
7. **Never the same place twice, but steady while you are in it.** Layouts change per opening, not during a run, so trails are worth laying. What you left behind is placed again at about the same depth. (Replaces live rearrangement and layouts that sometimes repeated.)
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
19. **Every open doorway leads back where it came from.** One-way doors felt like being teleported, so they are gone, and so is the picture glitch when walking through one. Layouts are still impossible as a whole: loops need not close as they would on paper.
20. **Signal is distance through doors, not metres.** It is the same number for the compass, the radios and the extenders, so one rule explains all three.
21. **Scrolling holds, clicking uses.** The wheel only brings an item to hand. Number keys still use food and medicine at once.
22. **Every item moves its own way.** Swings and timed uses are chosen by the item (`BLOWS` and `trackOf` in `viewmodel.ts`), not by one shared motion.
23. **Random first.** The lever costs little and goes anywhere you could survive. Choosing a level means reading its card, correcting for drift, patching a cord and riding three faders while they wander. The difficulty rises with the level number.
24. **Screens are objects.** A trunk, a clipboard, a tape shelf, a patch panel. High contrast mode drops all of it for plain panels.
25. **Heights are worked out, never saved.** A lamp stands on whatever is under it, so moving or losing the table cannot leave a save with a floating lamp.
26. **Creatures live where levels say they do.** Habitats are read from each level's spawn list, so a new level needs one edit, not two.
27. **The game opens the router itself.** UPnP, then NAT-PMP, only while a lobby is open. The invite holds the internet address, the home address and the room code, and the guest tries both, so one code works from the next room or another country.
28. **Open country is one very large room.** It keeps every rule about doors, sound and sight. The ground and sky continue past the edge, and grass exists only on screen, so it costs the simulation nothing.
29. **Jumping is part of shared movement.** Host and guest run the same code, so it predicts as well as walking does. Feet have a height; anything lower than 1.5 m can be stood on, and water only counts when your feet are in it.
30. **Escape does one thing per press.** It closes the menu in front of you, or opens the pause menu if there is none. The mouse is only taken back once the key is up, because browsers release it on that same press.
31. **A generator eases off when the bank is full.** A tank used to burn dry in twenty minutes whatever the base was using, which punished long runs. Breakers live with the sockets, so a circuit is simply what is plugged into it.
32. **The Poolrooms are spotless.** Every other level is grimy, so being clean is what makes this one wrong. It is also easier to reach than it was.
33. **The camera reaches across a room.** Full marks out to about nine metres and enough for full documentation to nearly twenty, further with the lens zoomed. The viewfinder names the one thing that is wrong instead of always asking you to go closer.
34. **A body is a partial record.** It shows what something was, not what it does. Remains now stay for five minutes so there is time to come back with a camera.
35. **Nothing with a body stands in a wall.** Every creature is pushed clear after it moves, spawns, is thrown or dies, and anything that makes no headway for three seconds is set down in the nearest open spot. A test puts every creature in every level and knocks it about.
36. **A cord is a thing you hold.** Nothing connects unless the cord is on you, and the one in your hand is the one used. Either end can go first. Unplugging hands it back. The stash is never raided for one.
37. **Someone hiding is inside, not beside.** Others stop seeing them, and the hiding place says who is in it.
38. **Needs are slower than the longest trip.** Food, water, filters and fuel were tuned for short runs and emptied inside one long one. A full bar or tank now outlasts it.
39. **The secure container takes anything that fits.** Its size is the limit; the hidden list of allowed items was not.
40. **Extension cords lie where you put them.** One end goes in a socket, the other is an object in the room, on the floor or over the edge of a table, and more cords plug into that. Power, breakers and voltage follow the chain back to the wall. A cord whose far end is gone returns to the stash.
41. **Two people on one load share one pace**, that of the slower. Other people are played back a snapshot and a half behind on the host's clock, so uneven internet does not make them shake.
42. **A blow you land is seen, heard and felt by everyone.** The thing recoils, flashes, bleeds and is knocked off its stride; walls ring; things that cannot be hurt say so.
43. **Weapons wear only when they land.** Swinging at the air costs breath, not the weapon.
44. **The hotbar follows kinds, not stacks.** When a stack is merged or used up its slot moves to the next of the same thing. What is left on the base floor is saved.
45. **The console signal holds still.** It used to wander, which three sliders and one mouse could never keep up with. Now each slider is set once and the relay catches by itself. Depth asks for a closer match, not a faster hand.
46. **Bones start each frame from what the clip says.** The mixer only writes values that changed, so tilts added on top used to pile up on anyone standing still. The untilted pose is put back first.
47. **There are three ways out of a hiding place**: the key, walking, and cancelling, and all three are tested through the network's own message check.
48. **You can eat, drink and read on your feet**, a little slower and without sprinting. Bandaging still means standing still.
49. **The lever deals from a deck.** Somewhere random is somewhere you have not been for a long while, preferably unlike the last place, and may be up to 14 archive entries beyond you.
50. **What you hold keeps its place in the bag.** It is drawn there, faded, and always goes back there. If it truly has nowhere to go the switch is refused; nothing is ever put on the floor by changing hands.
51. **The host has a console.** It runs in the simulation, checks who is asking, and what it changes is saved like anything else.
52. **The stash, the terminal and the archive are carried like furniture.** If whoever had one is gone, it is still in the base.
53. **Captions are off until somebody asks for them.** They were on for everyone and got in the way. The switch is under accessibility.
54. **No gun says how many rounds are left.** Not on screen, not in the bag, not in how worn it looks. An empty one clicks. Counting is part of the weapon.
55. **A shot is a line, not a cone.** Pointing, moving, crouching, aiming and distance decide where it goes, and shot spreads. Loading by the round can be stopped by firing.
56. **Almost anything comes apart at a bench.** Keys give brass, brass makes a blank, and a blank becomes a key nobody has yet, so the hundredth copy is worth carrying home.
57. **The shop is a catalogue, not a raffle.** Ordinary things are nearly always there, good ones now and then, and a few are cheap today. It never sells at a price you could resell above.
58. **Levels ask for things and do things.** Jobs and hazards are plain data on a floor, placed and run by one small engine, and a test plays every one of them.
59. **Letting go is a choice.** Holding the key while bleeding out ends the wait.
60. **Soldiers came through everywhere.** Any floor can hold one of five army rooms, rare like the M.E.G. ones, rolled on its own dice so known layouts do not move. No flag and no unit: nobody knows whose army it was.
61. **Guns stay in ordinary places.** An armory lists every gun, so it no longer counts as "placed by hand" when loot is spread, and a test keeps them in drawers, lockers and cars.
62. **What is in your hands loads first,** ahead of anything in the room.
63. **Every creature has its own body.** Recoloured stand-ins are gone; `look.like` stays only as a fallback for a creature whose model is not built yet.
64. **The breaker box has a door.** The first use opens it, the second reaches the breakers, and it stays the way it was left.
65. **Belts carry people.** A running belt adds its speed to whoever stands on it, and Level 902's hazard reverses them.
