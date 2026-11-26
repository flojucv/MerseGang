const config = require("../../bdd/config.json")
const db = require('../../function/db');
const { saveBdd } = require("../../function/bdd");
const twitchJson = require('../../bdd/twitch.json');
const { msgLog } = require("../../function/logs");
const logger = require("../../function/logger");

module.exports = async (client, interaction) => {
    const pseudoTwitch = interaction.customId.split(";")[1];
    const sqlCompte = "SELECT * FROM compte WHERE twitch = ?";
    const comptes = await db.query(sqlCompte, [pseudoTwitch]);
    if (comptes.length > 0) {
        interaction.reply("❌| Vous avez déjà lié votre compte.").then(message => { setTimeout(() => message.delete().catch(err => console.log(err)), 5000); });
        interaction.message.delete();
    } else {
        const sqlInsertCompte = "INSERT INTO compte (twitch, discord, grade, mersecoins) VALUES (?, ?, (SELECT id_grade FROM grade WHERE grade_name = ?), ?)";
        const response = await db.query(sqlInsertCompte, [pseudoTwitch, interaction.user.id, 'viewer', 0]);
        interaction.message.delete();
        if (response) {
            interaction.reply("✅| Votre compte a bien été lier.").then(message => { setTimeout(() => message.delete().catch(err => console.log(err)), 5000); });
            const sqlSearchAccount = "SELECT * FROM compte WHERE twitch = ?";
            const comptes = await db.query(sqlSearchAccount, [pseudoTwitch]);
            if (comptes.length == 1) {
                twitchJson.listeUser.push(pseudoTwitch);
                saveBdd('twitch', twitchJson);
                console.log(`${msgLog(config.channels[0])} ${pseudoTwitch} à rejoins la collecte de point.`);
            }
            logger.log("info", `[Discord]  Compte lier ${pseudoTwitch}`);
            return;
        } else {
            return interaction.reply("❌| Une erreur est survenue merci de contactez un administrateur").then(message => { setTimeout(() => message.delete().catch(err => console.log(err)), 5000); });
        }

    }
}