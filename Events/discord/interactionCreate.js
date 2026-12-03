const logger = require("../../function/logger");

// Exécute un handler (commande / bouton / modal) en attrapant TOUTES ses erreurs :
// elles sont enregistrées dans les logs et l'utilisateur reçoit un message au lieu de
// "L'application ne répond plus".
async function run(label, interaction, handler) {
    try {
        await handler();
    } catch (error) {
        logger.error(`[Discord] Erreur dans ${label} (utilisateur ${interaction.user.tag}):`, error);

        const content = "❌ Une erreur est survenue, réessayez plus tard.";
        try {
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp({ content, ephemeral: true });
            } else {
                await interaction.reply({ content, ephemeral: true });
            }
        } catch {
            // Impossible de prévenir l'utilisateur (interaction expirée, etc.) : déjà loggé
        }
    }
}

module.exports = async (client, interaction) => {

    if (interaction.isCommand()) {

        const cmd = client.commands.get(interaction.commandName);
        if (!cmd) return interaction.reply("Erreur, cette commande n'existe pas");
        logger.info(`[Discord] Commande ${cmd.help.name} executez par ${interaction.user.tag}`);
        await run(`la commande ${cmd.help.name}`, interaction, () => cmd.runSlash(client, interaction));

    } else if (interaction.isButton()) {

        const buttonSplit = interaction.customId.split(";");
        const cmd = client.buttons.get((buttonSplit.length > 1) ? buttonSplit[0] : interaction.customId);
        if (!cmd) return;
        logger.info(`[Discord] Bouton ${interaction.customId} executez par ${interaction.user.tag}`);
        await run(`le bouton ${interaction.customId}`, interaction, () => cmd(client, interaction));

    } else if (interaction.isModalSubmit()) {

        const cmd = client.modals.get(interaction.customId);
        if (!cmd) return interaction.reply("Erreur, cette commande n'existe pas");
        logger.info(`[Discord] Modal ${interaction.customId} executez par ${interaction.user.tag}`);
        await run(`le modal ${interaction.customId}`, interaction, () => cmd(client, interaction));

    }
};
