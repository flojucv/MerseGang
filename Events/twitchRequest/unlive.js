const logger = require("../../function/logger");
const twitchBdd = require('../../bdd/twitch.json');
const { saveBdd } = require("../../function/bdd");
const { stopIntervalEventAndPoint } = require("../../function/streamEventAndPoint");
const db = require('../../function/db');
const { addMerseCoins } = require("../../function/merseCoinsFunction");

module.exports = async (twitch, streamData) => {
    logger.warn('[TWITCH] Fin du live de Mersedi detecter');
    stopIntervalEventAndPoint();

    twitchBdd.stream = false;
    twitchBdd.doubleMersecoins = false;
    twitchBdd.unEvent = false;
    twitchBdd.typeEvent = "";
    twitchBdd.uneQuestion = {};
    twitchBdd.propositionEnable = false;
    twitchBdd.listeUser = [];

    // Ajout : incrémenter twitchStreack pour les absents
    const sql = "SELECT twitch FROM compte";
    const users = await db.query(sql);
    if (users && Array.isArray(users)) {
        for (const user of users) {
            if (!twitchBdd.listeUserPresentOneTime.includes(user.twitch)) {
                await db.query("UPDATE compte SET twitchStreack = twitchStreack + 1 WHERE twitch = ?", [user.twitch]);
            } else {
                await db.query("UPDATE compte SET twitchStreack = 0 WHERE twitch = ?", [user.twitch]);
            }
        }
    }

    const sqlApplyStreak = "SELECT * FROM compte WHERE twitchStreack >= 5;";
    const usersWithStreak = await db.query(sqlApplyStreak);
    if (usersWithStreak && Array.isArray(usersWithStreak)) {
        for (const user of usersWithStreak) {
            let streak = user.twitchStreack;
            if (streak > 100) streak = 100;
            let toRemove = Math.floor(user.mersecoins * (streak / 100));
            // On retire au maximum tous les mersecoins, jamais plus
            if (toRemove > user.mersecoins) toRemove = user.mersecoin;
            await addMerseCoins(user.twitch, -toRemove, false, "twitch");
            console.log(`Retiré ${toRemove} à ${user.twitch} (streak ${streak}%)`);
        }
    }
    twitchBdd.listeUserPresentOneTime = [];
    saveBdd("twitch.json", twitchBdd);
}