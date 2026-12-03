const db = require("./db");

module.exports.majAvatarMember = async (avatar, discordId) => {
    const sql = "UPDATE compte SET avatar = ? WHERE discord = ?";
    await db.query(sql, [avatar, discordId]);
}

module.exports.getIdsAccount = async () => {
    const sql = "SELECT discord FROM compte";
    const response = await db.query(sql);
    return response.map(l => String(l.discord));
}