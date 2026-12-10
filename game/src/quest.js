// quest.js — one seed, exactly one quest.
//
// Each seed picks one of three quests. The quest names its goal region,
// the gear that gates the danger there, and a TRUE clue: a sentence that
// names the region and the landmark, so the clue always points at the
// real goal and never lies.

// Everything a climber can find in the pass. `gates` names the danger
// the gear opens: without it the way in is closed.
export const GEAR = {
  rope: {
    id: 'rope',
    name: 'Climbing Rope',
    region: 4,
    blurb: 'Coiled rope, still strong. The summit cliffs need this.',
  },
  lantern: {
    id: 'lantern',
    name: 'Storm Lantern',
    region: 5,
    blurb: 'A shuttered lantern. Its light steadies cursed dark.',
  },
  charm: {
    id: 'charm',
    name: 'Wolfbane Charm',
    region: 3,
    blurb: 'A bitter-smelling charm. Beasts keep their distance.',
  },
  meat: {
    id: 'meat',
    name: 'Dried Meat',
    region: 2,
    blurb: 'Tough, salty, filling. Good for bribing goats.',
  },
  herbs: {
    id: 'herbs',
    name: 'Mountain Herbs',
    region: 6,
    blurb: 'Bitter leaves. Chew them to steady your hands (+4 HP).',
  },
};

export const QUEST_TYPES = [
  {
    type: 'relic',
    title: 'Recover the Sunstone',
    goalRegion: 9,
    goalTile: '*',
    goalName: 'the Sunstone cairn',
    gearNeeded: 'rope',
    objective: 'Climb to the Summit (Region 9) and take the Sunstone, then carry it back to the Trailhead.',
    doneText: 'The Sunstone is yours — cold, bright, humming like a struck bell.',
    winText: 'The Sunstone is home, and the mountain lets you go — this time. The pass remembers your name.',
  },
  {
    type: 'curse',
    title: 'Break the Mill Curse',
    goalRegion: 6,
    goalTile: 'S',
    goalName: 'the old shrine',
    gearNeeded: 'lantern',
    objective: 'Reach the shrine in Shrine Hollow (Region 6) with a lit lantern and break the curse, then return to the Trailhead.',
    doneText: 'Lantern light floods the shrine. The curse lifts like smoke.',
    winText: 'The curse is broken, the mill wheel turns again, and you walk out of the pass into morning light.',
  },
  {
    type: 'beast',
    title: 'Drive Out the Crag Beast',
    goalRegion: 8,
    goalTile: 'B',
    goalName: 'the beast den',
    gearNeeded: 'charm',
    objective: 'Face the beast in its den in Beast Crags (Region 8) with the Wolfbane Charm and drive it out, then return to the Trailhead.',
    doneText: 'The beast snarls, turns, and is gone over the ridge. The pass is yours.',
    winText: 'The beast is gone, the trails are safe, and you walk out of the pass into morning light.',
  },
];

// The true clue for a quest: always the goal's real region and landmark.
function clueFor(quest) {
  if (quest.type === 'relic') {
    return 'TRUE CLUE — An old climber told you: the Sunstone sleeps beneath the cairn on the high Summit, Region 9. The cliffs there need rope.';
  }
  if (quest.type === 'curse') {
    return 'TRUE CLUE — The miller’s ghost whispers: the curse sits in the shrine of Shrine Hollow, Region 6. Only lantern light breaks it.';
  }
  return 'TRUE CLUE — A goatherd warned you: the beast dens in Beast Crags, Region 8. Carry wolfbane, or do not go at all.';
}

// One quest for one seed. The gear caches placed in the pass are the
// quest's gating gear plus the two useful finds (meat, herbs).
export function questForSeed(seed) {
  const index = ((seed - 1) % QUEST_TYPES.length + QUEST_TYPES.length) % QUEST_TYPES.length;
  const quest = QUEST_TYPES[index];
  const gearSpots = [
    { id: quest.gearNeeded, region: GEAR[quest.gearNeeded].region },
    { id: 'meat', region: GEAR.meat.region },
    { id: 'herbs', region: GEAR.herbs.region },
  ];
  return {
    ...quest,
    clue: clueFor(quest),
    gearSpots,
  };
}
