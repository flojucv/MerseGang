const logger = require("../../../function/logger");
const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, ApplicationCommandOptionType } = require('discord.js');
const { getMerseCoins, addMerseCoins, addStats, formatNombre } = require('../../../function/merseCoinsFunction');
const ms = require('ms');

// Emojis des cartes pour une meilleure visualisation
const CARD_SUITS = ['♠️', '♥️', '♦️', '♣️'];
const CARD_VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];


// Boutons de fin de manche (même logique que la machine à sous)
function replayRow() {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('bj_replay').setLabel('🔄 Rejouer').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('bj_quit').setLabel('🚪 Quitter').setStyle(ButtonStyle.Secondary)
    );
}

// Message visible uniquement par le joueur (réponse ou followUp selon l'état de l'interaction)
function sendEphemeral(target, content) {
    if (target.replied || target.deferred) return target.followUp({ content, ephemeral: true });
    return target.reply({ content, ephemeral: true });
}

// Démarre une manche : réserve la place, prélève la mise, distribue et affiche.
// `target` = l'interaction à utiliser pour afficher (commande ou bouton Rejouer).
// Renvoie la partie, ou null si elle n'a pas pu démarrer.
async function startRound(client, target, userId, bet) {
    const game = {
        bet,
        playerHand: [],
        dealerHand: [],
        deck: createShuffledDeck(),
        gameEnded: false,
        playerStood: false,
        interactionMessage: null,
        collector: null
    };

    // Réserver la place TOUT DE SUITE (avant tout await) : un 2e /blackjack lancé
    // en même temps tombera sur "partie déjà en cours".
    client.activeGamesBlackjack.set(userId, game);

    try {
        const userMoney = await getMerseCoins(userId);
        if (userMoney < bet) {
            client.activeGamesBlackjack.delete(userId);
            await sendEphemeral(target, `❌| Vous n'avez pas assez d'argent. Solde actuel: ${formatNombre(userMoney)} Mersecoins`);
            return null;
        }
        await addMerseCoins(userId, -bet, false, 'discord');
    } catch (error) {
        client.activeGamesBlackjack.delete(userId);
        logger.error("Erreur au lancement du blackjack:", error);
        return null;
    }

    // Distribution initiale
    game.playerHand.push(dealCard(game.deck));
    game.dealerHand.push(dealCard(game.deck));
    game.playerHand.push(dealCard(game.deck));
    game.dealerHand.push(dealCard(game.deck));

    try {
        game.interactionMessage = (calculateHandValue(game.playerHand) === 21)
            ? await handlePlayerBlackjack(client, target, userId, game) // Blackjack naturel
            : await displayGameState(client, target, game);
    } catch (error) {
        // Le message n'a pas pu être affiché : si la manche n'est pas jouée, on rembourse
        if (!game.gameEnded) {
            client.activeGamesBlackjack.delete(userId);
            await addMerseCoins(userId, bet, false, 'discord');
        }
        logger.error("Erreur à l'affichage du blackjack:", error);
        return null;
    }

    return game;
}

module.exports.runSlash = async (client, interaction) => {
    const userId = interaction.user.id;
    const bet = interaction.options.getInteger('mise');

    // Vérifier si l'utilisateur a déjà une partie en cours
    if (client.activeGamesBlackjack.has(userId)) {
        return interaction.reply({
            content: '❌| Vous avez déjà une partie de Blackjack en cours!',
            ephemeral: true
        });
    }

    let game = await startRound(client, interaction, userId, bet);
    if (!game) return;

    const message = game.interactionMessage;
    let last = interaction; // dernière interaction reçue (token valide) pour éditer le message
    let busy = false;

    // UN SEUL collecteur pour toute la session (toutes les manches rejouées sur ce message)
    const collector = message.createMessageComponentCollector({
        filter: i => ['hit', 'stand', 'double', 'bj_replay', 'bj_quit'].includes(i.customId) && i.user.id === userId,
        idle: ms('5m') // 5 min sans action (relancé à chaque clic)
    });
    game.collector = collector;

    collector.on('collect', async i => {
        // Clic pendant qu'une action est en cours -> ignoré
        if (busy) return i.deferUpdate().catch(() => { });
        busy = true;

        try {
            await i.deferUpdate();
            last = i;

            // Rejouer / Quitter : seulement quand la manche est terminée
            if (i.customId === 'bj_replay' || i.customId === 'bj_quit') {
                if (!game.gameEnded) return;

                if (i.customId === 'bj_quit') {
                    await i.editReply({ components: [] });
                    collector.stop('quit');
                    return;
                }

                if (client.activeGamesBlackjack.has(userId)) {
                    await i.followUp({ content: '❌| Vous avez déjà une partie de Blackjack en cours!', ephemeral: true });
                    return;
                }

                const next = await startRound(client, i, userId, bet);
                if (next) {
                    game = next;
                    game.collector = collector;
                }
                return;
            }

            // Actions de jeu : seulement sur la manche en cours
            if (game.gameEnded || client.activeGamesBlackjack.get(userId) !== game) return;

            switch (i.customId) {
                case 'hit':
                    await handleHit(client, i, userId, game);
                    break;
                case 'stand':
                    await handleStand(client, i, userId, game);
                    break;
                case 'double':
                    // Doubler n'est possible qu'avec les 2 premières cartes
                    if (game.playerHand.length === 2) await handleDouble(client, i, userId, game);
                    break;
            }
        } catch (error) {
            logger.error("Erreur lors du traitement de l'action:", error);
        } finally {
            busy = false;
        }
    });

    collector.on('end', async (collected, reason) => {
        try {
            // Manche en cours non terminée : temps écoulé -> perdue (pas de remboursement)
            if (client.activeGamesBlackjack.get(userId) === game && !game.gameEnded) {
                await handleBust(client, last, userId, game);

                const timeoutEmbed = new EmbedBuilder()
                    .setTitle('⏰| Temps écoulé!')
                    .setColor('#FF0000')
                    .setDescription('Vous avez pris trop de temps pour agir. La partie est terminée.');
                await last.followUp({ embeds: [timeoutEmbed], ephemeral: true }).catch(() => { });
            }

            // Session terminée : on retire les boutons (déjà fait si "Quitter")
            if (reason !== 'quit') await message.edit({ components: [] }).catch(() => { });
        } catch (error) {
            logger.error("Erreur lors de la fin du collecteur:", error);
        }
    });
};

