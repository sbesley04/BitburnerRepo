/** @param {NS} ns */
export async function main(ns) {
    while (true) {
        const info = ActionInfo(ns);
        const [type, name] = DecideAction(ns, info);
        if (!ns.bladeburner.startAction(type, name)) {
            ns.print(`Failed to start ${type}: ${name}`);
            await ns.sleep(1000);
            continue;
        }
        await ns.sleep(ns.bladeburner.getActionTime(type, name));
    }
}

/** @param {NS} ns */
function ActionInfo(ns) {
    const categories = [
        { name: 'Contracts', list: ns.bladeburner.getContractNames() },
        { name: 'Operations', list: ns.bladeburner.getOperationNames() },
        { name: 'Black Operations', list: ns.bladeburner.getBlackOpNames() },
    ];

    const actionData = {};
    for (const { name: type, list } of categories) {
        actionData[type] = list.map(actionName => {
            const [successLow, successHigh] = ns.bladeburner.getActionEstimatedSuccessChance(type, actionName);
            return {
                name: actionName,
                successLow,
                successGap: successHigh - successLow,
                countRemaining: ns.bladeburner.getActionCountRemaining(type, actionName),
            };
        });
    }
    return actionData;
}

/** Pick the action in `actions` with the highest rep gain. */
function bestByRep(ns, type, actions) {
    const repGains = actions.map(a => ns.bladeburner.getActionRepGain(type, a.name));
    return actions[repGains.indexOf(Math.max(...repGains))];
}

/** @param {NS} ns */
function DecideAction(ns, info) {
    const player = ns.getPlayer();
    const [stamina, maxStamina] = ns.bladeburner.getStamina();

    if (player.hp.current < player.hp.max * (2 / 3) || stamina / maxStamina < 0.2) {
        return ['General', 'Hyperbolic Regeneration Chamber'];
    }

    // Black ops must be done in order: only the first uncompleted one is available,
    // and it requires enough rank.
    const nextBlackOp = info['Black Operations'].find(op => op.countRemaining > 0);
    if (nextBlackOp &&
        ns.bladeburner.getRank() >= ns.bladeburner.getBlackOpRank(nextBlackOp.name) &&
        nextBlackOp.successGap < 0.02 && nextBlackOp.successLow > 0.94) {
        return ['Black Operations', nextBlackOp.name];
    }

    const viableOps = info['Operations'].filter(op => op.countRemaining >= 1 && op.successLow > 0.90);
    if (viableOps.length > 0) {
        return ['Operations', bestByRep(ns, 'Operations', viableOps).name];
    }

    const viableContracts = info['Contracts'].filter(c => c.countRemaining >= 1 && c.successLow > 0.85);
    if (viableContracts.length > 0) {
        return ['Contracts', bestByRep(ns, 'Contracts', viableContracts).name];
    }

    if (player.skills.defense < 80) {
        return ['General', 'Training'];
    }
    return ['General', 'Field Analysis'];
}
