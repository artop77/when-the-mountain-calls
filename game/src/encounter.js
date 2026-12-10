// encounter.js — ordinary encounters with real tactical choices.
//
// The brief's first-place measure is the ordinary encounter: not a boss,
// not a set piece, but the goat, the rockfall, the cold wind on the trail.
// Every encounter offers three options, and the right one depends on
// what you carry and how much health you have left. Gear is never just
// flavour here: it opens the safe option, and spending it is a decision.
//
// An option: { label, hint, needs?, effect } where effect is
// { hp, gear, take, give, log } — hp lost (negative) or gained, a gear
// id to gain, a gear id to spend, a gear id to receive, and the log line.

export const ENCOUNTERS = [
  {
    id: 'goat',
    name: 'Mountain Goat',
    text: 'A shaggy mountain goat blocks the narrow trail, horns lowered. It will not move for shouting.',
    options: [
      { label: 'Charge past it', hint: 'risky: -4 HP, but quick', effect: { hp: -4, log: 'You charge past. A horn catches your ribs. -4 HP.' } },
      { label: 'Wait it out', hint: 'safe, costs 2 turns', effect: { hp: 0, log: 'You wait. The goat sniffs the air and wanders off.' } },
      { label: 'Offer dried meat', hint: 'needs Dried Meat — safe, goat follows you', needs: 'meat', effect: { hp: 0, take: 'meat', give: 'goat-friend', log: 'The goat eats from your hand and trots after you, a friend on the trail.' } },
    ],
  },
  {
    id: 'rockfall',
    name: 'Rockfall!',
    text: 'The slope above you lets go. Stones the size of fists rain down the trail.',
    options: [
      { label: 'Run through it', hint: 'risky: -5 HP', effect: { hp: -5, log: 'You sprint through the stones. One finds your shoulder. -5 HP.' } },
      { label: 'Shelter behind a boulder', hint: 'safe, costs 2 turns', effect: { hp: 0, log: 'You press flat behind a boulder until the slope settles.' } },
      { label: 'Climb above it with rope', hint: 'needs Climbing Rope — safe, find a cache', needs: 'rope', effect: { hp: 0, give: 'herbs', log: 'Roped in, you climb above the fall and find herbs tucked in a crack.' } },
    ],
  },
  {
    id: 'wind',
    name: 'Cold Wind',
    text: 'A knife of wind comes off the peaks. Your hands go numb on the pack straps.',
    options: [
      { label: 'Push on through it', hint: '-3 HP from the cold', effect: { hp: -3, log: 'You push on, teeth chattering. The cold takes its toll. -3 HP.' } },
      { label: 'Huddle in a hollow', hint: 'safe, costs 2 turns', effect: { hp: 0, log: 'You huddle in a hollow until the wind drops.' } },
      { label: 'Chew mountain herbs', hint: 'needs Mountain Herbs — warm, +2 HP', needs: 'herbs', effect: { hp: 2, take: 'herbs', log: 'The bitter herbs warm you from inside. +2 HP.' } },
    ],
  },
  {
    id: 'bandit',
    name: 'Trail Bandit',
    text: 'A ragged figure steps out from the pines, hand on a knife. "Toll," he says. "Or turn back."',
    options: [
      { label: 'Fight him', hint: 'risky: -4 HP, he drops supplies', effect: { hp: -4, give: 'meat', log: 'You fight him off. He flees, dropping a packet of dried meat.' } },
      { label: 'Turn back a little', hint: 'safe, costs 2 turns', effect: { hp: 0, log: 'You give ground, then circle wide around him.' } },
      { label: 'Show the wolfbane charm', hint: 'needs Wolfbane Charm — he backs off', needs: 'charm', effect: { hp: 0, log: 'He sees the charm and pales. "Wolf-friend," he mutters, and lets you pass.' } },
    ],
  },
  {
    id: 'goatherd',
    name: 'Lost Goatherd',
    text: 'A goatherd sits by the trail, ankle swollen, goats scattered. "Help me up," she asks, "and I will tell you true."',
    options: [
      { label: 'Carry her to the pines', hint: 'costs 2 turns, learn a hint', effect: { hp: 0, log: 'You carry her to shelter. "Mind the east trail on your way back," she says. "It will not hold."' } },
      { label: 'Leave her and hurry on', hint: 'quick, but cold-hearted', effect: { hp: 0, log: 'You hurry on. Her eyes follow you a long way.' } },
      { label: 'Bind her ankle with herbs', hint: 'needs Mountain Herbs — she pays you', needs: 'herbs', effect: { hp: 0, take: 'herbs', give: 'meat', log: 'The herbs bind her ankle. She presses dried meat into your hands. "For the road."' } },
    ],
  },
  {
    id: 'climber',
    name: 'Fellow Climber',
    text: 'A climber rests against a cairn, pack open, trading supplies. "Going up?" she asks. "Going down is worse, they say."',
    options: [
      { label: 'Trade stories, share the trail', hint: 'safe, learn the pass', effect: { hp: 0, log: 'You swap trail news. "The east trail will not hold on the way back," she warns. "Take the low way."' } },
      { label: 'Buy dried meat for nothing', hint: 'she just gives it — climbers share', effect: { hp: 0, give: 'meat', log: 'She presses a packet of dried meat into your hand. "Climbers share. Pass it on."' } },
      { label: 'Ask her to carry your pack a while', hint: 'needs Goat Friend — the goat carries it', needs: 'goat-friend', effect: { hp: 2, log: 'Your goat friend carries the pack a while. Your shoulders thank you. +2 HP.' } },
    ],
  },
  {
    id: 'wolf',
    name: 'Hungry Wolf',
    text: 'A grey wolf pads onto the trail ahead, ribs showing, eyes on your pack.',
    options: [
      { label: 'Drive it off with a shout', hint: 'risky: -3 HP', effect: { hp: -3, log: 'You shout and wave your arms. It snaps at your leg as it goes. -3 HP.' } },
      { label: 'Back away slowly', hint: 'safe, costs 2 turns', effect: { hp: 0, log: 'You back away, eyes down, until the trail bends.' } },
      { label: 'Toss it dried meat', hint: 'needs Dried Meat — safe, it leaves fed', needs: 'meat', effect: { hp: 0, take: 'meat', log: 'It wolfs the meat down and trots off, tail low, fed for once.' } },
    ],
  },
];

