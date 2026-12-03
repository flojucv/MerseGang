const logger = require("./function/logger");
const client = require('./Connect/discordConnect');
const twitchBot = require('./Connect/tmiConnect');
const twitch = require('./Connect/twitchRequestConnect');
const fs = require('fs');
const { logFile } = require('./function/logs');

/*-------------GESTION DES ERREURS--------------*/
// Toute erreur non attrapée est enregistrée dans les logs au lieu de passer inaperçue
// (ou de faire tomber le bot).
process.on('unhandledRejection', (reason) => {
    logger.error('[Process] Promesse rejetée non gérée:', reason instanceof Error ? reason : new Error(String(reason)));
});
process.on('uncaughtException', (error) => {
    logger.error('[Process] Exception non gérée:', error);
});

client.on('error', (error) => logger.error('[Discord] Erreur du client:', error));
client.on('warn', (message) => logger.warn(`[Discord] ${message}`));

// Rate limit Discord : le bot doit attendre avant de pouvoir répondre
client.rest.on('rateLimited', (info) => {
    logger.warn(`[Discord] Rate limit ${info.global ? 'GLOBAL ' : ''}sur ${info.method} ${info.route} : attente de ${info.timeToReset} ms (limite ${info.limit})`);
});
// Requêtes invalides (40x) : au-delà de 10 000 en 10 min, Discord bloque le bot temporairement
client.rest.on('invalidRequestWarning', (info) => {
    logger.warn(`[Discord] ${info.count} requêtes invalides sur les 10 dernières minutes (blocage à 10 000), réinitialisation dans ${info.remainingTime} ms`);
});

/*-------------CONST FOLDERS--------------*/
const dirCmdDiscord = "./Commands/discord/";
const dirEventDiscord = "./Events/discord/";
const dirCmdTwitch = "./Commands/twitch/";
const dirEventTmi = "./Events/tmi/";
const dirEventTwitchRequest = "./Events/twitchRequest/";
const dirModalsDiscord = "./Modals/discord";


console.log("┌────────────────────────────────┐\n│             COMMAND            │\n├────────────────────────────────┤");
fs.readdirSync(dirCmdDiscord).forEach(dirs => {
    const commands = fs.readdirSync(`${dirCmdDiscord}/${dirs}/`).filter(files => files.endsWith(".js"));
    let folderName = `${dirs.toUpperCase()}`
    for (let i = dirs.length; i < 30; i += 2) {
        folderName = ` ${folderName} `;
    }
    console.log(`│┌──────────────────────────────┐│\n││${folderName}││\n│├─────────────────────────┬────┤│`);
    for (const file of commands) {
        const getFileName = require(`${dirCmdDiscord}/${dirs}/${file}`);
        client.commands.set(getFileName.help.name, getFileName);
        let f = getFileName.help.name;

        console.log(`││${logFile(f, 22)}│ ✔  ││`);
    }
    console.log("│└─────────────────────────┴────┘│");
});
console.log("└────────────────────────────────┘");

fs.readdir(dirEventDiscord, (error, f) => {
    if (error) console.log(error);
    console.log(`┌────────────────────────────────┐\n│             EVENTS             │\n├───────────────────────────┬────┤`);

    f.forEach(async (f) => {
        const events = require(`${dirEventDiscord}/${f}`);
        const event = f.split(".")[0];
        console.log(`│${logFile(event, 24)}│ ✔  │`)
        client.on(event, events.bind(null, client));
    });
    console.log("└───────────────────────────┴────┘");
});

fs.readdir(dirModalsDiscord, (error, f) => {
    if (error) console.log(error);                                 
    console.log(`┌────────────────────────────────┐\n│             MODALS             │\n├───────────────────────────┬────┤`);

    f.forEach(async (f) => {
        const modalFile = require(`${dirModalsDiscord}/${f}`);
        const modal = f.split(".")[0];
        console.log(`│${logFile(modal, 24)}│ ✔  │`)
        client.modals.set(modal, modalFile);
    });
    console.log("└───────────────────────────┴────┘");
});


//---------------------------TWITCH PARTIE---------------------------\
fs.readdir(dirCmdTwitch, (error, f) => {
    if (error) return console.log(error);

    let commandes = f.filter(f => f.split(".").pop() === "js");
    if (commandes.length <= 0) return console.log("[WARN] Aucune commande trouvée !");

    console.log("┌──────────────────────────────┐\n│        TWITCH COMMAND        │\n├─────────────────────────┬────┤");
    commandes.forEach((f) => {
        let commande = require(`${dirCmdTwitch}/${f}`);
        console.log(`│${logFile(commande.help.name, 22)}│ ✔  │`);
        twitchBot.commands.set(commande.help.name, commande);
    })
    console.log("└─────────────────────────┴────┘");
})

fs.readdir(dirEventTmi, (error, f) => {
    if (error) logger.error(error);
    console.log(`┌────────────────────────────────┐\n│          EVENTS TWITCH         │\n├───────────────────────────┬────┤`);

    f.forEach((f) => {
        const eventsTwitch = require(`${dirEventTmi}/${f}`);
        const eventName = f.split(".")[0];
        twitchBot.on(eventName, eventsTwitch.bind(null, twitchBot));
        console.log(`│${logFile(eventName, 24)}│ ✔  │`);
    })
    console.log("└───────────────────────────┴────┘");

})

// /-----------------TWITCH CONFIG-------------------\ \\

fs.readdir(dirEventTwitchRequest, (error, f) => {
    if (error) logger.error(error);
    console.log(`┌────────────────────────────────┐\n│         EVENTS TWITCH R        │\n├───────────────────────────┬────┤`);

    f.forEach((f) => {
        const eventsTwitch = require(`${dirEventTwitchRequest}/${f}`);
        const eventName = f.split(".")[0];
        twitch.on(eventName, eventsTwitch.bind(null, twitch));
        console.log(`│${logFile(eventName, 24)}│ ✔  │`);
    })
    console.log("└───────────────────────────┴────┘");

})

// /-----------------SHOP-------------------\ \\
// Annonce dans le chat Twitch chaque achat (site, Discord ou Twitch), reçu via le WebSocket de l'API
//require('./function/shopApi').startPurchaseAnnouncer();
