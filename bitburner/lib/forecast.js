/** Guesses where a stock is going from its past prices. Costs no RAM. */

/** Ticks of history to look at. Stocks may turn around every 75 ticks. */
export const LONG = 60;
/** Ticks needed to notice that a stock has turned around. */
const SHORT = 12;
/** Ticks needed before a guess means anything. */
export const ENOUGH = 25;

const shareUp = (prices) => {
    let ups = 0;
    for (let i = 1; i < prices.length; i++) if (prices[i] > prices[i - 1]) ups++;
    return ups / (prices.length - 1);
};

/**
 * @param {number[]} prices oldest first
 * @returns {{forecast: number, volatility: number} | null} chance to go up next
 *   tick and the average change per tick, or null with too little history
 */
export function guess(prices) {
    if (prices.length <= ENOUGH) return null;
    const recent = prices.slice(-LONG - 1);
    let changes = 0;
    for (let i = 1; i < recent.length; i++) changes += Math.abs(recent[i] / recent[i - 1] - 1);
    const long = shareUp(recent);
    const short = shareUp(prices.slice(-SHORT - 1));
    // The last few ticks going the other way means it probably turned around.
    const turned = (long > 0.5 && short <= 1 / 3) || (long < 0.5 && short >= 2 / 3);
    // Lean towards 50%, since a short history overstates how sure things are.
    const steps = recent.length - 1;
    const careful = 0.5 + (long - 0.5) * (steps / (steps + 20));
    return { forecast: turned ? 0.5 : careful, volatility: changes / steps };
}
