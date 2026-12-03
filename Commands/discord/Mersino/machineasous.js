const logger = require("../../../function/logger");
const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, ApplicationCommandOptionType } = require('discord.js');
const { getMerseCoins, addMerseCoins, addStats, mersecoinsEmoji, formatNombre } = require('../../../function/merseCoinsFunction');
const ms = require('ms');

// Symboles de la machine à sous et gains (montant crédité = mise × multiplicateur, mise comprise)
// Redistribution moyenne ≈ 95,6 % (hors multiplicateur de grade)
const SLOT_SYMBOLS = {
    '🍒': { name: 'Cerise',  pair: 0.5, triple: 5 },
    '🍋': { name: 'Citron',  pair: 1,   triple: 8 },
    '🍊': { name: 'Orange',  pair: 1.5, triple: 15 },
    '🍇': { name: 'Raisin',  pair: 2,   triple: 25 },
    '🔔': { name: 'Cloche',  pair: 3,   triple: 50 },
    '⭐': { name: 'Étoile',  pair: 5,   triple: 100 },
    '💎': { name: 'Diamant', pair: 8,   triple: 250 },
    '🎰': { name: 'Jackpot', pair: 15,  triple: 1000 }
};

// Emoji animé du rouleau qui tourne (emoji de l'application)
const SPIN_EMOJI = '<a:slot_spin:1577771111674814695>';

// Probabilités de chaque symbole (plus le nombre est élevé, plus c'est probable)
const SYMBOL_WEIGHTS = {
    '🍒': 30,
    '🍋': 25,
    '🍊': 20,
    '🍇': 15,
    '🔔': 8,
    '⭐': 5,
    '💎': 3,
    '🎰': 1
};

module.exports.runSlash = async (client, interaction) => {
    const userId = interaction.user.id;
    const bet = interaction.options.getInteger('mise');

    // Initialiser client.activeGamesSlots s'il n'existe pas
    if (!client.activeGamesSlots) {
        client.activeGamesSlots = new Map();
    }

    // Vérifier si l'utilisateur a déjà une partie en cours
    if (client.activeGamesSlots.has(userId)) {
        return interaction.reply({
            content: '❌| Vous avez déjà une machine à sous en cours!',
            ephemeral: true
        });
    }

    // Initialiser une nouvelle partie
    const game = {
        bet,
        spinning: false,
        gameEnded: false,
        reels: ['❓', '❓', '❓'],
        finalReels: [],
        interactionMessage: null,
        collector: null,
        spinCount: 0
    };

    // Réserver la place TOUT DE SUITE (avant tout await) : un 2e /slots lancé
    // en même temps tombera sur "partie déjà en cours" au lieu de passer.
    client.activeGamesSlots.set(userId, game);

    try {
        // Vérifier si l'utilisateur a assez d'argent
        const userMoney = await getMerseCoins(userId);
        if (userMoney < bet) {
            client.activeGamesSlots.delete(userId);
            return interaction.reply({
                content: `❌| Vous n'avez pas assez d'argent. Solde actuel: ${formatNombre(userMoney)} ${mersecoinsEmoji}`,
                ephemeral: true
            });
        }

        // Déduire la mise du solde de l'utilisateur
        await addMerseCoins(userId, -bet, false, 'discord');
    } catch (error) {
        client.activeGamesSlots.delete(userId);
        logger.error("Erreur au lancement de slots:", error);
        return;
    }

    // Afficher l'état initial de la machine à sous
    try {
        game.interactionMessage = await displaySlotMachine(client, interaction, game, userId);
    } catch (error) {
        // Le message n'a pas pu être envoyé : on libère la place et on rembourse
        client.activeGamesSlots.delete(userId);
        await addMerseCoins(userId, bet, false, 'discord');
        logger.error("Erreur à l'affichage de slots:", error);
        return;
    }

    // Créer le collecteur UNE SEULE FOIS pour toute la partie
    const collector = game.interactionMessage.createMessageComponentCollector({
        filter: i => ['spin', 'quit_slots', 'play_again'].includes(i.customId) && i.user.id === userId,
        time: ms('10m')
    });
    game.collector = collector;

    collector.on('collect', async i => {
        // Si un tirage est déjà en cours, on ignore le clic
        if (game.busy) return i.deferUpdate().catch(() => { });
        game.busy = true;

        try {
            await i.deferUpdate();

            switch (i.customId) {
                case 'spin':
                    if (!game.gameEnded) await handleSpin(client, interaction, userId, game);
                    break;
                case 'quit_slots':
                    await handleQuit(client, interaction, userId, game);
                    break;
                case 'play_again':
                    if (game.gameEnded) await handlePlayAgain(client, interaction, userId, game);
                    break;
            }
        } catch (error) {
            logger.error("Erreur lors du traitement de l'action slots:", error);
        } finally {
            game.busy = false;
        }
    });

    collector.on('end', async (collected, reason) => {
        // La partie a déjà été fermée (bouton Quitter ou debug)
        if (client.activeGamesSlots.get(userId) !== game) return;

        client.activeGamesSlots.delete(userId);

        if (reason === 'time') {
            // On rembourse si la mise n'a pas été jouée
            if (!game.gameEnded) {
                await addMerseCoins(userId, game.bet, false, 'discord');
            }
            const timeoutEmbed = new EmbedBuilder()
                .setTitle('⏰ Temps écoulé!')
                .setColor('#FF0000')
                .setDescription('Vous avez pris trop de temps. La machine à sous s\'est arrêtée.');
            await interaction.editReply({ embeds: [timeoutEmbed], components: [] }).catch(() => { });
        }
    });
};