// Pick an encounter for a marker, by region and seed.
export function encounterFor(rng, region) {
  const pool = ENCOUNTERS.filter((e) => e.id !== 'goatherd' || region === 6);
  return rng.pick(pool.length ? pool : ENCOUNTERS);
}

// The beast den: the quest's own fight. Needs the charm to end well.
export const BEAST_ENCOUNTER = {
  id: 'beast',
  name: 'The Crag Beast',
  text: 'The beast fills the den mouth — grey fur, yellow eyes, breath like a forge. It has eaten every climber who came unready.',
  options: [
    { label: 'Fight it bare-handed', hint: 'risky: -8 HP, may still win', effect: { hp: -8, log: 'You fight with rock and fists. You win — barely. -8 HP.' } },
    { label: 'Hold the wolfbane charm high', hint: 'needs Wolfbane Charm — driven out, unhurt', needs: 'charm', effect: { hp: 0, log: 'The charm flares bitter in the air. The beast howls and flees over the ridge.' } },
    { label: 'Slip away for now', hint: 'safe, the beast stays', effect: { hp: 0, flee: true, log: 'You slip back down the trail. The beast is still there, waiting.' } },
  ],
};

// Resolve one choice against a game state. The state needs:
// { hp, gear: string[], log: string[], turns } — mutated in place.
// Returns the log line, or null when the option cannot be used.
export function resolveEncounter(state, encounter, choiceIndex) {
  const option = encounter.options[choiceIndex];
  if (!option) return null;
  if (option.needs && !state.gear.includes(option.needs)) return null;
  const fx = option.effect;
  if (fx.hp) state.hp += fx.hp;
  if (fx.take) {
    const at = state.gear.indexOf(fx.take);
    if (at >= 0) state.gear.splice(at, 1);
  }
  if (fx.give && !state.gear.includes(fx.give)) state.gear.push(fx.give);
  state.log.push(fx.log);
  return fx;
}