// Fonctions utilitaires pour le jeu

// Créer un paquet de cartes mélangé
function createShuffledDeck() {
    const deck = [];
    for (const suit of CARD_SUITS) {
        for (const value of CARD_VALUES) {
            deck.push({ value, suit });
        }
    }

    // Mélanger le paquet (algorithme de Fisher-Yates)
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    return deck;
}

// Distribuer une carte du paquet
function dealCard(deck) {
    return deck.pop();
}

// Calculer la valeur d'une main
function calculateHandValue(hand) {
    let value = 0;
    let aces = 0;

    for (const card of hand) {
        if (card.value === 'A') {
            aces += 1;
            value += 11;
        } else if (['K', 'Q', 'J'].includes(card.value)) {
            value += 10;
        } else {
            value += parseInt(card.value);
        }
    }

    // Ajuster la valeur des as si nécessaire
    while (value > 21 && aces > 0) {
        value -= 10;
        aces -= 1;
    }

    return value;
}

// Formater une main de cartes pour l'affichage
function formatHand(hand) {
    return hand.map(card => `${card.value}${card.suit}`).join('| ');
}

// Gérer un Blackjack naturel du joueur
async function handlePlayerBlackjack(client, interaction, userId, game) {
    const dealerValue = calculateHandValue(game.dealerHand);
    let winnings = 0;
    let resultMessage = '';

    if (dealerValue === 21 && game.dealerHand.length === 2) {
        // Égalité de Blackjack
        winnings = game.bet;
        resultMessage = '🤝| Égalité! Vous et le croupier avez un Blackjack. Votre mise vous est rendue.';
    } else {
        // Blackjack du joueur (paie 3:2)
        winnings = game.bet + Math.floor(game.bet * 1.5);
        resultMessage = `🎉| Blackjack! Vous avez gagné {winnings} Mersecoins`;
    }

    // Mettre à jour l'argent de l'utilisateur
    const gains = await addMerseCoins(userId, winnings, winnings > game.bet, 'discord');
    await addStats('blackjack', game.bet, userId, (winnings == 0) ? 'loose' : (winnings > game.bet) ? 'win' : 'draw');
    resultMessage = resultMessage.replace('{winnings}', formatNombre(gains));
    game.gameEnded = true;

    // Supprimer la partie
    client.activeGamesBlackjack.delete(userId);

    const money = await getMerseCoins(userId);

    // Créer l'embed pour le résultat final
    const embed = new EmbedBuilder()
        .setTitle('🃏 Blackjack - Résultat')
        .setColor('#FFD700')
        .addFields(
            { name: '🎮| Votre main', value: `${formatHand(game.playerHand)}`, inline: true },
            { name: '🃏| Score des cartes', value: `${calculateHandValue(game.playerHand)}`, inline: true },
            { name: '🎭| Main du croupier', value: `${formatHand(game.dealerHand)} (${calculateHandValue(game.dealerHand)})`},
            { name: '💰| Résultat', value: resultMessage }
        )
        .setFooter({ text: `Solde actuel: ${formatNombre(money)} Mersecoins` });

    if (interaction.replied || interaction.deferred) {
        return interaction.editReply({ embeds: [embed], components: [replayRow()] });
    }
    return interaction.reply({ embeds: [embed], components: [replayRow()], fetchReply: true });
}

