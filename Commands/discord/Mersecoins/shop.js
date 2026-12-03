const { EmbedBuilder, ApplicationCommandOptionType } = require("discord.js");
const db = require('../../../function/db');
const { mersecoinsEmoji, mersecoinsIcon, formatNombre } = require('../../../function/merseCoinsFunction');
const shopApi = require('../../../function/shopApi');

module.exports.runSlash = async (client, interaction) => {
    const item = interaction.options.getNumber("item");
    const sqlShop = "SELECT * FROM shop ORDER BY id_shop";
    const shop = await db.query(sqlShop);

    if (!item) {
        if(shop.length === 0) {
            return interaction.reply({content: "Le shop est vide... (Mersedi est un flemmard...)", ephemeral: true});
        }
        const embedShop = new EmbedBuilder()
            .setURL('https://mersegang.flojucvcreator.fr/shop')
            .setAuthor({ name: "Bot by flojucv", iconURL: "https://media.discordapp.net/attachments/894234723747004426/995231775762690138/logo512x512.png", url: "https://discord.gg/p2QC3NQSmG" })
            .setFooter({ text: "MerseCoins SYSTEM", iconURL: mersecoinsIcon })
            .setColor("Purple")
            .setDescription("Voici la liste de tout ce que vous pouvez achetez avec des MerseCoins.")
            .setTitle("SHOP")

        shop.forEach(article => {
            embedShop.addFields({name: `\`${article.id_shop}\`・${article.article_name}`, value: `${article.article_desc} | ${formatNombre(article.prix)} ${mersecoinsEmoji}`})
        })

        return interaction.reply({ embeds: [embedShop], ephemeral: true })
    } else {
        // Le numéro est l'id_shop affiché dans la liste (le même que sur Twitch et le site).
        // L'annonce sur Twitch est faite par shopApi.startPurchaseAnnouncer.
        const result = await shopApi.buy(item, { discordId: interaction.user.id });
        if (!result.ok) return interaction.reply({content: `❌| ${result.message}`, ephemeral: true});
        return interaction.reply({content: `✅| Achat reussi ! Il te reste ${formatNombre(result.data.mersecoins)} ${mersecoinsEmoji}`, ephemeral: true});
    }
}

module.exports.help = {
    name: "shop",
    aliases: ['buy'],
    category: "mersecoins",
    description: "Que vas-tu acheter avec tes MerseCoins ?",
    usage: "[item]",
    options: [
        {
            name: "item",
            description: "Le numéro de ce que vous souhaitez acheter.",
            type: ApplicationCommandOptionType.Number,
            minValue: 1
        }
    ]
}