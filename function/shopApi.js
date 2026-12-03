const logger = require('./logger');
const twitchBot = require('../Connect/tmiConnect');
const config = require('../bdd/config.json');
require('dotenv').config();

const API = 'http://127.0.0.1:3000/mersegang/v1';

/**
 * Achat d'un article : tout est vérifié et fait par l'API (live, solde, débit),
 * le même code que pour les achats faits sur le site.
 *
 * @param {number} idShop Numéro de l'article (id_shop)
 * @param {{ discordId?: string, twitch?: string }} buyer
 * @returns {Promise<{ ok: true, data: object } | { ok: false, code?: string, message: string }>}
 */
module.exports.buy = async (idShop, buyer) => {
    try {
        const res = await fetch(`${API}/internal/shop/buy`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.API_TOKEN}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ idShop, ...buyer })
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok) return { ok: true, data: body.data };
        // Les erreurs 500 ne sont pas montrées telles quelles aux viewers
        if (res.status >= 500) {
            logger.error(`[SHOP] Erreur API ${res.status} : ${body.message}`);
            return { ok: false, message: "Le shop est indisponible pour le moment." };
        }
        return { ok: false, code: body.code, message: body.message || "Achat impossible." };
    } catch (err) {
        logger.error(`[SHOP] API injoignable : ${err.message}`);
        return { ok: false, message: "Le shop est indisponible pour le moment." };
    }
}

/**
 * Écoute les achats sur le WebSocket de l'API et les annonce dans le chat Twitch,
 * qu'ils viennent du site, de Discord ou de Twitch.
 */
module.exports.startPurchaseAnnouncer = () => {
    let retry = 0;

    const connect = () => {
        const ws = new WebSocket(`${API.replace('http', 'ws')}/ws`);
        ws.addEventListener('open', () => {
            retry = 0;
            logger.info('[SHOP] Connecté au WebSocket de l\'API (annonces des achats)');
        });
        ws.addEventListener('message', (event) => {
            let msg;
            try { msg = JSON.parse(event.data); } catch { return; }
            if (msg.type !== 'shop:purchase') return;
            const { twitch, article } = msg.data;
            twitchBot.action(config.channels[0], `L'utilisateur ${twitch} a acheté ${article.article_name} !!`)
                .catch((err) => logger.error(`[SHOP] Annonce Twitch impossible : ${err.message || err}`));
        });
        ws.addEventListener('close', () => {
            const delay = Math.min(30000, 1000 * 2 ** retry++);
            setTimeout(connect, delay);
        });
        ws.addEventListener('error', () => { /* suivi d'un "close" : la reconnexion s'en charge */ });
    };

    connect();
}
