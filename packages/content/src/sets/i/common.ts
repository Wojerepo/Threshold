import { spoils } from '../g/common.ts';
export { FINDS, page, prize, spoils, WORKS } from '../g/common.ts';
/** Under an open sky with nothing lit in it. */
export const NIGHT = { outdoor: true, dark: true } as const;
export const RATIONS = spoils(['food.mre', 7, 1, 2], ['food.canned_beans', 7, 1, 3], ['water.clean_bottle', 8, 1, 3], ['water.almond', 5, 1, 2], ['power.battery', 7, 1, 3], ['medical.first_aid', 5], ['medical.bandage', 6, 1, 3]);
export const WARD = spoils(['medical.first_aid', 7, 1, 2], ['medical.antibiotics', 7, 1, 2], ['medical.bandage', 8, 2, 4], ['medical.sedatives', 6, 1, 2], ['component.filter', 6, 1, 2], ['water.almond', 5, 1, 2]);
