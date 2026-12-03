const config = require('../../bdd/config.json');
const { majAvatarMember } = require('../../function/updateDiscordAvatar');

module.exports = async (client, oldModif, newModif) => {
    if(newModif.guild.id != config.idGuild) return;
    if(oldModif.displayAvatarURL({size: 128}) == newModif.displayAvatarURL({size: 128}))return;
    majAvatarMember(newModif.displayAvatarURL({size: 128}), newModif.id)
}