const logger = require("../../function/logger");
const twitchBdd = require('../../bdd/twitch.json');
const { saveBdd } = require("../../function/bdd");
const { stopIntervalEventAndPoint } = require("../../function/streamEventAndPoint");
const db = require('../../function/db');
const { addMerseCoins } = require("../../function/merseCoinsFunction");

/**
 * @param {import('twitchrequest').Client} twitch
 * @param {import('../../types/twitch').StreamData} streamData
 */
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

    await fetch('http://127.0.0.1:3000/mersegang/v1/internal/live', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${process.env.API_TOKEN}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            live: false
        })
    }).catch((err) => {
        logger.error('Appel api fin de stream impossible pour le website')
    }).then(() => {
        console.log('[API] Envoie de la fin de stream')
    });

    await fetch('http://127.0.0.1:3000/mersegang/v1/internal/bingo/end', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${process.env.API_TOKEN}`,
            'Content-Type': 'application/json'
        },
    }).catch((err) => {
        logger.error('[API] Erreur lors de la fin du bingo')
    }).then(() => {
        console.log('[API] Envoie de fin du bingo')
    });
}