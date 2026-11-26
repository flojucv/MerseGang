const db = require('../../function/db');
const discordClient = require('../../Connect/discordConnect');
const { addMerseCoins } = require('../../function/merseCoinsFunction');


module.exports.run = async (client, channel, user, message, self, args) => {
    
}

module.exports.help = {
    name: "test",
    aliases: ['test'],
    cooldown: "1s",
    description: "Permet de connaître le montant total de mersecoins en circulation",
    permissions: false
}