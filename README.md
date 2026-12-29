# THRESHOLD

A 1 to 6 player co-op extraction survival game set in the Backrooms. You leave through one door, and it is the only way back.

## Run it

Needs Node 22.13+ and pnpm 10.

```
pnpm install && pnpm start
```

Then open http://localhost:2567. That one process serves the game, hosts lobbies and stores saves.

| Command | What it does |
|---|---|
| `pnpm dev` | Client with hot reload (solo play works without a server) |
| `pnpm start` | Build and run the dedicated server with the game on it |
| `pnpm check` | Types, content validation and every test, including save fixtures |
| `pnpm --filter @threshold/desktop dev` | Desktop app |
| `pnpm --filter @threshold/desktop package` | Package the desktop app for this OS |
| `pnpm migrate <save.json>` | Upgrade a save file, keeping a backup |
| `npx tsx tests/balance.ts 10` | Bot-played balance table for every floor |

## Your first ten minutes

1. Throw the big lever on the console by the sealed door. The first trip always goes to Level 4. After that it goes **somewhere random**. To pick a level, open the rack behind the lever and tune it by hand: the deeper the level, the harder it is to hold.
2. Take food, water, a light and the camera from the stash. Walk through the door.
3. Search things (E). Carry furniture (F). Raise the camera (C or right mouse) and take pictures (left mouse). The wheel zooms. Bodies count, but only as a partial record.
4. Go back the way the compass points. It only works near the door: plant signal extenders to carry it further, or leave rope, chalk and glowsticks. Hold one and click to use it. You can go in and out as often as you like. The door stays open until you press **Close** at the console, or until its time limit runs out (15 to 30 minutes; the host can switch the limit off under Settings, Difficulty). When the door's light races, it is about to seal.
5. At home: stash your loot, develop footage at the **Archive**, sell junk at the **terminal**, keep the generator fuelled.

6. The **breaker box** beside the door shows fuel, stored power and how long the lights will last. Switch off what you do not need. Wall switches, motion sensors and an auto-start relay are under Power in the build menu.
7. Press B at home to build, or pick **Dig out** and face an outer wall to open up more room.

Default keys: WASD, Shift sprint, Ctrl crouch, Space jump, Tab inventory, E use, F haul or place, L light, C camera, R reload or rotate, G drop, I show ID, Q ping, T chat, V talk, J archive, B build, X plug in or unplug, 1 to 6 hotbar. All rebindable. F11 or Alt+Enter for full screen.

## Playing together

1. In the desktop app, choose **Host lobby**. If the system asks about the firewall, allow it.
2. Open the pause menu, copy the **invite** and send it.
3. Friends choose **Join lobby** and paste it. No VPN and no addresses to type.

The game asks your router to let people in (UPnP, then NAT-PMP) and takes the opening away when you leave. The pause menu says whether it worked:

- **The router did not answer or refused:** turn on UPnP in its settings, or forward TCP 2567 to your machine. The invite stays the same.
- **Your address is shared:** some internet providers put many homes behind one address, and nothing on your side can open that. Let someone else host, or run a dedicated server.

For a dedicated server use `pnpm start`, or the `Dockerfile`. Add `--open-port` behind a home router. Friends join by address and room code.

## Layout

`packages/shared` types, geometry, inventory, saves · `packages/content` everything defined as data · `packages/sim` the host-authoritative world · `packages/client` renderer, UI, audio, networking · `packages/server` lobbies and SQLite · `packages/desktop` Electron · `docs/` decisions, progress, gaps

## Credits

Level and entity names and premises come from the Backrooms Wiki on Fandom and its contributors, licensed CC BY-SA 3.0. See `ATTRIBUTION.md`.
