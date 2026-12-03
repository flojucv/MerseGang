const fs = require("fs");
const path = require("path");
const { createLogger, format, transports } = require("winston");
const Transport = require("winston-transport");

const LOG_DIR = path.join(__dirname, "..", "logs");
const MESSAGE = Symbol.for("message");

// Date du jour au format AAAA-MM-JJ (calculée à CHAQUE écriture, pas seulement au démarrage)
function today() {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const jour = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${jour}`;
}

// Transport fichier : écrit dans logs/<date du jour>.log, change de fichier tout seul à minuit
class DailyFileTransport extends Transport {
    log(info, callback) {
        try {
            fs.mkdirSync(LOG_DIR, { recursive: true });
            fs.appendFileSync(path.join(LOG_DIR, `${today()}.log`), info[MESSAGE] + "\n");
        } catch (err) {
            console.error("[logger] Impossible d'écrire le fichier de log:", err);
        }
        this.emit("logged", info);
        callback();
    }
}

const logger = createLogger({
    level: "info",
    // errors({ stack: true }) : logger.error("message", err) enregistre aussi la stack de l'erreur
    format: format.errors({ stack: true }),
    transports: [
        new transports.Console({
            format: format.simple()
        }),
        new DailyFileTransport({
            format: format.combine(format.timestamp(), format.json())
        })
    ]
});

module.exports = logger;
