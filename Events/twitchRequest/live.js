const logger = require("../../function/logger");
const twitchBdd = require('../../bdd/twitch.json');
const { saveBdd } = require("../../function/bdd");
const twitchBot = require("../../Connect/tmiConnect");
const config = require('../../bdd/config.json');
const { startIntervalEventAndPoint } = require("../../function/streamEventAndPoint");
const discordClient = require("../../Connect/discordConnect");
const { EmbedBuilder, Embed } = require("discord.js");
require('dotenv').config();

/**
 * @param {import('twitchrequest').Client} twitch
 * @param {import('../../types/twitch').StreamData} streamData
 */
module.exports = async (twitch, streamData) => {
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

    await fetch('http://127.0.0.1:3000/mersegang/v1/internal/live', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${process.env.API_TOKEN}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            live: true,
            game: streamData.game,
            title: streamData.title,
            viewers: streamData.viewers,
            startedAt: streamData.date
        })
    }).catch((err) => {
        logger.error('Appel api début de stream impossible pour le website')
    }).then(() => {
        console.log('[API] Envoie du début de stream')
    });

    await fetch('http://127.0.0.1:3000/mersegang/v1/internal/bingo/start', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${process.env.API_TOKEN}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            size: 3,
            // id Twitch du jeu joué : la grille reçoit les défis liés à ce jeu (réglés sur la page admin)
            gameId: streamData.raw?.game_id
        })
    }).catch((err) => {
        logger.error('[API] Erreur lors du lancement du bingo')
    }).then(() => {
        console.log('[API] Envoie du début du bingo')
    });
}