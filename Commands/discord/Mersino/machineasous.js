const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, ApplicationCommandOptionType } = require('discord.js');
const { getMerseCoins, addMerseCoins, addStats, mersecoinsEmoji } = require('../../../function/merseCoinsFunction');
const ms = require('ms');

// Symboles de la machine à sous avec leurs valeurs et emojis
const SLOT_SYMBOLS = {
    '🍒': { value: 1, name: 'Cerise' },
    '🍋': { value: 2, name: 'Citron' },
    '🍊': { value: 3, name: 'Orange' },
    '🍇': { value: 4, name: 'Raisin' },
    '🔔': { value: 5, name: 'Cloche' },
    '⭐': { value: 8, name: 'Étoile' },
    '💎': { value: 15, name: 'Diamant' },
    '🎰': { value: 25, name: 'Jackpot' }
};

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

    // Vérifier si l'utilisateur a déjà une partie en cours
    if (client.activeGamesSlots && client.activeGamesSlots.has(userId)) {
        return interaction.reply({
            content: '❌| Vous avez déjà une machine à sous en cours!',
            ephemeral: true
        });
    }

    // Vérifier si l'utilisateur a assez d'argent
    const userMoney = await getMerseCoins(userId);
    if (userMoney < bet) {
        return interaction.reply({
            content: `❌| Vous n'avez pas assez d'argent. Solde actuel: ${userMoney} ${mersecoinsEmoji}`,
            ephemeral: true
        });
    }

    // Déduire la mise du solde de l'utilisateur
    await addMerseCoins(userId, -bet, false, 'discord');

    // Initialiser le client.activeGamesSlots s'il n'existe pas
    if (!client.activeGamesSlots) {
        client.activeGamesSlots = new Map();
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

    // Enregistrer la partie
    client.activeGamesSlots.set(userId, game);

    // Afficher l'état initial de la machine à sous
    await displaySlotMachine(client, interaction, game, userId);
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
    
    // Jackpot - 3 symboles jackpot
    if (reel1 === '🎰' && reel2 === '🎰' && reel3 === '🎰') {
        return {
            amount: bet * 100,
            type: 'MEGA JACKPOT',
            description: '🎰🎰🎰 MEGA JACKPOT! 100x votre mise!'
        };
    }
    
    // Triple - 3 symboles identiques
    if (reel1 === reel2 && reel2 === reel3) {
        const multiplier = SLOT_SYMBOLS[reel1].value * 3;
        return {
            amount: bet * multiplier,
            type: 'TRIPLE',
            description: `${reel1}${reel1}${reel1} Triple ${SLOT_SYMBOLS[reel1].name}! ${multiplier}x votre mise!`
        };
    }
    
    // Double - 2 symboles identiques
    if (reel1 === reel2 || reel2 === reel3 || reel1 === reel3) {
        let symbol, multiplier;
        if (reel1 === reel2) {
            symbol = reel1;
        } else if (reel2 === reel3) {
            symbol = reel2;
        } else {
            symbol = reel1;
        }
        
        multiplier = SLOT_SYMBOLS[symbol].value;
        return {
            amount: bet * multiplier,
            type: 'DOUBLE',
            description: `Double ${SLOT_SYMBOLS[symbol].name}! ${multiplier}x votre mise!`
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
            { name: '💰| Mise', value: `${game.bet} ${mersecoinsEmoji}`, inline: true },
            { name: '💳| Solde', value: `${money} ${mersecoinsEmoji}`, inline: true }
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
        let payoutInfo = '';
        payoutInfo += '**💰 Gains possibles:**\n';
        payoutInfo += `🎰🎰🎰 Mega Jackpot: ${game.bet * 100} coins\n`;
        payoutInfo += `💎💎💎 Triple Diamant: ${game.bet * 45} coins\n`;
        payoutInfo += `⭐⭐⭐ Triple Étoile: ${game.bet * 24} coins\n`;
        payoutInfo += `🔔🔔🔔 Triple Cloche: ${game.bet * 15} coins\n`;
        payoutInfo += `🍇🍇🍇 Triple Raisin: ${game.bet * 12} coins\n`;
        payoutInfo += `Et bien plus...`;
        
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
        messageResponse = await interaction.editReply({ embeds: [embed], components });
    } else {
        messageResponse = await interaction.reply({ embeds: [embed], components, fetchReply: true });
    }

    // Stocker la référence au message
    game.interactionMessage = messageResponse;

    // Créer le collecteur d'interactions
    if (!game.gameEnded) {
        const collector = interaction.channel.createMessageComponentCollector({
            filter: i => ['spin', 'quit_slots', 'play_again'].includes(i.customId) && 
                        i.user.id === interaction.user.id &&
                        i.message.id === messageResponse.id,
            time: ms('10m')
        });

        game.collector = collector;

        collector.on('collect', async i => {
            try {
                const userId = i.user.id;
                const currentGame = client.activeGamesSlots.get(userId);

                if (!currentGame) {
                    await i.reply({ content: '❌ Cette partie n\'existe plus.', ephemeral: true });
                    collector.stop();
                    return;
                }

                try {
                    await i.deferUpdate();
                } catch (err) {
                    try {
                        await i.reply({ content: "Traitement en cours...", ephemeral: true });
                    } catch (replyErr) {
                        return;
                    }
                }

                switch (i.customId) {
                    case 'spin':
                        await handleSpin(client, interaction, userId, currentGame);
                        break;
                    case 'quit_slots':
                        await handleQuit(client, interaction, userId, currentGame);
                        break;
                    case 'play_again':
                        await handlePlayAgain(client, interaction, userId, currentGame);
                        break;
                }

                if (currentGame.gameEnded && i.customId !== 'play_again') {
                    collector.stop();
                }
            } catch (error) {
                console.error("Erreur lors du traitement de l'action slots:", error);
            }
        });

        collector.on('end', async (collected, reason) => {
            try {
                const currentGame = client.activeGamesSlots.get(interaction.user.id);
                if (currentGame && !currentGame.gameEnded && reason === 'time') {
                    // Temps écoulé
                    client.activeGamesSlots.delete(interaction.user.id);
                    
                    const timeoutEmbed = new EmbedBuilder()
                        .setTitle('⏰ Temps écoulé!')
                        .setColor('#FF0000')
                        .setDescription('Vous avez pris trop de temps. La machine à sous s\'est arrêtée.');
                    
                    addMerseCoins(interaction.user.id, currentGame.bet, false, 'discord');
                    try {
                        await interaction.editReply({ embeds: [timeoutEmbed], components: [] });
                    } catch (err) {
                        console.error("Erreur lors de l'édition du message timeout:", err);
                    }
                }
            } catch (error) {
                console.error("Erreur lors de la fin du collecteur slots:", error);
            }
        });
    }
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
            .setFooter({ text: `Solde actuel: ${money} ${mersecoinsEmoji}` });

        await interaction.editReply({ embeds: [embed], components: [] });

    } catch (error) {
        console.error("Erreur dans handleQuit:", error);
    }
}


