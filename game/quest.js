// quest.js — exactly one quest per seed: recover a relic, break a curse, or
// drive out a beast. The quest names its true target region, and the clue in
// the panel always points at the region where the objective really is.
// No false quest exists: the clue is true by construction.
import { GEAR_INFO, GEAR_REGION, HAZARD_GEAR, REGION_NAMES } from './map.js';

// Which hazard guards the gates of each target region (index 5..8).
const HAZARD_FOR_TARGET = { 5: '=', 6: 'D', 7: '*', 8: '%' };

export function makeQuest(rng) {
  const kind = rng.pick(['relic', 'curse', 'beast']);
  let target;
  if (kind === 'relic') target = rng.pick([6, 7, 8]);
  else if (kind === 'curse') target = rng.pick([5, 6, 7]);
  else target = rng.pick([6, 7, 8]);
  const hazard = HAZARD_FOR_TARGET[target];
  const gear = HAZARD_GEAR[hazard];
  const regionName = REGION_NAMES[target];
  const regionNo = target + 1;

  if (kind === 'relic') {
    return {
      kind,
      title: 'Recover the Sun Relic',
      target,
      hazard,
      gear,
      objectiveGlyph: '&',
      objectiveName: 'the Sun Relic',
      clue: `The Sun Relic waits in ${regionName}, Region ${regionNo}. Follow the white stones.`,
      needs: `Needs ${GEAR_INFO[gear].name} to enter Region ${regionNo} — a ${GEAR_INFO[gear].name} lies in Region ${GEAR_REGION[gear]}.`,
      intro: 'The mountain called. You answered. Bring the Sun Relic home.',
      doneText: 'You lift the Sun Relic — it is warm as a coal. Now get back to the trailhead.',
      winText: 'You carried the Sun Relic down to the trailhead. The mountain lets you go.',
      failText: 'The Sun Relic was never recovered.',
    };
  }
  if (kind === 'curse') {
    return {
      kind,
      title: 'Break the Mountain Curse',
      target,
      hazard,
      gear,
      objectiveGlyph: 'X',
      objectiveName: 'the cursed altar',
      clue: `The old altar in ${regionName}, Region ${regionNo}, holds the curse. Break it there.`,
      needs: `Needs ${GEAR_INFO[gear].name} to enter Region ${regionNo} — a ${GEAR_INFO[gear].name} lies in Region ${GEAR_REGION[gear]}.`,
      intro: 'The mountain called. You answered. Break the curse that holds the pass.',
      doneText: 'The altar cracks. The curse lifts like fog. Now get back to the trailhead.',
      winText: 'The curse is broken and you walk out under a clear sky. The pass is free.',
      failText: 'The curse still holds the mountain.',
    };
  }
  return {
    kind,
    title: 'Drive Out the Grey Beast',
    target,
    hazard,
    gear,
    objectiveGlyph: null,
    objectiveName: 'the Grey Beast',
    clue: `The Grey Beast dens in ${regionName}, Region ${regionNo}. Drive it out of the pass.`,
    needs: `Needs ${GEAR_INFO[gear].name} to enter Region ${regionNo} — a ${GEAR_INFO[gear].name} lies in Region ${GEAR_REGION[gear]}.`,
    intro: 'The mountain called. You answered. Drive the Grey Beast out of the pass.',
    doneText: 'The Grey Beast falls. The pass is yours again — now get back to the trailhead.',
    winText: 'The Grey Beast is gone and the trail is safe. You walk home a legend of the pass.',
    failText: 'The Grey Beast still rules the pass.',
  };
}
