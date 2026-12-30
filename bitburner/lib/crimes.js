/** Crime data from the game, so picking a crime does not need the expensive singularity calls. */

/** Time in seconds. Weights say how much each skill helps. */
export const CRIMES = [
    { name: "Shoplift", time: 2, money: 15e3, difficulty: 0.05, karma: 0.1, weights: { dexterity: 1, agility: 1 } },
    { name: "Rob Store", time: 60, money: 400e3, difficulty: 0.2, karma: 0.5, weights: { hacking: 0.5, dexterity: 2, agility: 1 } },
    { name: "Mug", time: 4, money: 36e3, difficulty: 0.2, karma: 0.25, weights: { strength: 1.5, defense: 0.5, dexterity: 1.5, agility: 0.5 } },
    { name: "Larceny", time: 90, money: 800e3, difficulty: 1 / 3, karma: 1.5, weights: { hacking: 0.5, dexterity: 1, agility: 1 } },
    { name: "Deal Drugs", time: 10, money: 120e3, difficulty: 1, karma: 0.5, weights: { charisma: 3, dexterity: 2, agility: 1 } },
    { name: "Bond Forgery", time: 300, money: 4.5e6, difficulty: 0.5, karma: 0.1, weights: { hacking: 0.05, dexterity: 1.25 } },
    { name: "Traffick Arms", time: 40, money: 600e3, difficulty: 2, karma: 1, weights: { charisma: 1, strength: 1, defense: 1, dexterity: 1, agility: 1 } },
    { name: "Homicide", time: 3, money: 45e3, difficulty: 1, karma: 3, weights: { strength: 2, defense: 2, dexterity: 0.5, agility: 0.5 } },
    { name: "Grand Theft Auto", time: 80, money: 1.6e6, difficulty: 8, karma: 5, weights: { hacking: 1, strength: 1, dexterity: 4, agility: 2, charisma: 2 } },
    { name: "Kidnap", time: 120, money: 3.6e6, difficulty: 5, karma: 6, weights: { charisma: 1, strength: 1, dexterity: 1, agility: 1 } },
    { name: "Assassination", time: 300, money: 12e6, difficulty: 8, karma: 10, weights: { strength: 1, dexterity: 2, agility: 1 } },
    { name: "Heist", time: 600, money: 120e6, difficulty: 18, karma: 15, weights: { hacking: 1, strength: 1, defense: 1, dexterity: 1, agility: 1, charisma: 1 } },
];

/** Karma needed to start a gang outside BitNode 2. */
export const GANG_KARMA = -54_000;

/** Chance from 0 to 1. Leaves out the small intelligence bonus and BitNode changes. */
export function crimeChance(crime, person) {
    let total = 0.025 * person.skills.intelligence;
    for (const [skill, weight] of Object.entries(crime.weights)) total += weight * person.skills[skill];
    return Math.min(1, (total / 975 / crime.difficulty) * person.mults.crime_success);
}

/**
 * Best crime for a person right now.
 * @param {{skills: object, mults: object}} person
 * @param {"money" | "karma"} goal
 */
export function bestCrime(person, goal) {
    const perSecond = (crime) => {
        const chance = crimeChance(crime, person);
        // Failing still gives a quarter of the karma, but no money.
        const gain = goal === "karma" ? crime.karma * (chance + (1 - chance) / 4) : crime.money * chance;
        return gain / crime.time;
    };
    return CRIMES.reduce((best, crime) => (perSecond(crime) > perSecond(best) ? crime : best));
}
