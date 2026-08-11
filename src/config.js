require("dotenv").config();

module.exports = {
    botToken: process.env.BOT_TOKEN,
    adminChatId: process.env.ADMIN_CHAT_ID,
    shopName: process.env.PIZZA_SHOP_NAME,
    mongoUri: process.env.MONGO_URI,
};