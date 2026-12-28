// Dry land, with some room round it: nobody waits for a cab in the middle of a bridge.
import { height, homeOf } from "../public/town/land.js";
export const bridgeless = (x, z) => height(x, z) > 2.2 && [[5, 0], [-5, 0], [0, 5], [0, -5]].every(([a, b]) => height(x + a, z + b) > 1.4) && homeOf(x, z) < 0;
