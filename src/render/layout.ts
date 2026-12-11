/**
 * Shared measurements of the 3D view. The sim works in map cells; only the
 * render layer knows these world-unit numbers.
 */

/** World units per map cell. */
export const CELL = 2;
/** Height of the grass above the sunken enemy road, which lies at y = 0. */
export const GROUND_HEIGHT = 0.3;
/** Height a hero stands at: on a stone disc set flush into the grass. */
export const TILE_HEIGHT = GROUND_HEIGHT + 0.03;
/**
 * Height of a hero in world units. A hero fills a whole cell and stands almost
 * two cells tall, as towers do in Warcraft III tower defenses: only two fit
 * above each other in a pocket between two stretches of road.
 */
export const HERO_HEIGHT = 3.8;
