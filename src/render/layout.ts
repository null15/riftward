/**
 * Shared measurements of the 3D view. The sim works in map cells; only the
 * render layer knows these world-unit numbers.
 */

/** World units per map cell. */
export const CELL = 2;
/** Height of the grass above the enemy road, which lies at y = 0. The ground is flat: this is only a kerb's lip. */
export const GROUND_HEIGHT = 0.05;
/** Height a hero stands at: on its coloured pad, just above the grass. */
export const TILE_HEIGHT = GROUND_HEIGHT + 0.03;
/**
 * Height of a hero in world units: 1.2 cells. Seen from the game camera a
 * standing hero is then about 0.8 of its cell's width tall, and 0.9 to 1 with
 * a wide pose. The owner's reference measures 0.75 to 0.95, so each hero reads
 * as standing on its own cell and the front row of a lawn block does not hide
 * the row behind it. This one number sets how big every hero looks.
 */
export const HERO_HEIGHT = 2.4;
