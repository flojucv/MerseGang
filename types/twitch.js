/**
 * Données brutes d'un stream renvoyées par l'API Helix (GET /streams).
 * @typedef {Object} RawStreamData
 * @property {string} id
 * @property {string} user_id
 * @property {string} user_login
 * @property {string} user_name
 * @property {string} game_id
 * @property {string} game_name
 * @property {'live' | ''} type
 * @property {string} title
 * @property {number} viewer_count
 * @property {string} started_at Date ISO 8601
 * @property {string} language
 * @property {string} thumbnail_url Contient les placeholders {width} et {height}
 * @property {string[]} tag_ids Déprécié par Twitch, toujours vide
 * @property {string[]} tags
 * @property {boolean} is_mature
 */

/**
 * Données brutes d'un utilisateur renvoyées par l'API Helix (GET /users).
 * @typedef {Object} RawUserData
 * @property {string} id
 * @property {string} login
 * @property {string} display_name
 * @property {'' | 'admin' | 'global_mod' | 'staff'} type
 * @property {'' | 'affiliate' | 'partner'} broadcaster_type
 * @property {string} description
 * @property {string} profile_image_url
 * @property {string} offline_image_url
 * @property {number} view_count
 * @property {string} created_at Date ISO 8601
 */

/**
 * Utilisateur Twitch tel que fourni par twitchrequest.
 * @typedef {Object} UserData
 * @property {RawUserData} raw
 * @property {string} name
 * @property {string} description
 * @property {string} id
 * @property {string} profile URL de l'avatar
 * @property {number} views
 * @property {string} type
 * @property {Date} created
 */

/**
 * Stream Twitch tel que fourni par twitchrequest (events live / unlive).
 * @typedef {Object} StreamData
 * @property {RawStreamData} raw
 * @property {string} name
 * @property {string} title
 * @property {string} game
 * @property {string} profile URL de l'avatar
 * @property {string} thumbnail URL de la miniature (440x248)
 * @property {Date} date Début du live
 * @property {number} viewers
 * @property {UserData} user
 */

module.exports = {};
