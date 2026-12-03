const { EmbedBuilder, ButtonBuilder, ActionRowBuilder, ButtonStyle } = require('discord.js');
const { mersecoinsEmoji, formatNombre } = require('../../function/merseCoinsFunction');

// Types de paris disponibles
const BET_TYPES = {
    COLOR: 'color',
    NUMBER: 'number',
    EVEN_ODD: 'even_odd',
    DOZEN: 'dozen',
    COLUMN: 'column',
    HIGH_LOW: 'high_low'
};

// Multiplicateurs pour chaque type de pari
const MULTIPLIERS = {
    [BET_TYPES.COLOR]: 2,        // Rouge ou Noir (1:1)
    [BET_TYPES.NUMBER]: 36,      // Numéro spécifique (35:1)
    [BET_TYPES.EVEN_ODD]: 2,     // Pair ou Impair (1:1)
    [BET_TYPES.DOZEN]: 3,        // Douzaine (2:1)
    [BET_TYPES.COLUMN]: 3,       // Colonne (2:1)
    [BET_TYPES.HIGH_LOW]: 2      // 1-18 ou 19-36 (1:1)
};

module.exports = async (client, interaction) => {
    const userId = interaction.user.id;
    // On récupère la partie en cours pour ce joueur
    const game = client.activeGamesRoulette?.get(userId);
    if (!game) {
        await interaction.reply({ content: '❌ Cette partie n\'existe plus.', ephemeral: true });
        return;
    }

    // On récupère la valeur du champ texte
    const value = interaction.fields.getTextInputValue('roulette-number-input');
    const number = parseInt(value, 10);

    // Vérification du numéro
    if (isNaN(number) || number < 0 || number > 36) {
        await interaction.reply({ content: '❌ Veuillez entrer un numéro valide entre 0 et 36.', ephemeral: true });
        return;
    }

    // Pari déjà placé, ou ce n'est pas un pari sur un numéro
    if (game.selected || game.betType !== BET_TYPES.NUMBER) {
        await interaction.reply({ content: '❌ Votre pari est déjà placé.', ephemeral: true });
        return;
    }

    // Prélever la mise (avec revérification du solde)
    const { placeBet, noMoneyEmbed } = require('../../Commands/discord/Mersino/roulette');
    if (!(await placeBet(client, game))) {
        await interaction.update({ embeds: [noMoneyEmbed(game.betAmount)], components: [] });
        return;
    }
    game.betOption = number.toString();

    // Afficher le pari placé
    const embed = new EmbedBuilder()
        .setTitle('🎰 Roulette - Pari placé')
        .setDescription(`Vous avez parié ${formatNombre(game.betAmount)} ${mersecoinsEmoji} sur le numéro ${number}`)
        .setColor('#1E90FF')
        .addFields(
            { name: 'Type de pari', value: 'Numéro', inline: true },
            { name: 'Multiplicateur', value: `x${MULTIPLIERS[game.betType]}`, inline: true }
        );

    const spinButton = new ButtonBuilder()
        .setCustomId('spin-roulette')
        .setLabel('Lancez la Roulette! 🎰')
        .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder().addComponents(spinButton);

    // On répond au modal (nouveau message)
    await interaction.update({
        embeds: [embed],
        components: [row],
        ephemeral: false
    });
}