// Afficher l'état actuel du jeu
async function displayGameState(client, interaction, game) {
    const playerValue = calculateHandValue(game.playerHand);
    const dealerValue = calculateHandValue(game.dealerHand);

    // Créer l'embed
    const embed = new EmbedBuilder()
        .setTitle('🃏 Blackjack')
        .setColor('#1E90FF')
        .addFields(
            { name: '🎮| Votre main', value: `${formatHand(game.playerHand)}`, inline: true },
            { name: '🃏| Score des cartes', value: `${playerValue}`, inline: true },
            {
                name: '🎭| Main du croupier', value: game.playerStood
                    ? `${formatHand(game.dealerHand)} (${dealerValue})`
                    : `${game.dealerHand[0].value}${game.dealerHand[0].suit} ❓`
            },
            { name: '💰| Mise', value: `${formatNombre(game.bet)}` }
        );

    // Créer les boutons si la partie n'est pas terminée
    let components = [];
    if (!game.gameEnded && !game.playerStood) {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('hit')
                    .setLabel('Tirer')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('stand')
                    .setLabel('Rester')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId('double')
                    .setLabel('Doubler')
                    .setStyle(ButtonStyle.Danger)
                    .setDisabled(game.playerHand.length > 2) // Désactiver si plus de 2 cartes
            );
        components.push(row);
    }

    // Envoi initial ou mise à jour du message (n'ouvre JAMAIS de collecteur)
    if (interaction.replied || interaction.deferred) {
        return interaction.editReply({ embeds: [embed], components });
    }
    return interaction.reply({ embeds: [embed], components, fetchReply: true });
}

// Gérer l'action "Tirer"
async function handleHit(client, interaction, userId, game) {
    try {
        // Tirer une carte
        game.playerHand.push(dealCard(game.deck));
        const playerValue = calculateHandValue(game.playerHand);

        // Vérifier si le joueur a dépassé 21
        if (playerValue > 21) {
            await handleBust(client, interaction, userId, game);
        } else {
            // Mettre à jour l'affichage
            await displayGameState(client, interaction, game);
        }
    } catch (error) {
        logger.error("Erreur dans handleHit:", error);
    }
}

// Gérer l'action "Rester"
async function handleStand(client, interaction, userId, game) {
    try {
        game.playerStood = true;
        await handleDealerTurn(client, interaction, userId, game);
    } catch (error) {
        logger.error("Erreur dans handleStand:", error);
    }
}

// Gérer l'action "Doubler"
async function handleDouble(client, interaction, userId, game) {
    try {
        // Vérifier si le joueur a assez d'argent pour doubler
        const userMoney = await getMerseCoins(userId);
        if (userMoney < game.bet) {
            // Utiliser followUp au lieu de reply pour éviter les erreurs d'interaction déjà utilisée
            await interaction.followUp({
                content: `❌| Vous n'avez pas assez d'argent pour doubler votre mise. Solde actuel: ${formatNombre(userMoney)} Mersecoins`,
                ephemeral: true
            });
            return;
        }

        // Déduire la mise supplémentaire
        await addMerseCoins(userId, -game.bet, false, 'discord');
        game.bet *= 2;

        // Tirer une seule carte
        game.playerHand.push(dealCard(game.deck));
        const playerValue = calculateHandValue(game.playerHand);

        // Vérifier si le joueur a dépassé 21
        if (playerValue > 21) {
            await handleBust(client, interaction, userId, game);
        } else {
            // Passer le tour au croupier
            game.playerStood = true;
            await handleDealerTurn(client, interaction, userId, game);
        }
    } catch (error) {
        logger.error("Erreur dans handleDouble:", error);
    }
}

// Gérer le dépassement du joueur
async function handleBust(client, interaction, userId, game) {
    try {
        game.gameEnded = true;
        await addStats('blackjack', game.bet, userId, 'loose');

        let message = '';

        if(calculateHandValue(game.playerHand) > 21) {
            message = `❌| Perdu! Vous avez dépassé 21. Vous perdez ${formatNombre(game.bet)} Mersecoins`;
        } else {
            message = `❌| Perdu! Vous avez mit trop de temps pour agir. Vous perdez ${formatNombre(game.bet)} Mersecoins`;
        }

        const money = await getMerseCoins(userId);

        // Créer l'embed pour le résultat
        const embed = new EmbedBuilder()
            .setTitle('🃏 Blackjack - Résultat')
            .setColor('#FF0000')
            .addFields(
                { name: '🎮| Votre main', value: `${formatHand(game.playerHand)}`, inline: true },
                { name: '🃏| Score des cartes', value: `${calculateHandValue(game.playerHand)}`, inline: true },
                { name: '🎭| Main du croupier', value: `${formatHand(game.dealerHand)} (${calculateHandValue(game.dealerHand)})` },
                { name: '💰| Résultat', value: message }
            )
            .setFooter({ text: `Solde actuel: ${formatNombre(money)} Mersecoins` });

        // Afficher le résultat en utilisant editReply sur l'interaction originale
        try {
            await interaction.editReply({ embeds: [embed], components: [replayRow()] });
        } catch (err) {
            logger.error("Erreur lors de l'édition du message:", err);
            // Tenter d'envoyer un nouveau message si l'édition échoue
            try {
                await interaction.followUp({ embeds: [embed], ephemeral: true });
            } catch (followUpErr) {
                logger.error("Erreur lors de l'envoi du followUp:", followUpErr);
            }
        }

        // Supprimer la partie
        client.activeGamesBlackjack.delete(userId);
    } catch (error) {
        logger.error("Erreur dans handleBust:", error);
    }
}

