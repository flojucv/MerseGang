const { Client } = require('twitchrequest');
require('dotenv').config();
const configBot = require('../bdd/config.json')

const twitch = new Client({
    channels: configBot.channels.map(str => str.slice(1)),
    client_id: process.env.CLIENT_ID,
    client_secret: process.env.CLIENT_SECRET,
    interval: 15
});

module.exports = twitch;