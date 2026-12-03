module.exports = async (client, interaction) => {
    const userId = interaction.user.id;

    // Supprimer la partie PUIS arrêter son collecteur
    // (dans cet ordre : le collecteur voit que la partie n'existe plus et ne fait rien)
    for (const games of [client.activeGamesBlackjack, client.activeGamesRoulette, client.activeGamesSlots]) {
        const game = games?.get(userId);
        if (!game) continue;
        games.delete(userId);
        game.collector?.stop('debug');
    }

    return interaction.reply({
        content: `**<@${userId}>**, vos parties en cours de Mersino ont été supprimées.`,
        ephemeral: true
    });
}
