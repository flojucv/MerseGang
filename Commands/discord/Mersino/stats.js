const { EmbedBuilder } = require('discord.js');
const { mersecoinsEmoji, formatNombre } = require('../../../function/merseCoinsFunction');
const db = require('../../../function/db');


module.exports.runSlash = async (client, interaction) => {
    const sqlMise = "SELECT SUM(mise) AS NbrMise, SUM(CASE WHEN finalType = 'loose' THEN mise ELSE 0 END) AS NbrPerdu FROM historique_casino;";
    const response = await db.query(sqlMise);

    const nbrPlayer = await db.query("SELECT COUNT(DISTINCT user_id) AS nbrPlayer FROM historique_casino;");
    const bigPlayer = await db.query("SELECT  user_id, COUNT(id) AS nbrGame,  SUM(mise) AS totalMise FROM historique_casino GROUP BY user_id ORDER BY nbrGame DESC LIMIT 1");

    const nbrGameByType = await db.query("SELECT `type`, COUNT(id) AS nbrGame, COUNT(CASE WHEN finalType = 'win' THEN 1 ELSE NULL END) AS nbrWin, COUNT(CASE WHEN finalType='draw' THEN 1 ELSE NULL END) AS nbrDraw, COUNT(CASE WHEN finalType='loose' THEN 1 ELSE NULL END) AS nbrLoose FROM historique_casino GROUP BY `type`;");

    const bigMise = await db.query("SELECT user_id,  mise AS miseMax, `type`, finalType FROM historique_casino WHERE mise = (SELECT MAX(mise) FROM historique_casino);");
    console.log(bigMise)


    console.log(response)
    const embed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('Statistiques du Mersino')
        .setDescription('Voici les statistiques du Mersino :')
        .addFields(
            { name: '-------------------------', value: `__**Statistique des mises :**__ :` },
            { name: 'Nombre de mersecoins misées', value: `${formatNombre(response[0].NbrMise || 0)} ${mersecoinsEmoji}`, inline: true },
            { name: 'Nombre de mersecoins perdus', value: `${formatNombre(response[0].NbrPerdu || 0)} ${mersecoinsEmoji}`, inline: true },

            { name: '-------------------------', value: `__**Statistique user :**__` },
            { name: 'Nombre de joueurs', value: `${formatNombre(nbrPlayer[0].nbrPlayer)}`, inline: true },
            { name: '-------------------------', value: '__**Plus gros joueur :**__' },
            { name: 'Nom :', value: `<@${bigPlayer[0].user_id}>`, inline: true },
            { name: 'Nombre de parties jouées :', value: `${formatNombre(bigPlayer[0].nbrGame)}`, inline: true },
            { name: 'Total misé :', value: `${formatNombre(bigPlayer[0].totalMise)} ${mersecoinsEmoji}`, inline: true },
            { name: '-------------------------', value: `__**Plus grosse mise :**__` },
            { name: 'Joueur :', value: `<@${bigMise[0].user_id || 0}>`, inline: true },
            { name: 'Mise :', value: `${formatNombre(bigMise[0].miseMax || 0)} ${mersecoinsEmoji}`, inline: true },
            { name: 'Type de jeu :', value: `${bigMise[0].type || 'Aucun'}`, inline: true },
            { name: 'Résultat :', value: `${bigMise[0].finalType || 'Aucun'}`, inline: true },

            { name: '-------------------------', value: '__**Statistique de partie jouer :**__' },
            { name: 'Nombre de parties jouées', value: `${formatNombre(nbrGameByType.reduce((acc, type) => acc + type.nbrGame, 0))} parties jouées` },
            ...nbrGameByType.map(type => ({
                name: `${type.type} (Win|${type.nbrDraw == 0 ? 'Lose' : 'Draw|Lose'})`,
                value: `${formatNombre(type.nbrGame)} parties jouées (${type.nbrWin}|${(type.nbrDraw == 0) ? type.nbrLoose : type.nbrDraw + '|' + type.nbrLoose})`,
                inline: true
            }))
        )

    await interaction.reply({ embeds: [embed] });
}

module.exports.help = {
    name: "stats",
    aliases: ['s'],
    category: "mersino",
    description: "Commande qui permet de voir les stats du casino (qui gagne toujours)."
}