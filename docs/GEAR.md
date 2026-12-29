# Worn gear (slot -> item id -> art model)

Every player always wears something in `head`: a respirator. It can be swapped, never removed.

| Slot | Item id | Model | What it is |
|---|---|---|---|
| head | item.gear.mask_dust | mask_dust | Moulded disposable particulate mask, elastic straps, grubby. The worst one |
| head | item.gear.mask_improvised | mask_improvised | Cut plastic bottle, cloth layers, tape, cord. Homemade |
| head | item.gear.mask_half | mask_half | Rubber half-face respirator with twin side cartridges, webbing harness. Starter |
| head | item.gear.mask_fullface | mask_fullface | Full-face panoramic visor, twin cartridges, five-point harness |
| head | item.gear.mask_surplus | mask_surplus | Cold-war surplus rubber mask, round lenses, corrugated hose to a hip canister |
| head | item.gear.mask_canister | mask_canister | Military-style mask, two eye lenses, single side canister |
| head | item.gear.mask_rebreather | mask_rebreather | Full-face dive mask with chest counterlung and two hoses. Own air |
| head | item.gear.mask_meg | mask_meg | M.E.G. issue: low-profile full-face, tinted visor, integrated lamp, small status light |
| headwear | item.gear.hardhat | hardhat | Scuffed site helmet |
| headwear | item.gear.headlamp | headlamp | Strap headlamp (light) |
| headwear | item.gear.beanie | beanie | Knitted wool hat |
| headwear | item.gear.trapper_hat | trapper_hat | Fur-lined ear-flap hat |
| headwear | item.gear.helmet_rescue | helmet_rescue | Caving/rescue helmet with lamp bracket and lamp (light) |
| body | item.gear.jacket_field | jacket_field | Hooded work jacket over a hoodie, cargo trousers. Starter |
| body | item.gear.coveralls | coveralls | Oil-stained boiler suit |
| body | item.gear.hazmat_light | hazmat_light | White hooded disposable suit, taped cuffs, dirty knees |
| body | item.gear.hazmat_yellow | hazmat_yellow | Heavy yellow splash suit, hood, storm flap, taped seams |
| body | item.gear.hazmat_orange | hazmat_orange | Orange chemical suit with reinforced knees, reflective bands and an external harness |
| body | item.gear.hazmat_sealed | hazmat_sealed | Fully encapsulating blue-grey suit with a big soft visor and air pack hump. Slow, nearly immune |
| body | item.gear.suit_meg | suit_meg | M.E.G. field suit: dark olive technical fabric, hood, knee and elbow armour |
| body | item.gear.parka | parka | Long cold-weather parka, fur ruff |
| body | item.gear.drysuit | drysuit | Rubberised dive drysuit |
| body | item.gear.turnout | turnout | Fire-crew coat and trousers, reflective trim |
| hands | item.gear.gloves_work | gloves_work | Leather-palm work gloves. Starter |
| hands | item.gear.gloves_nitrile | gloves_nitrile | Thin blue disposable |
| hands | item.gear.gloves_rubber | gloves_rubber | Black chemical gauntlets |
| hands | item.gear.gloves_winter | gloves_winter | Insulated mitten-gloves |
| hands | item.gear.gloves_meg | gloves_meg | Padded-knuckle field gloves |
| feet | item.gear.boots_work | boots_work | Steel-toe leather boots. Starter |
| feet | item.gear.sneakers | sneakers | Worn canvas shoes, quiet |
| feet | item.gear.boots_rubber | boots_rubber | Knee-high rubber boots |
| feet | item.gear.boots_winter | boots_winter | Felt-lined snow boots |
| feet | item.gear.boots_meg | boots_meg | Soft-soled field boots |
| accessory | item.gear.kneepads | kneepads | Strap-on knee and elbow pads |
| accessory | item.gear.chest_lamp | chest_lamp | Angled chest lamp (light) |
| accessory | item.gear.dosimeter | dosimeter | Clip-on meter that ticks near anomalies |
| accessory | item.gear.lanyard | lanyard | ID card, whistle and keys on a lanyard |
| accessory | item.gear.harness | harness | Climbing harness with carabiners |
| accessory | item.gear.glowsticks | glowsticks | Bandolier of glowsticks (faint light) |
| accessory | item.gear.scarf | scarf | Hand-knitted scarf |
| accessory | item.gear.tool_belt | tool_belt | Leather belt with pouches |

Rigs and backpacks (`item.pack.*`) are also visible: models rig_basic, rig_meg, backpack_school, backpack_hiker, backpack_meg.
Consumable: `item.gear.filter` (spare filter, use = refill respirator).
Cartridge respirators and visors must fit over the face without the skin poking through; hooded suits leave the respirator visible; `hazmat_sealed` shows it through the visor. Every combination of head + body + headwear must look right unless `blocks` forbids it.
