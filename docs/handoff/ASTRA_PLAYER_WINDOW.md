# Graphics handoff for Astra: the player window

**The job:** redo the graphics of the player window, the screen where someone dresses their character, sorts their pockets and backpack, and moves things to and from a stash or a searched container. It works and is tested. It needs an artist.

**Not the job:** how it behaves. Dragging, rotating, splitting, wearing and every shortcut stay as they are.

Everything here can be done with CSS, images and models. If a design needs different markup, that is fine: see "What must survive".

## What it looks like now

| | |
|---|---|
| ![](01-gear-in-game.webp) Gear, alone | ![](02-stash-in-game.webp) With the stash open |
| ![](04-tooltip.webp) Tooltip | ![](03-context-menu.webp) Right-click menu |
| ![](06-drag-allowed.webp) Dragging, allowed | ![](07-drag-refused.webp) Dragging, refused |

The last four come from the test harness, which uses a drawn figure and drawn item pictures. The game uses the 3D figure and the rendered icons.

## Where it falls short

In the order it would help most.

1. **252 of 366 items have no picture**, only a line icon. All 41 pieces of gear and 5 packs are rendered from their models. All keys, blueprints, cables, ammo, tech, research and hand-carried furniture are icons, and so is almost all junk. Side by side, the two styles clash.
2. **The figure is too small and too dark**, worst with the stash open, when its column narrows. It should be the first thing you look at.
3. **The leader lines miss.** They end at fixed percentages of the box (`BODY` in `inventory.ts`), not on the body, so they point at air whenever the shape of the box changes.
4. **Everything is the same green.** The panel, slots, wells and stash share one hue and one texture, so nothing leads.
5. **Slots are boxes with labels.** An empty one says "Empty" and shows a faint ghost. It could say what belongs there by its shape alone.
6. **Tile names are abbreviated to fit** ("Bx Ct", "Bt Wt"). With better pictures most could go, and the name could live in the tooltip.
7. **The stats column is a settings list.** Nine thin bars with equal weight, although gas and noise matter far more than the rest.

## The feel

A cold, worn shelter in 1996. This is somebody's kit laid out on a bench: canvas, webbing, painted steel, enamel labels, tape, pencil. Heavy, used and mended. Real enough to be interesting, not hyper-realistic.

- Each thing should look like what it stands for. The stash is a steel trunk, a searched container is a dented bin, a base container is a wooden shelf. Pockets could look sewn, the rig strapped, the secure container locked.
- Readable in half a second by someone being chased. Contrast and silhouette come before texture.
- No neon, no glass, no science-fiction holograms, and no logos or marks from real brands or other games.

## Map of the code

| What | Where |
|---|---|
| Layout, slots, tiles, tooltip, drag and drop | `packages/client/src/ui/inventory.ts` |
| Protection numbers | `packages/client/src/ui/gear.ts` |
| Base styles, sizes, states | `packages/client/src/ui/styles.css`, lines 142 to 175 |
| Object skins: canvas, trunk, bin, shelf | `packages/client/src/ui/objects.css`, lines 60 to 75 |
| Baked textures: `--grit`, `--scuff`, `--paper` | `packages/client/src/ui/textures.css`, made by `node tools/bake-ui-textures.cjs` from `tools/ui-textures.json` |
| Item pictures, and which kind each item gets | `packages/client/src/ui/art.ts`, `itemArt()` |
| Rendered item icons | `packages/client/public/art/icons/<item id>.webp` |
| Line icons | `packages/client/src/ui/icons.ts` |
| The 3D figure: camera, lights, backdrop | `packages/client/src/render/preview.ts` |
| Bodies, clothes and their models | `packages/client/public/art/characters`, `docs/ART_PIPELINE.md`, `docs/GEAR.md` |

### Structure

```
.inv
  .inv-cols
    .equip
      .eq-sum                          protection bars, movement
      .eq-map
        .eq-lines > svg                leader lines
        .eq-col                        5 slots: headwear, head, rig, hands, accessory0
        .eq-fig > .fig > canvas        the figure; then the Wardrobe button and .ward
        .eq-col                        5 slots: body, backpack, hand, accessory1, feet
          .eq-slot[data-slot]          .eq-l label, .tile.worn or .eq-ghost, .eq-n name, .dur wear
    .inv-col.inv-packs                 a section and .grid each: pockets, rig, backpack, secure
    .inv-col.inv-open[data-kind]       trunk (stash), bin (searched), shelf (base container)
  .inv-foot                            hotbar .hs, weight bar .wt, .dropzone
  .inv-help
```

