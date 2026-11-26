const logger = require("../../function/logger");


module.exports = async (client, interaction) => {

    if (interaction.isCommand()) {

        const cmd = client.commands.get(interaction.commandName);
        if (!cmd) return interaction.reply("Erreur, cette commande n'existe pas");
        logger.info(`[Discord] Commande ${cmd.help.name} executez par ${interaction.user.tag}`);
        cmd.runSlash(client, interaction);

    } else if (interaction.isButton()) {

        const buttonSplit = interaction.customId.split(";");
        const cmd = client.buttons.get((buttonSplit.length > 1) ? buttonSplit[0] : interaction.customId);
        if (!cmd) return;
        logger.info(`[Discord] Bouton ${interaction.customId} executez par ${interaction.user.tag}`);
        cmd(client, interaction);
        
    } else if(interaction.isModalSubmit()) {

        const cmd = client.modals.get(interaction.customId);
        if (!cmd) return interaction.reply("Erreur, cette commande n'existe pas");
        logger.info(`[Discord] Modal ${interaction.customId} executez par ${interaction.user.tag}`);
        cmd(client, interaction);

    }
};