// Créer un symbole aléatoire basé sur les poids
function getRandomSymbol() {
    const symbols = Object.keys(SYMBOL_WEIGHTS);
    const weights = Object.values(SYMBOL_WEIGHTS);
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

    let random = Math.random() * totalWeight;

    for (let i = 0; i < symbols.length; i++) {
        random -= weights[i];
        if (random <= 0) {
            return symbols[i];
        }
    }

    return symbols[0]; // Fallback
}

// Calculer les gains basés sur les symboles
function calculateWinnings(reels, bet) {
    const [reel1, reel2, reel3] = reels;

    // Triple - 3 symboles identiques
    if (reel1 === reel2 && reel2 === reel3) {
        const { name, triple } = SLOT_SYMBOLS[reel1];
        return {
            amount: Math.floor(bet * triple),
            type: reel1 === '🎰' ? 'MEGA JACKPOT' : 'TRIPLE',
            description: reel1 === '🎰'
                ? `🎰🎰🎰 MEGA JACKPOT! x${triple} votre mise!`
                : `${reel1}${reel1}${reel1} Triple ${name}! x${triple} votre mise!`
        };
    }

    // Double - 2 symboles identiques
    if (reel1 === reel2 || reel2 === reel3 || reel1 === reel3) {
        const symbol = (reel1 === reel2 || reel1 === reel3) ? reel1 : reel2;
        const { name, pair } = SLOT_SYMBOLS[symbol];
        return {
            amount: Math.floor(bet * pair),
            type: 'DOUBLE',
            description: `${symbol}${symbol} Double ${name}! x${pair} votre mise!`
        };
    }

    // Aucun gain
    return {
        amount: 0,
        type: 'LOSE',
        description: 'Aucune combinaison gagnante...'
    };
}

// Afficher l'état de la machine à sous
async function displaySlotMachine(client, interaction, game, userId) {
    const money = await getMerseCoins(userId);

    // Créer l'embed
    const embed = new EmbedBuilder()
        .setTitle('🎰 Machine à Sous')
        .setColor(game.spinning ? '#FFA500' : '#1E90FF')
        .addFields(
            {
                name: '🎲| Rouleaux',
                value: `┌─────────────┐\n│  ${game.reels[0]}  │  ${game.reels[1]}  │  ${game.reels[2]}  │\n└─────────────┘`,
                inline: false
            },
            { name: '💰| Mise', value: `${formatNombre(game.bet)} ${mersecoinsEmoji}`, inline: true },
            { name: '💳| Solde', value: `${formatNombre(money)} ${mersecoinsEmoji}`, inline: true }
        );

    if (game.spinning) {
        embed.setDescription('🔄 Les rouleaux tournent...');
    } else if (game.gameEnded) {
        const result = calculateWinnings(game.finalReels, game.bet);
        embed.setDescription(result.description);
        if (result.amount > 0) {
            embed.setColor('#00FF00');
        } else {
            embed.setColor('#FF0000');
        }
    } else {
        embed.setDescription('Appuyez sur **Tirer** pour faire tourner les rouleaux!');
    }

    // Ajouter les gains possibles
    if (!game.gameEnded) {
        let payoutInfo = '**Triple** · **Paire**\n';
        for (const [symbol, { triple, pair }] of Object.entries(SLOT_SYMBOLS).reverse()) {
            payoutInfo += `${symbol}${symbol}${symbol} ${formatNombre(Math.floor(game.bet * triple))} · ${symbol}${symbol} ${formatNombre(Math.floor(game.bet * pair))}\n`;
        }

        embed.addFields({ name: '📊| Table des gains', value: payoutInfo, inline: false });
    }

    // Créer les boutons
    let components = [];
    if (!game.gameEnded && !game.spinning) {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('spin')
                    .setLabel('🎰 Tirer')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('quit_slots')
                    .setLabel('🚪 Quitter')
                    .setStyle(ButtonStyle.Secondary)
            );
        components.push(row);
    } else if (game.gameEnded) {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('play_again')
                    .setLabel('🔄 Rejouer')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('quit_slots')
                    .setLabel('🚪 Quitter')
                    .setStyle(ButtonStyle.Secondary)
            );
        components.push(row);
    }

    // Envoi initial ou mise à jour du message
    let messageResponse;
    if (interaction.replied || interaction.deferred) {
        return interaction.editReply({ embeds: [embed], components });
    }

    return interaction.reply({ embeds: [embed], components, fetchReply: true })
}

