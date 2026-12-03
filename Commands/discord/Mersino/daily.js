const { EmbedBuilder } = require('discord.js');
const { getUserInfo, addMerseCoins, getMerseCoins, mersecoinsEmoji, formatNombre } = require('../../../function/merseCoinsFunction');
const db = require('../../../function/db');


module.exports.runSlash = async (client, interaction) => {

    const userInfo = await getUserInfo(interaction.user.id);
    if (userInfo === undefined) return interaction.reply({ content: "Vous n'avez pas de compte", ephemeral: true });

    const lastDaily = new Date(userInfo.lastDailyGet);
    const timestamp = new Date();
    timestamp.setHours(22, 0, 0, 0);

    const date = new Date();
    console.log(userInfo.lastDailyGet)
    console.log(lastDaily.getMonth())
    console.log(date.getMonth())
    console.log((lastDaily.getDate() < date.getDate() && lastDaily.getMonth() == date.getMonth()))
    if (lastDaily.getDate() < date.getDate() || lastDaily.getMonth() != date.getMonth() || userInfo.lastDailyGet == null) {
        const sql = "UPDATE compte SET lastDailyGet = ? WHERE discord = ?";
        const now = new Date();
        await db.query(sql, [now, interaction.user.id]);
        const getNbMersecoins = await db.query("SELECT grade.daily FROM grade INNER JOIN compte ON compte.grade = grade.id_grade WHERE compte.discord = ?", [interaction.user.id]);
        await addMerseCoins(interaction.user.id, getNbMersecoins[0].daily, false, "discord");
        const coins = await getMerseCoins(interaction.user.id);
        const embed = new EmbedBuilder()
            .setColor('#0099ff')
            .setTitle('Daily')
            .setDescription(`Vous avez récupéré **${formatNombre(getNbMersecoins[0].daily)}** ${mersecoinsEmoji} !`)
            .addFields(
                { name: 'Mersecoins', value: `${formatNombre(coins)}`, inline: true },
                { name: 'Prochain daily', value: `<t:${timestamp.getTime() / 1000}:R>`, inline: true }
            )
            .setTimestamp()
            .setFooter({ text: 'Mersino' });
        await interaction.reply({ embeds: [embed] });
    } else {
        const embed = new EmbedBuilder()
            .setColor('#0099ff')
            .setTitle('Daily')
            .setDescription(`Vous avez déjà récupéré votre daily !`)
            .addFields(
                { name: 'Prochain daily', value: `<t:${timestamp.getTime() / 1000}:R>`, inline: true }
            )
            .setTimestamp();
        return interaction.reply({ embeds: [embed] });
    }


}

module.exports.help = {
    name: "daily",
    aliases: ['d'],
    category: "mersino",
    description: "Commande qui permet de recuperer 50 mersecoins tout les 24h."
}