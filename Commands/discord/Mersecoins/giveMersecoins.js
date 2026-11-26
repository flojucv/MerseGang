const { EmbedBuilder, ApplicationCommandOptionType } = require("discord.js");
const db = require('../../../function/db');
const { addMerseCoins, mersecoinsEmoji } = require("../../../function/merseCoinsFunction");

module.exports.runSlash = async(client, interaction) => {
    const user = interaction.options.getUser("utilisateur");
    const firstUser = interaction.user;
    const amount = interaction.options.getInteger("montant");

    const verifUser = "SELECT * FROM compte WHERE discord = ?";
    const responseUser = await db.query(verifUser, [user.id]);
    if (responseUser.length === 0)  return interaction.reply({ content: "❌| L'utilisateur n'a pas de compte.", ephemeral: true });

    const verifUserFirst = await db.query(verifUser, [firstUser.id]);
    if (verifUserFirst.length === 0) return interaction.reply({ content: "❌| Vous n'avez pas de compte.", ephemeral: true });
    if(verifUserFirst[0].mersecoins < amount)  return interaction.reply({ content: "❌| Vous n'avez pas assez de MerseCoins pour faire ce don.", ephemeral: true });

    await addMerseCoins(firstUser.id, -amount, false, "discord");
    await addMerseCoins(user.id, amount, false, "discord");

    const embed = new EmbedBuilder()
        .setFooter({ text: "MerseCoins SYSTEM", iconURL: "https://cdn.discordapp.com/attachments/1069524271946268672/1135491536126230628/mersecoins.png" })
        .setColor("Purple")
        .setDescription(`Vous avez donné **${amount}** ${mersecoinsEmoji} à ${user.tag}.`);
    interaction.reply({ embeds: [embed], ephemeral: true });

    const embedUser = new EmbedBuilder()
        .setFooter({ text: "MerseCoins SYSTEM", iconURL: "https://cdn.discordapp.com/attachments/1069524271946268672/1135491536126230628/mersecoins.png" })
        .setColor("Purple")
        .setDescription(`Vous avez reçu **${amount}** ${mersecoinsEmoji} de ${firstUser.tag}.`);
    user.send({ embeds: [embedUser] }).catch(err => {
        console.error(`Impossible d'envoyer un message à ${user.tag} : ${err}`);
        interaction.followUp({ content: `❌| Impossible d'envoyer un message à ${user.tag}.`, ephemeral: true });
    });
    return;
}

module.exports.help = {
    name: "don",
    aliases: ['dons'],
    category: "mersecoins",
    description: "Donner des MerseCoins à une autre personne.",
    options: [
        {
            name: "utilisateur",
            description: "L'utilisateur à qui vous voulez donner des MerseCoins.",
            type: ApplicationCommandOptionType.User, // USER
            required: true
        },
        {
            name: "montant",
            description: "Le montant de MerseCoins à donner.",
            type: ApplicationCommandOptionType.Integer, // INTEGER
            required: true,
            minValue: 1
        }
    ]
}