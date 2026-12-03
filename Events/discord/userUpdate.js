const config = require('../../bdd/config.json');
const { majAvatarMember } = require('../../function/updateDiscordAvatar');

module.exports = async (client, oldModif, newModif) => {
    const guild = client.guilds.cache.get(config.idGuild);
    const m = guild?.members.cache.get(newModif.id);

    if (m) majAvatarMember(m.displayAvatarURL({size: 128}), m.id);
}