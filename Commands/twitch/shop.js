const db = require('../../function/db');
const shopApi = require('../../function/shopApi');

module.exports.run = async (client, channel, user, message, self, args) => {
    if (!args[0]) {
        const shop = await db.query("SELECT id_shop FROM shop");
        if (!shop || shop.length === 0) {
            return client.action(channel, "Le shop est vide... (Mersedi est un flemmard...)");
        }
        return client.action(channel, "Si tu veut voir le shop rend toi sur le discord ou regarde via se lien : https://mersegang.flojucvcreator.fr/shop ");
    }

    const idShop = Number(args[0]);
    if (!Number.isInteger(idShop)) return client.action(channel, "❌| Vous n'avez pas mis le numéro de l'article à acheter.");

    // L'annonce "X a acheté Y" est faite par shopApi.startPurchaseAnnouncer
    const result = await shopApi.buy(idShop, { twitch: user.username });
    if (!result.ok) return client.action(channel, `❌| ${user.username}, ${result.message}`);
}

module.exports.help = {
    name: "shop",
    aliases: ['shop'],
    cooldown: "1m",
    description: "Que vas-tu acheter avec tes MerseCoins ?",
    permissions: false
}
