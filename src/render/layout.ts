/**
 * Shared measurements of the 3D view. The sim works in map cells; only the
 * render layer knows these world-unit numbers.
 */

/** World units per map cell. */
export const CELL = 2;
/** Top of a build slab above the sunken enemy road, which lies at y = 0. */
export const TILE_HEIGHT = 0.5;
/** Height of the grass around the road and the build slabs. */
export const GROUND_HEIGHT = 0.3;
/**
 * Height of a hero in world units. Heroes are drawn larger than life (1.25
 * cells), as towers are in Warcraft III tower defenses, so that they still read
 * at a camera that shows about ten cells across.
 */
export const HERO_HEIGHT = 2.5;
