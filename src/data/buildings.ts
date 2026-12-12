/**
 * The buildings on the map. Each opens one window of the HUD and holds one
 * system (DESIGN.md, "Buildings"): the owner's rule is one system per window.
 * Where a building stands is part of the map (`MapDef.buildings`); its name,
 * hotkey and what it does are here. Names and keys other than the Tavern's are
 * agent defaults the owner has not confirmed, so each is one line to change.
 */
export type BuildingId = 'tavern' | 'armoury' | 'portal';

export interface BuildingDef {
  id: BuildingId;
  name: string;
  /** `KeyboardEvent.code` that opens and closes the window. */
  code: string;
  /** The key as printed on the nameplate and the window. */
  key: string;
  /** One line on what the building is for. */
  blurb: string;
}

export const BUILDINGS: readonly BuildingDef[] = [
  { id: 'tavern', name: 'Tavern', code: 'KeyT', key: 'T', blurb: 'Hire heroes.' },
  // A pans the camera (WASD), so the Armoury opens with I, for items.
  { id: 'armoury', name: 'Armoury', code: 'KeyI', key: 'I', blurb: 'Buy items and forge three into one of the next rarity.' },
  { id: 'portal', name: 'Portal', code: 'KeyP', key: 'P', blurb: 'Sign contracts: extra enemies in the next wave for a reward.' },
];

export const isBuildingId = (id: string): id is BuildingId => BUILDINGS.some((b) => b.id === id);
