const twitchJson = require('../../bdd/twitch.json');
const { saveBdd } = require('../../function/bdd');
const { startIntervalEventAndPoint, stopIntervalEventAndPoint } = require('../../function/streamEventAndPoint');
const logger = require('../../function/logger');
require('dotenv').config();

/** Prévient l'API (site, shop) du début / de la fin forcée du stream. */
function notifyApi(live) {
    return fetch('http://127.0.0.1:3000/mersegang/v1/internal/live', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${process.env.API_TOKEN}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ live })
    }).catch((err) => logger.error(`[API] Statut du live forcé non envoyé : ${err.message}`));
}

module.exports.run = async (client, channel, user, message, self, args) => {
    if(twitchJson.stream) {
        twitchJson.stream = false;
        twitchJson.doubleMersecoins = false;
        twitchJson.unEvent = false;
        twitchJson.typeEvent = "";
        twitchJson.uneQuestion = {};
        twitchJson.propositionEnable = false;
        twitchJson.listeUser = [];
        saveBdd("twitch", twitchJson);
        stopIntervalEventAndPoint();
        await notifyApi(false);
        client.action(channel, "✅| Arrêt forcé !")

    } else {
        twitchJson.stream = true;
        twitchJson.listeUser = [];
        saveBdd("twitch", twitchJson);
        startIntervalEventAndPoint();
        await notifyApi(true);
        client.action(channel, "✅| Lancement forcé !")
    }
}

module.exports.help = {
    name: "forcestream",
    aliases: ['forcestream'],
    cooldown: "1s",
    description: "Permet de forcé le lancement des fonctions",
    permissions: "users",
    users: ["flojucv", "mersedi_"]
}