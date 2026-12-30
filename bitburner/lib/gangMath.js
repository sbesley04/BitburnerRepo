/** The game's gang formulas, without BitNode changes. Good for comparing tasks. */

const SKILLS = [["hackWeight", "hack"], ["strWeight", "str"], ["defWeight", "def"], ["dexWeight", "dex"], ["agiWeight", "agi"], ["chaWeight", "cha"]];

function skill(task, member, difficultyFactor) {
    const total = SKILLS.reduce((sum, [weight, stat]) => sum + (task[weight] / 100) * member[stat], 0);
    return Math.max(0, total - difficultyFactor * task.difficulty);
}

const land = (gang, exponent) => Math.max(0.005, Math.pow(gang.territory * 100, exponent) / 100);

export function respectGain(gang, member, task) {
    return 11 * task.baseRespect * skill(task, member, 4) * land(gang, task.territory.respect) * gang.wantedPenalty;
}

export function moneyGain(gang, member, task) {
    return 5 * task.baseMoney * skill(task, member, 3.2) * land(gang, task.territory.money) * gang.wantedPenalty;
}

export function wantedGain(gang, member, task) {
    if (task.baseWanted === 0) return 0;
    const amount = skill(task, member, 3.5) * land(gang, task.territory.wanted);
    if (amount === 0) return 0;
    if (task.baseWanted < 0) return 0.4 * task.baseWanted * amount;
    return Math.min(100, (7 * task.baseWanted) / Math.pow(3 * amount, 0.8));
}

/**
 * What a task adds to the respect that counts, which shrinks as the wanted
 * level catches up with it. While the wanted level is low this is just the
 * respect gained. When it is high, lowering it comes out on top.
 */
export function usefulRespect(gang, member, task) {
    const ratio = gang.wantedLevel / gang.respect;
    let wanted = wantedGain(gang, member, task);
    // Each member doing this also takes a flat share off the wanted level.
    if (task.baseWanted < 0) wanted -= gang.wantedLevel * 0.0001;
    return (1 + 2 * ratio) * respectGain(gang, member, task) - wanted;
}

/** The skills this kind of gang relies on. */
export function mainSkills(gang) {
    return gang.isHacking ? ["hack", "cha"] : ["str", "def", "dex", "agi"];
}

/** A member's average main skill before multipliers. Shows how much training they still need. */
export function untrainedLevel(gang, member) {
    const skills = mainSkills(gang);
    return skills.reduce((sum, s) => sum + member[s] / (member[`${s}_mult`] * member[`${s}_asc_mult`]), 0) / skills.length;
}

/**
 * How much stronger ascending has to make a member to be worth starting over.
 * High at first, then lower, since later gains take much longer to earn.
 */
export function ascendAt(multiplier) {
    return 1 + 0.6 / Math.sqrt(multiplier);
}