A tile is `button.tile.cat-<category>[data-uid][data-from]` holding `.tile-i` (picture), `.tile-n` (name), `.tile-c` (count), `.dur` (wear) and `.fresh` (how fresh food is).

## Easiest wins

**Give an item a picture.** Save `packages/client/public/art/icons/<item id>.webp`, then widen `RENDERED` in `ui/art.ts` to match its id. A missing file falls back to the old icon, so pictures can arrive one at a time. Item ids are in `packages/content/src/items.ts`.

- WebP with a transparent background, at 128 px per grid cell. An item of 2 by 3 cells is 256 by 384. Sizes are in `size: [w, h]` on each item.
- Light from the upper left, warm, with a cool rim. Fill about 90% of the frame. No baked shadow under the item.
- It is shown as small as 26 px per cell, so check it there.

**Restyle the panel.** Override the rules in `objects.css`. It is already scoped to leave high contrast mode alone.

**Relight the figure.** Camera, three lights and the backdrop are in the first lines of `createPreview()`.

## What must survive

- **Attributes:** `data-slot`, `data-ref`, `data-uid`, `data-from`, `data-hot`, `data-drop`, `data-kind`. Dragging and the tests find things by them.
- **Classes used by code:** `.inv .grid .tile .eq-slot .dropzone .hs .ghost .mark-cells`, and the states `.dragging .over .no .ok .dim .empty`.
- **The grid is exact.** One cell is `--cell` pixels, set by code from the window size (26 px at the least). Tiles are placed in multiples of it. Frames go outside the cells: no padding, border or gap that moves them.
- **Sizes in rem.** 1rem is 10 px at 1280 by 720 and grows with the window and the player's interface scale (up to 140%). Borders may be px.
- **Colour is never the only signal.** Refused also has a dashed edge and hatching. Low wear also has a shorter bar.
- **High contrast mode** (`.ui[data-colors="highContrast"]`) stays plain: black, white, yellow, no textures. The three colour-blind modes swap `--good --warn --bad --info`, so use those variables for states.
- **Text** keeps a contrast of at least 4.5 to 1 on whatever is behind it, including the busiest part of a texture. Nothing below 1.1rem.
- **Labels** (`aria-label`) and the visible keyboard focus ring stay.
- **Motion** is short and stops under `prefers-reduced-motion`.

## Budget

- No SVG filters in CSS backgrounds. They were redrawn on every repaint and made the panel crawl, which is why textures are baked to WebP.
- No `backdrop-filter`, and no blur on anything that moves.
- Full sheet of new interface textures: 1.5 MB or less. Item pictures: about 15 KB each.
- Only fonts the player already has, or a font file with a licence that allows bundling. Nothing loads from the internet.

## See it and test it

```
pnpm install
pnpm dev                      # the game; Tab opens the window

cd packages/client/src/ui/harness
npx vite build --outDir ../../../../../tests/e2e/ui/dist --emptyOutDir --base ./
cd -
node tests/e2e/ui/shots.cjs '20-inv|21-tip|22-ctx|30-stash|71-hc' 1280x720,1920x1080
node tests/e2e/ui/run.cjs     # behaviour
node tests/e2e/ui/dnd.cjs     # drag and drop
node tests/e2e/ui/gear.cjs    # wearing things
```

Pictures land in `tests/e2e/ui/shots`. The script also reports text that is cut off or runs outside the window. All three behaviour scripts must still pass.

## Done means

- [ ] 1280x720, 1920x1080 and one 21:9 size look right, alone and with a 10 by 14 stash open
- [ ] Also at 140% interface scale, with a large backpack
- [ ] High contrast and one colour-blind mode checked
- [ ] Allowed, refused and stacking are clear without colour
- [ ] The three behaviour scripts pass
- [ ] Every new asset is listed in `ATTRIBUTION.md` with its source and licence, or as original work

A good first delivery: one finished picture of the window at 1920x1080 with the stash open, before building anything.
