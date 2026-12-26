// The places of `dnd-5e-2024` that are filled side by side, each with files of its own.

export const CLASSES = ['barbarian', 'bard', 'cleric', 'druid', 'fighter', 'monk', 'paladin', 'ranger', 'rogue', 'sorcerer', 'warlock', 'wizard'];
export const PLACES = ['spells-1', 'spells-2', 'spells-3', 'spells-4', 'spells-5', 'spells-plain-a', 'spells-plain-b', ...CLASSES, 'monsters'];

/** The behavior sets named, without the one a place may have of its own. */
export const unplaced = (sets: string[]) => sets.filter((set) => !PLACES.includes(set));