async function handleSpin(client, interaction, userId, game) {
    try {
        game.spinning = true;
        game.spinCount++;

        // Nombre de frames d'animation
        const spinDuration = 2000; // 2 secondes
        const frameCount = 10;
        const frameDelay = spinDuration / frameCount;

        // Animation de rotation progressive
        for (let i = 0; i < frameCount; i++) {
            // Générer des symboles aléatoires intermédiaires
            game.reels = [
                getRandomSymbol(),
                getRandomSymbol(),
                getRandomSymbol()
            ];
            
            // Ralentir progressivement
            const currentDelay = frameDelay * (1 + (i / frameCount));
            await displaySlotMachine(client, interaction, game, userId);
            await new Promise(resolve => setTimeout(resolve, currentDelay));
        }

        // Dernière rotation avant résultat final
        for (let j = 0; j < 3; j++) {
            game.reels = game.reels.map((_, index) => 
                index === j ? getRandomSymbol() : game.reels[index]
            );
            await displaySlotMachine(client, interaction, game, userId);
            await new Promise(resolve => setTimeout(resolve, 150));
        }

        // Générer les résultats finaux
        game.finalReels = [
            getRandomSymbol(),
            getRandomSymbol(),
            getRandomSymbol()
        ];

        // Animation de révélation finale
        const finalRevealDelay = 500;
        game.reels = game.finalReels;
        await displaySlotMachine(client, interaction, game, userId);
        await new Promise(resolve => setTimeout(resolve, finalRevealDelay));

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
        console.error("Erreur dans handleSpin:", error);
    }
}


// Gérer l'action de rejouer
async function handlePlayAgain(client, interaction, userId, game) {
    try {
        // Vérifier si l'utilisateur a assez d'argent
        const userMoney = await getMerseCoins(userId);
        if (userMoney < game.bet) {
            await interaction.followUp({
                content: `❌| Vous n'avez pas assez d'argent pour rejouer. Solde actuel: ${userMoney} ${mersecoinsEmoji}`,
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
        console.error("Erreur dans handlePlayAgain:", error);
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