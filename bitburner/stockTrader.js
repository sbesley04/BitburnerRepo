import { guess, LONG } from "./lib/forecast.js";
import { log, money, parseArgs, parseMoney } from "./lib/util.js";

const HELP = `
Trades stocks. With 4S Market Data for the API it knows the odds. Without it,
it watches prices for a few minutes first and guesses, which earns less.
Bets on falling stocks too in BitNode 8 or with Source-File 8.2.

  run stockTrader.js
  run stockTrader.js --sell       sell everything and stop

  --reserve 10m     money to keep
  --buy-access      buy the accounts it needs, and 4S data once that costs
                    less than a fifth of your money`;

const COMMISSION = 100_000;
/** How much more 4S data for the API costs in some BitNodes. */
const DATA_COST_FACTOR = { 7: 2, 9: 4, 11: 4, 13: 10 };
/** Ticks a position is expected to last, to judge if it earns back its costs. */
const HOLD = 20;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["reserve", "10m"], ["buy-access", false], ["sell", false]], HELP);
    if (!flags) return;
    const reserve = parseMoney(flags.reserve);
    if (!haveAccess(ns, flags["buy-access"], reserve)) return;

    const { currentNode, ownedSF } = ns.getResetInfo();
    const canShort = currentNode === 8 || (ownedSF.get(8) ?? 0) >= 2;
    const symbols = ns.stock.getSymbols();
    const history = Object.fromEntries(symbols.map((sym) => [sym, []]));

    if (flags.sell) {
        for (const sym of symbols) sellAll(ns, sym, canShort);
        ns.tprint("Sold all stocks.");
        return;
    }

    let exact = false;
    while (true) {
        if (flags["buy-access"]) buyData(ns, reserve);
        if (!exact && ns.stock.has4SDataTixApi()) {
            exact = true;
            log(ns, "Using 4S data");
        }

        const stocks = symbols.map((sym) => look(ns, sym, history[sym], exact)).filter((stock) => stock.known);
        for (const stock of stocks) {
            // Get out as soon as the odds are no longer good.
            if (stock.long > 0 && stock.forecast <= 0.5) sellLong(ns, stock);
            if (stock.short > 0 && stock.forecast >= 0.5) sellShort(ns, stock);
        }
        stocks.sort((a, b) => Math.abs(gainPerTick(b)) - Math.abs(gainPerTick(a)));
        for (const stock of stocks) {
            const odds = Math.abs(stock.forecast - 0.5);
            if (odds < (exact ? 0.05 : 0.1) || (stock.forecast < 0.5 && !canShort)) continue;
            buy(ns, stock, reserve);
        }
        await ns.stock.nextUpdate();
    }
}

/** Expected change of the price per tick, as a share of it. */
const gainPerTick = (stock) => stock.volatility * (2 * stock.forecast - 1);

/** @param {NS} ns */
function look(ns, sym, prices, exact) {
    prices.push(ns.stock.getPrice(sym));
    if (prices.length > LONG + 1) prices.shift();
    const [long, longPrice, short, shortPrice] = ns.stock.getPosition(sym);
    const stock = { sym, long, longPrice, short, shortPrice };
    if (exact) {
        // Volatility is the biggest change per tick. The average is half of it.
        return { ...stock, known: true, forecast: ns.stock.getForecast(sym), volatility: ns.stock.getVolatility(sym) / 2 };
    }
    const guessed = guess(prices);
    return { ...stock, known: guessed !== null, ...guessed };
}

/** @param {NS} ns */
function buy(ns, stock, reserve) {
    const { sym } = stock;
    const rising = stock.forecast > 0.5;
    const price = rising ? ns.stock.getAskPrice(sym) : ns.stock.getBidPrice(sym);
    const budget = ns.getServerMoneyAvailable("home") - reserve - COMMISSION;
    const shares = Math.floor(Math.min(ns.stock.getMaxShares(sym) - stock.long - stock.short, budget / price));
    if (shares <= 0) return;
    const spread = ns.stock.getAskPrice(sym) - ns.stock.getBidPrice(sym);
    const gain = shares * price * Math.abs(gainPerTick(stock)) * HOLD;
    if (gain < 2 * (2 * COMMISSION + shares * spread)) return;
    const paid = rising ? ns.stock.buyStock(sym, shares) : ns.stock.buyShort(sym, shares);
    if (paid > 0) log(ns, `${rising ? "Bought" : "Shorted"} ${money(ns, shares * paid)} of ${sym} at ${ns.format.percent(stock.forecast, 0)}`);
}

/** @param {NS} ns */
function sellLong(ns, { sym, long, longPrice }) {
    const got = ns.stock.sellStock(sym, long);
    if (got > 0) log(ns, `Sold ${sym}, profit ${money(ns, long * (got - longPrice) - 2 * COMMISSION)}`);
}

/** @param {NS} ns */
function sellShort(ns, { sym, short, shortPrice }) {
    const got = ns.stock.sellShort(sym, short);
    if (got > 0) log(ns, `Closed the short on ${sym}, profit ${money(ns, short * (shortPrice - got) - 2 * COMMISSION)}`);
}

/** @param {NS} ns */
function sellAll(ns, sym, canShort) {
    const [long, longPrice, short, shortPrice] = ns.stock.getPosition(sym);
    if (long > 0) sellLong(ns, { sym, long, longPrice });
    if (short > 0 && canShort) sellShort(ns, { sym, short, shortPrice });
}

/** Buys or asks for the two accounts that trading needs. */
function haveAccess(ns, mayBuy, reserve) {
    const costs = ns.stock.getConstants();
    const steps = [
        { name: "a WSE account", cost: costs.WseAccountCost, has: ns.stock.hasWseAccount, get: ns.stock.purchaseWseAccount },
        { name: "TIX API access", cost: costs.TixApiCost, has: ns.stock.hasTixApiAccess, get: ns.stock.purchaseTixApi },
    ];
    for (const { name, cost, has, get } of steps) {
        if (has()) continue;
        if (mayBuy && ns.getServerMoneyAvailable("home") - reserve >= cost && get()) {
            ns.tprint(`Bought ${name} for ${money(ns, cost)}.`);
            continue;
        }
        ns.tprint(`Trading needs ${name}, which costs ${money(ns, cost)}. ${mayBuy ? "You cannot afford it yet." : "Run this with --buy-access to buy it."}`);
        return false;
    }
    return true;
}

/** @param {NS} ns */
function buyData(ns, reserve) {
    if (ns.stock.has4SDataTixApi()) return;
    const { currentNode, ownedSF } = ns.getResetInfo();
    const factor = currentNode === 12 ? 1.02 ** ((ownedSF.get(12) ?? 0) + 1) : DATA_COST_FACTOR[currentNode] ?? 1;
    const cost = ns.stock.getConstants().MarketDataTixApi4SCost * factor;
    if (ns.getServerMoneyAvailable("home") - reserve < 5 * cost) return;
    if (ns.stock.purchase4SMarketDataTixApi()) log(ns, `Bought 4S data for ${money(ns, cost)}`);
}
