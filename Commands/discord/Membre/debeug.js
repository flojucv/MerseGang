const { EmbedBuilder, ActionRowBuilder, ButtonBuilder } = require('discord.js');

module.exports.runSlash = async(client, interaction) => {

    const embedDebeug = new EmbedBuilder()
    .setDescription(`**<@${interaction.user.id}>**,\nVous entrez dans le mode de debeug du bot.\n**__Chaque action que vous faites n'entraînera des modifications que pour votre compte.__**`)
    .setColor("#B4E0E0")
    .setTimestamp()
    .setFooter({ text: "Mode debeug" });

    const buttonDebeugMersino = new ActionRowBuilder()
    .addComponents(
        new ButtonBuilder()
        .setCustomId('debeugMersino')
        .setLabel('| Supprimer vos parties en cours de Mersino')
        .setStyle('Primary')
        .setEmoji('🎰')
    )

    return interaction.reply({
        embeds: [embedDebeug],
        components: [buttonDebeugMersino],
        ephemeral: true
    });
}

module.exports.help = {
    name: "debeug",
    aliases: ['debeug'],
    category: "membre",
    description: "Permet de debeugger le bot.",
}