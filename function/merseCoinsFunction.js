const db = require('./db');
const { saveBdd } = require('./bdd.js');
const config = require('../bdd/config.json');

module.exports.mersecoinsEmoji = "<:mersecoins:1577799819362041856>";
/** Image de la pièce MerseCoins (pieds de page des embeds) : l'emoji servi par le CDN Discord. */
module.exports.mersecoinsIcon = "https://cdn.discordapp.com/emojis/1577799819362041856.png";

// Affiche un nombre avec un espace tous les 3 chiffres : 1000 -> "1 000"
module.exports.formatNombre = (n) => {
    const num = Number(n);
    if (n === null || n === undefined || n === '' || !Number.isFinite(num)) return n;
    const [entier, decimales] = String(num).split('.');
    return entier.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (decimales ? '.' + decimales : '');
};

/**
 * 
 * @param {Object} o Un objet json contenant au maximum les paramètres suivant : {
                                                                                    includeUpperCase: true,
                                                                                    includeNumbers: true,
                                                                                    length: 5,
                                                                                    startsWithLowerCase: true
                                                                                 }
 * @returns {String} Une chaine de caractère aléatoire.
 */
module.exports.strRandom = (o) => {
  var a = 10,
    b = 'abcdefghijklmnopqrstuvwxyz',
    c = '',
    d = 0,
    e = '' + b;
  if (o) {
    if (o.startsWithLowerCase) {
      c = b[Math.floor(Math.random() * b.length)];
      d = 1;
    }
    if (o.length) {
      a = o.length;
    }
    if (o.includeUpperCase) {
      e += b.toUpperCase();
    }
    if (o.includeNumbers) {
      e += '1234567890';
    }
  }
  for (; d < a; d++) {
    c += e[Math.floor(Math.random() * e.length)];
  }
  return c;
}

/**
 * 
 * @param {int} min Le nombre minimum (inclus) pour l'intervale de valeur.
 * @param {int} max Le nombre maximum (exclus) pour l'intervale de valeur.
 * @returns {int} Un nombre aléatoire compris entre le minimum (inclus) et le maximum (exclus).
 */
module.exports.getRandomInt = (min, max) => {
  min = Math.ceil(min);
  max = Math.floor(max);
  return Math.floor(Math.random() * (max - min)) + min;
}

/**
 * 
 * @param {string} id L'id de l'utilisateur.
 * @param {*} addMerseCoins Le nombre de merseCoins que l'on souhaite ajouter.
 * @param {boolean} multiplicateur true si le multiplicateur doit être appliquer, false ou rien si il ne doit pas être appliqué
 * @param {twitch | discord} plateforme La plateforme de l'utilisateur (twitch ou discord) default = twitch.
 */
module.exports.addMerseCoins = async (id, addMerseCoins, multiplicateur = false, plateforme = "twitch") => {

  let sqlCompte = "SELECT * FROM compte INNER JOIN grade ON compte.grade = grade.id_grade";
  sqlCompte += (plateforme == "twitch") ? " WHERE twitch = ?" : " WHERE discord = ?";
  const response = await db.query(sqlCompte, [id]);

  if (multiplicateur === true && response.length != 0) {
    const calcul = addMerseCoins * response[0].multiplicateur;

    if(response[0].mariage != null) {
      let sql = "UPDATE compte SET mersecoins = mersecoins+? ";
      sql += (plateforme == "twitch") ? " WHERE twitch = ? OR twitch = ?" : " WHERE discord = ? OR twitch = ?";
      await db.query(sql, [parseInt(calcul), id, response[0].mariage]);
    } else {
      let sql = "UPDATE compte SET mersecoins = mersecoins+?";
      sql += (plateforme == "twitch") ? " WHERE twitch = ?" : " WHERE discord = ?";
      await db.query(sql, [parseInt(calcul), id]);
    }

    return Math.floor(calcul);

  } else if(response.length != 0) {
    if(response[0].mariage != null) {
      let sql = "UPDATE compte SET mersecoins = mersecoins+?";
      sql += (plateforme == "twitch") ? " WHERE twitch = ? OR twitch = ?" : " WHERE discord = ? OR twitch = ?";
      await db.query(sql, [parseInt(addMerseCoins), id, response[0].mariage]);
    } else {
      let sql = "UPDATE compte SET mersecoins = mersecoins+?";
      sql += (plateforme == "twitch") ? " WHERE twitch = ?" : " WHERE discord = ?";
      await db.query(sql, [parseInt(addMerseCoins), id]);
    }

    return Math.floor(addMerseCoins);
  }
}

/**
 * 
 * @param {string} id L'id de l'utilisateur.
 * @param {twitch | discord} plateforme La plateforme de l'utilisateur (twitch ou discord) default = discord.
 * @returns {int | undefined} Le nombre de merseCoins de l'utilisateur ou undefined si l'utilisateur n'existe pas.
 */
module.exports.getMerseCoins = async (id, plateforme="discord") => {
  let sql = "SELECT mersecoins FROM compte";
  sql += (plateforme == "discord") ? " WHERE discord = ?" : " WHERE twitch = ?";

  const response = await db.query(sql, [id]);
  if (response.length != 0) {
    return response[0].mersecoins;
  } else {
    return undefined;
  }
}


/**
 * 
 * @param {string} id L'id de l'utilisateur.
 * @param {twitch | discord} plateforme La plateforme de l'utilisateur (twitch ou discord) default = discord.
 */
module.exports.getUserInfo = async (id, plateforme="discord") => {
  let sql = "SELECT compte.twitch, compte.discord, grade.grade_name, grade.multiplicateur, grade.pointdechaine, compte.mariage, compte.mersecoins, compte.lastDailyGet FROM compte INNER JOIN grade ON compte.grade = grade.id_grade";
  sql += (plateforme == "discord") ? " WHERE compte.discord = ?" : " WHERE compte.twitch = ?";
  const response = await db.query(sql, [id]);
  if (response.length != 0) {
    return response[0];
  } else {
    return undefined;
  }
}

module.exports.addStats = async (type, mise, userId, finalType) => {
  let sql = "INSERT INTO historique_casino (`type`, mise, user_id, finalType) VALUES (?, ?, ?, ?)";
  await db.query(sql, [type, mise, userId, finalType]);

  if( finalType == 'loose') {
    config.mersino += mise;
    saveBdd('config', config);
  }
  return true;
}