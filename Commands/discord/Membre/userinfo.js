const { EmbedBuilder, ApplicationCommandOptionType } = require('discord.js');
const db = require('../../../function/db');
const moment = require("moment");
const { mersecoinsEmoji, formatNombre } = require('../../../function/merseCoinsFunction');

module.exports.runSlash = async (client, interaction) => {
    let member = interaction.member;
    let link, money, grade;
    const target = interaction.options.getUser('utilisateur');
    if (target) member = interaction.guild.members.cache.find(member => member.id === target.id);
    const user = member.user;

    /*-----TWITCH PARTIE-----*/
    const sql = "SELECT * FROM compte INNER JOIN grade ON grade.id_grade = compte.grade WHERE discord = ?";
    const response = await db.query(sql, [user.id]);
    if (response.length == 0) { link = "Non lier"; money = 0; grade = "aucun"; mariage = "Célibataire" } else { link = response[0].twitch; money = response[0].mersecoins; grade = response[0].grade_name; mariage = response[0].mariage; };
    grade = grade.charAt(0).toUpperCase() + grade.slice(1);

    /*-----MERSINO PARTIE-----*/
    const [
        miseGlobal,
        nbrGameByType,
        bigMise
    ] = await Promise.all([
        await db.query("SELECT SUM(mise) AS NbrMise, SUM(CASE WHEN finalType = 'loose' THEN mise ELSE 0 END) AS NbrPerdu FROM historique_casino WHERE user_id = ?;", [user.id]),
        await db.query("SELECT `type`, COUNT(id) AS nbrGame, COUNT(CASE WHEN finalType = 'win' THEN 1 ELSE NULL END) AS nbrWin, COUNT(CASE WHEN finalType='draw' THEN 1 ELSE NULL END) AS nbrDraw, COUNT(CASE WHEN finalType='loose' THEN 1 ELSE NULL END) AS nbrLoose FROM historique_casino WHERE user_id = ? GROUP BY `type`;", [user.id]),
        await db.query("SELECT user_id,  mise AS miseMax, `type`, finalType FROM historique_casino WHERE mise = (SELECT MAX(mise) FROM historique_casino WHERE user_id = ?);", [user.id])
    ]);

    console.log(miseGlobal, nbrGameByType, bigMise);

    const embedUserInfo = new EmbedBuilder()
        .setAuthor({ name: "Bot by flojucv", iconURL: "https://media.discordapp.net/attachments/894234723747004426/995231775762690138/logo512x512.png", url: "https://discord.gg/p2QC3NQSmG" })
        .setColor('#CCE0B4')
        .setThumbnail(user.displayAvatarURL())
        .setDescription(`Plus d'informations à propos de **${user.username}**`)
        .addFields(
            { name: "Nom", value: `${user.tag}` },
            { name: "Surnom", value: `${member.nickname === null ? 'Pas de surnom' : `${member.nickname}`}` },
            { name: "Bot ?", value: `${user.bot ? 'true' : 'false'}` },
            { name: "Rôles", value: `${member.roles.cache.map(roles => `\`${roles.name}\``).join(', ')}` },
            { name: "Crée le", value: `${moment(user.createdAt).format("DD/MM/YYYY | hh:mm")}` },
            { name: "Rejoins le ", value: `${moment(member.joinedAt).format('DD/MM/YYYY | hh:mm')}` },
            { name: "-------------------------------------------------------", value: "ㅤㅤㅤㅤㅤㅤㅤTWITCH PARTIE" },
            { name: "Compte lier : ", value: `${link}`, inline: true },
            { name: "MerseCoins : ", value: `${formatNombre(money)}`, inline: true },
            { name: "Grade : ", value: `${grade}`, inline: true },
            { name: "Mariage :", value: `${mariage}` },
        )
        .setFooter({ text: `Commande executez par ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();

    if (miseGlobal[0].NbrMise) {
        embedUserInfo.addFields(
            { name: "-------------------------------------------------------", value: "ㅤㅤㅤㅤㅤㅤㅤMERSINO PARTIE" },
            { name: 'Nombre de mersecoins misées', value: `${formatNombre(miseGlobal[0].NbrMise || 0)} ${mersecoinsEmoji}`, inline: true },
            { name: 'Nombre de mersecoins perdus', value: `${formatNombre(miseGlobal[0].NbrPerdu || 0)} ${mersecoinsEmoji}`, inline: true },
            { name: '-------------------------', value: `__**Plus grosse mise :**__` },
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
    }

    return interaction.reply({ embeds: [embedUserInfo] })

}

module.exports.help = {
    name: "userinfo",
    aliases: ['userinfo'],
    category: "membre",
    description: "Renvoie des informations sur un utilisateur ou vous même.",
    usage: "[@mention]",
    options: [
        {
            type: ApplicationCommandOptionType.User,
            name: "utilisateur",
            description: "L'utilisateur dont vous souhaitez avoir les informations.",
            required: false,
        }
    ]
}