const { addMerseCoins, formatNombre } = require("../../function/merseCoinsFunction");
const twitchJson = require('../../bdd/twitch.json');
const db = require('../../function/db');
const { saveBdd } = require("../../function/bdd");
const logger = require("../../function/logger");
require('dotenv').config();

/** Prévient l'API : l'overlay OBS /overlay/quitte-ou-double joue l'animation (selon le montant). */
function annoncerGain(pseudo, montant) {
    fetch('http://127.0.0.1:3000/mersegang/v1/internal/qod', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${process.env.API_TOKEN}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ pseudo, montant, x: 2 })
    }).catch((err) => logger.error(`[API] Animation quitte ou double non envoyée : ${err.message}`));
}


module.exports.run = async (client, channel, user, message, self, args) => {
    if (!args[0]) return client.action(channel, "❌| Vous n'avez pas misé !");
    if (isNaN(args[0])) return client.action(channel, "❌| Vous n'avez pas misé un nombre !");
    const mise = parseInt(args[0]);

    const sql = "SELECT * FROM compte WHERE twitch = ?";
    const response = await db.query(sql, [user.username]);
    if (response.length === 0) return client.action(channel, "❌| Vous n'avez pas créez de compte !");
    if (response.length > 1) return client.action(channel, "[ERROR] Plusieurs comptes trouvées.");
    if (response[0].mersecoins < mise) return client.action(channel, "❌| Vous n'avez pas assez d'argent !");
    if (10 > mise) return client.action(channel, "❌| Vous ne pouvez pas misé en dessous de 10 MerseCoins !");

    await addMerseCoins(response[0].twitch, -mise);
    const choix = ["gagner", "perdue"];
    const definirChoix = choix[Math.floor(Math.random() * choix.length)];

    switch (definirChoix) {
        case 'gagner':
            const gains = await addMerseCoins(response[0].twitch, mise * 2, true);
            annoncerGain(user['display-name'] || response[0].twitch, gains);
            return client.action(channel, `✅| Vous avez gagné ! Vous avez gagné ${formatNombre(gains)} MerseCoins`);
        case 'perdue':
            twitchJson.qod += mise;
            saveBdd('twitch', twitchJson);
            return client.action(channel, `❌| Vous avez perdu ! Votre mise était de ${formatNombre(mise)} MerseCoins`);
    }
}

module.exports.help = {
    name: "quitoudouble",
    aliases: ['qod'],
    cooldown: "15m",
    description: "Doublez votre mise ou perdez tout ! (mise minimale : 10 MerseCoins)",
    permissions: false,
}