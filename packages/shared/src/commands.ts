/** What the host can type into the console. The sim runs these; the client uses the same list for help and for Tab. */
export type ConsoleArg = 'item' | 'creature' | 'level' | 'player' | 'onoff' | 'none';
export interface ConsoleCommand { name: string; args: string; what: string; arg: ConsoleArg; group: 'Players' | 'Things' | 'The threshold' | 'The base' | 'Lists' }
const c = (group: ConsoleCommand['group'], name: string, args: string, arg: ConsoleArg, what: string): ConsoleCommand => ({ name, args, what, arg, group });
export const CONSOLE: readonly ConsoleCommand[] = [
  c('Players', 'heal', '[player]', 'player', 'Full health, food, water and sanity. Gets them up if they are down.'),
  c('Players', 'god', '[player]', 'player', 'Nothing hurts them and they need nothing. Again to turn it off.'),
  c('Players', 'unseen', '[player]', 'player', 'Creatures do not notice them. Again to turn it off.'),
  c('Players', 'speed', '<0.5 to 3> [player]', 'none', 'Walking speed. 1 is normal.'),
  c('Players', 'goto', '<player>', 'player', 'Go to somebody.'),
  c('Players', 'bring', '<player>', 'player', 'Bring somebody to you.'),
  c('Players', 'home', '[player]', 'player', 'Back to the base with everything they carry. Good for anyone stuck.'),
  c('Players', 'kill', '<player>', 'player', 'Kills them. Their things stay where they fell.'),
  c('Things', 'give', '<item> [how many] [to player]', 'item', 'give almond water 5, or give fire axe to Mara'),
  c('Things', 'spawn', '<creature> [how many]', 'creature', 'Puts creatures in the next room.'),
  c('Things', 'clear', '', 'none', 'Removes every creature on this level.'),
  c('Things', 'peace', '[on or off]', 'onoff', 'No new creatures arrive while this is on.'),
  c('The threshold', 'open', '<level or random>', 'level', 'Opens the threshold there, free, key or no key.'),
  c('The threshold', 'close', '', 'none', 'Brings everyone home, then closes the threshold.'),
  c('The threshold', 'timer', '<minutes or off>', 'none', 'How long the threshold stays open from now.'),
  c('The threshold', 'lights', '[on or off]', 'onoff', 'The lights on this level.'),
  c('The threshold', 'unlock', '<level or all>', 'level', 'Adds a level to the route book for good.'),
  c('The base', 'research', '<points>', 'none', 'Adds research points.'),
  c('The base', 'charge', '', 'none', 'Fills the power bank.'),
  c('The base', 'refuel', '', 'none', 'Fills every generator.'),
  c('The base', 'repair', '', 'none', 'Mends everything built in the base.'),
  c('Lists', 'help', '[command]', 'none', 'This list.'),
  c('Lists', 'players', '', 'none', 'Who is here, where, and in what state.'),
  c('Lists', 'items', '[search]', 'none', 'Names you can give.'),
  c('Lists', 'creatures', '[search]', 'none', 'Names you can spawn.'),
  c('Lists', 'levels', '[search]', 'none', 'Levels, and which are in the route book.'),
];