// Gérer le tour du croupier
async function handleDealerTurn(client, interaction, userId, game) {
    try {
        // Le croupier tire des cartes jusqu'à avoir au moins 17
        while (calculateHandValue(game.dealerHand) < 17) {
            game.dealerHand.push(dealCard(game.deck));
        }

        // Déterminer le résultat
        await determineWinner(client, interaction, userId, game);
    } catch (error) {
        logger.error("Erreur dans handleDealerTurn:", error);
    }
}

// Déterminer le gagnant et le paiement
async function determineWinner(client, interaction, userId, game) {
    try {
        game.gameEnded = true;

        const playerValue = calculateHandValue(game.playerHand);
        const dealerValue = calculateHandValue(game.dealerHand);

        let resultMessage = '';
        let winnings = 0;
        let color = '#FF0000'; // Rouge par défaut (perte)

        // Calculer le résultat
        if (dealerValue > 21) {
            // Le croupier dépasse
            winnings = game.bet * 2;
            resultMessage = `🎉| Gagné! Le croupier a dépassé 21. Vous gagnez {winnings} Mersecoins (mise: ${formatNombre(game.bet)}).`;
            color = '#00FF00';
        } else if (playerValue > dealerValue) {
            // Le joueur gagne
            winnings = game.bet * 2;
            resultMessage = `🎉| Gagné! Votre main (${playerValue}) bat celle du croupier (${dealerValue}). Vous gagnez {winnings} Mersecoins (mise: ${formatNombre(game.bet)}).`;
            color = '#00FF00';
        } else if (playerValue === dealerValue) {
            // Égalité
            winnings = game.bet;
            resultMessage = `🤝| Égalité! Votre mise vous est rendue.`;
            color = '#FFFF00';
        } else {
            // Le croupier gagne
            resultMessage = `❌| Perdu! La main du croupier (${dealerValue}) bat la vôtre (${playerValue}). Vous perdez ${formatNombre(game.bet)} Mersecoins`;
        }

        // Mettre à jour l'argent de l'utilisateur
        const gains = await addMerseCoins(userId, winnings, (color == '#00FF00') ? true : false, 'discord');
        await addStats('blackjack', game.bet, userId, (winnings == 0) ? 'loose' : (winnings > game.bet) ? 'win' : 'draw');
        resultMessage = resultMessage.replace('{winnings}', formatNombre(gains));
        const money = await getMerseCoins(userId);

        // Créer l'embed pour le résultat final
        const embed = new EmbedBuilder()
            .setTitle('🃏 Blackjack - Résultat')
            .setColor(color)
            .setFooter({ text: `Solde actuel: ${formatNombre(money)} Mersecoins` })
            .addFields(
                { name: '🎮| Votre main', value: `${formatHand(game.playerHand)} (${playerValue})`, inline: true },
                { name: '🃏| Score des cartes', value: `${playerValue}`, inline: true },
                { name: '🎭| Main du croupier', value: `${formatHand(game.dealerHand)} (${dealerValue})` },
                { name: '💰| Résultat', value: resultMessage }
            );

        // Afficher le résultat en utilisant editReply sur l'interaction originale
        try {
            await interaction.editReply({ embeds: [embed], components: [replayRow()] });
        } catch (err) {
            logger.error("Erreur lors de l'édition du message:", err);
            // Tenter d'envoyer un nouveau message si l'édition échoue
            try {
                await interaction.followUp({ embeds: [embed], ephemeral: true });
            } catch (followUpErr) {
                logger.error("Erreur lors de l'envoi du followUp:", followUpErr);
            }
        }

        // Supprimer la partie
        client.activeGamesBlackjack.delete(userId);
    } catch (error) {
        logger.error("Erreur dans determineWinner:", error);
    }
}


module.exports.help = {
    name: "blackjack",
    aliases: ['b', 'bj'],
    category: "mersino",
    description: "Commande qui permet de jouer au blackjack.",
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
}