// Gérer l'action de quitter
async function handleQuit(client, interaction, userId, game) {
    try {
        // Supprimer la partie
        client.activeGamesSlots.delete(userId);

        // Arrêter le collecteur
        if (game.collector) {
            game.collector.stop();
        }

        const money = await getMerseCoins(userId);

        const embed = new EmbedBuilder()
            .setTitle('👋 Au revoir!')
            .setColor('#FFA500')
            .setDescription('Merci d\'avoir joué à la machine à sous!')
            .setFooter({ text: `Solde actuel: ${formatNombre(money)} Mersecoins` });

        await interaction.editReply({ embeds: [embed], components: [] });

    } catch (error) {
        logger.error("Erreur dans handleQuit:", error);
    }
}


async function handleSpin(client, interaction, userId, game) {
    try {
        game.spinning = true;
        game.spinCount++;

        // Tirer le résultat final dès le départ
        game.finalReels = [getRandomSymbol(), getRandomSymbol(), getRandomSymbol()];

        // Les 3 rouleaux tournent (emoji animé : l'animation est gérée par Discord, 0 requête)
        game.reels = [SPIN_EMOJI, SPIN_EMOJI, SPIN_EMOJI];
        await displaySlotMachine(client, interaction, game, userId);

        // Arrêt des rouleaux un par un (1 édition / 1,2 s pour rester sous la limite Discord)
        for (let r = 0; r < 3; r++) {
            await new Promise(resolve => setTimeout(resolve, 1200));
            game.reels[r] = game.finalReels[r];
            if (r < 2) await displaySlotMachine(client, interaction, game, userId);
        }

        game.spinning = false;
        game.gameEnded = true;

        // Calculer les gains
        const result = calculateWinnings(game.finalReels, game.bet);

        if (result.amount > 0) {
            await addMerseCoins(userId, result.amount, true, 'discord');
            await addStats('slots', game.bet, userId, 'win');
        } else {
            await addStats('slots', game.bet, userId, 'loose');
        }

        // Dernière mise à jour
        await displaySlotMachine(client, interaction, game, userId);

    } catch (error) {
        game.spinning = false;
        logger.error("Erreur dans handleSpin:", error);
    }
}


// Gérer l'action de rejouer
async function handlePlayAgain(client, interaction, userId, game) {
    try {
        // Vérifier si l'utilisateur a assez d'argent
        const userMoney = await getMerseCoins(userId);
        if (userMoney < game.bet) {
            await interaction.followUp({
                content: `❌| Vous n'avez pas assez d'argent pour rejouer. Solde actuel: ${formatNombre(userMoney)} ${mersecoinsEmoji}`,
                ephemeral: true
            });
            return;
        }

        // Déduire la mise
        await addMerseCoins(userId, -game.bet, false, 'discord');

        // Réinitialiser la partie
        game.spinning = false;
        game.gameEnded = false;
        game.reels = ['❓', '❓', '❓'];
        game.finalReels = [];

        // Mettre à jour l'affichage
        await displaySlotMachine(client, interaction, game, userId);

    } catch (error) {
        logger.error("Erreur dans handlePlayAgain:", error);
    }
}

module.exports.help = {
    name: "slots",
    aliases: ['slot', 'machine'],
    category: "mersino",
    description: "Commande qui permet de jouer à la machine à sous.",
    usage: "<mise>",
    options: [
        {
            name: "mise",
            description: "Mise que vous souhaitez mettre.",
            type: ApplicationCommandOptionType.Integer,
            required: true,
            minValue: 10
        }
    ]
};