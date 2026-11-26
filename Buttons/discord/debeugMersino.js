module.exports = async (client, interaction) => {
    if(client.activeGamesBlackjack.get(interaction.user.id)) {
        client.activeGamesBlackjack.delete(interaction.user.id);
    }
    if(client.activeGamesRoulette.get(interaction.user.id)) {
        client.activeGamesRoulette.delete(interaction.user.id);
    }
    if(client.activeGamesSlots.get(interaction.user.id)) {
        client.activeGamesSlots.delete(interaction.user.id);
    }

    return interaction.reply({
        content: `**<@${interaction.user.id}>**, vos parties en cours de Mersino ont été supprimées.`,
        ephemeral: true
    });
}