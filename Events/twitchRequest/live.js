const logger = require("../../function/logger");
const twitchBdd = require('../../bdd/twitch.json');
const { saveBdd } = require("../../function/bdd");
const twitchBot = require("../../Connect/tmiConnect"); 
const config = require('../../bdd/config.json');
const { startIntervalEventAndPoint } = require("../../function/streamEventAndPoint");
const discordClient = require("../../Connect/discordConnect");
const { EmbedBuilder, Embed } = require("discord.js");

module.exports = (twitch, streamData) => {
    logger.warn("[TWITCH] Début du live de Mersedi detecter");
    twitchBdd.stream = true;
    twitchBdd.listeUser = [];
    twitchBdd.listeUserPresentOneTime = [];
    saveBdd("twitch", twitchBdd);
    twitchBot.action(config.channels[0], "La collecte de point a démarrer.");
    startIntervalEventAndPoint();

    const embed = new EmbedBuilder()
    .setColor('#8f46ff')
    .setAuthor({ name: `${streamData.name} est en live !`, iconURL: streamData.profile, url: `https://www.twitch.tv/${streamData.name}` })
    .setTitle(streamData.title)
    .setURL(`https://www.twitch.tv/${streamData.name}`)
    .addFields(
        { name: 'Jeu', value: streamData.game || "Aucun jeu renseigné", inline: true },
        { name: 'Langue', value: streamData.raw.language || "Aucune langue renseigné", inline: true },
        { name: 'Tags', value: streamData.raw.tags.length > 0 ? streamData.raw.tags.join(', ') : "Aucun tag renseigné", inline: false },
    )
    .setTimestamp()
    .setImage(streamData.thumbnail)

    discordClient.channels.cache.get(config.annonceTwitch).send({ content: 'Rejoins le stream @everyone!', embeds: [embed] });

    
}