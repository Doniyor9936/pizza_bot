// ```js
const { Telegraf, Markup } = require("telegraf");
const LocalSession = require("telegraf-session-local");
const http = require("http");
const PORT = process.env.PORT || 3000;

const connectDB = require("./database/connect");
const Pizza = require("./models/Pizza");
const Order = require("./models/Order");

const {
    botToken,
    shopName,
    adminChatId,
} = require("./config");

function formatPrice(price) {

    return Number(price).toLocaleString("uz-UZ");
}

// ==================================================
// BOT
// ==================================================

const bot = new Telegraf(botToken);


// ==================================================
// SESSION
// ==================================================

bot.use(
    new LocalSession({
        database: "session_db.json",
    }).middleware()
);


// ==================================================
// SAVAT
// ==================================================

const carts = new Map();


// ==================================================
// ASOSIY MENU
// ==================================================

const mainMenu = Markup.keyboard([
    ["🍕 Pitsalar"],
    ["🛒 Savat", "📦 Buyurtmalarim"],
    ["📞 Aloqa"],
])
    .resize();


// ==================================================
// YORDAMCHI FUNKSIYALAR
// ==================================================

function getCart(userId) {

    if (!carts.has(userId)) {
        carts.set(userId, []);
    }

    return carts.get(userId);
}


function calculateTotal(cart) {

    return cart.reduce(
        (total, item) => {
            return total + item.price * item.quantity;
        },
        0
    );
}



// ==================================================
// START
// ==================================================

bot.start(async (ctx) => {

    await ctx.reply(

        `🍕 Assalomu alaykum!\n\n` +

        `🔥 ${ shopName } ga xush kelibsiz!\n\n` +

        `Online buyurtma berish uchun menyudan foydalaning 👇`,

        mainMenu

    );

});


// ==================================================
// ADMIN TEST
// ==================================================

bot.command("testadmin", async (ctx) => {

    try {

        await bot.telegram.sendMessage(

            adminChatId,

            "🔔 TEST XABAR\n\n" +

            "🍕 Lava Pizza bot admin Telegramiga " +

            "muvaffaqiyatli ulandi!"

        );


        await ctx.reply(
            "✅ Admin Telegramiga test xabar yuborildi."
        );

    } catch (error) {

        console.error(
            "❌ Admin xabar yuborishda xato:",
            error
        );


        await ctx.reply(
            "❌ Admin Telegramiga xabar yuborib bo‘lmadi."
        );

    }

});


// ==================================================
// ADMIN PANEL
// ==================================================

bot.command("admin", async (ctx) => {

    if (
        String(ctx.from.id) !==
        String(adminChatId)
    ) {

        await ctx.reply(
            "❌ Sizda admin huquqi yo‘q."
        );

        return;
    }


    await ctx.reply(

        `👨‍💼 ${ shopName } — ADMIN PANEL\n\n` +

        `Kerakli bo‘limni tanlang 👇`,

        Markup.keyboard([

            ["🔔 Yangi buyurtmalar"],

            ["📦 Barcha buyurtmalar"],

            ["🍕 Pitsalar", "➕ Pitsa qo‘shish"],

            ["📊 Statistika"],

            ["❌ Admin paneldan chiqish"],

        ])
            .resize()

    );

});

// ==================================================
// ADMIN — PITSA QO‘SHISHNI BOSHLASH
// ==================================================

bot.hears("➕ Pitsa qo‘shish", async (ctx) => {

    try {

        if (
            String(ctx.from.id) !==
            String(adminChatId)
        ) {
            return;
        }

        ctx.session.adminStep = "pizza_name";

        ctx.session.newPizza = {};

        await ctx.reply(
            "🍕 Yangi pitsa qo‘shish\n\n" +
            "1️⃣ Pitsa nomini kiriting:\n\n" +
            "Masalan: Margarita",

            Markup.keyboard([
                ["❌ Bekor qilish"]
            ])
                .resize()
        );

    } catch (error) {

        console.error(
            "❌ Pitsa qo‘shishni boshlashda xato:",
            error
        );

        await ctx.reply(
            "❌ Xatolik yuz berdi."
        );

    }

});

// ==================================================
// ADMIN — PITSA MA'LUMOTLARINI QABUL QILISH
// ==================================================

bot.on("text", async (ctx,next) => {

    try {

        // Faqat admin
        if (
            String(ctx.from.id) !==
            String(adminChatId)
        ) {
            return next();
        }

        if (
            !ctx.session ||
            !ctx.session.adminStep
        ) {
            return next();
        }

        const step =
            ctx.session.adminStep;

        const text =
            ctx.message.text.trim();


        // ==================================================
        // BEKOR QILISH
        // ==================================================

        if (text === "❌ Bekor qilish") {

            ctx.session.adminStep = null;
            ctx.session.newPizza = null;

            await ctx.reply(
                "❌ Pitsa qo‘shish bekor qilindi.",

                Markup.keyboard([
                    ["🔔 Yangi buyurtmalar"],
                    ["📦 Barcha buyurtmalar"],
                    ["🍕 Pitsalar", "➕ Pitsa qo‘shish"],
                    ["📊 Statistika"],
                    ["❌ Admin paneldan chiqish"],
                ])
                    .resize()
            );

            return;
        }


        // ==================================================
        // 1️⃣ PITSA NOMI
        // ==================================================

        if (step === "pizza_name") {

            ctx.session.newPizza.name =
                text;

            ctx.session.adminStep =
                "pizza_description";


            await ctx.reply(
                "2️⃣ 📝 Pitsa tavsifini kiriting:\n\n" +
                "Masalan:\n" +
                "Pomidor, mozzarella va pepperoni bilan.",

                Markup.keyboard([
                    ["❌ Bekor qilish"]
                ])
                    .resize()
            );

            return;
        }


        // ==================================================
        // 2️⃣ TAVSIF
        // ==================================================

        if (
            step ===
            "pizza_description"
        ) {

            ctx.session.newPizza.description =
                text;

            ctx.session.adminStep =
                "pizza_price";


            await ctx.reply(
                "3️⃣ 💰 Pitsa narxini kiriting:\n\n" +
                "Masalan:\n" +
                "65000",

                Markup.keyboard([
                    ["❌ Bekor qilish"]
                ])
                    .resize()
            );

            return;
        }


        // ==================================================
        // 3️⃣ NARX
        // ==================================================

        if (step === "pizza_price") {

            const price =
                Number(
                    text.replace(/\s/g, "")
                );


            if (
                !Number.isFinite(price) ||
                price <= 0
            ) {

                await ctx.reply(
                    "❌ Narx noto‘g‘ri.\n\n" +
                    "Faqat son kiriting.\n" +
                    "Masalan: 65000"
                );

                return;
            }


            ctx.session.newPizza.price =
                price;

            ctx.session.adminStep =
                "pizza_image";


            await ctx.reply(
                "4️⃣ 🖼 Pitsa rasmini yuboring.\n\n" +
                "Agar rasm kerak bo‘lmasa:\n" +
                "⏭ O‘tkazib yuborish tugmasini bosing.",

                Markup.keyboard([
                    ["⏭ O‘tkazib yuborish"],
                    ["❌ Bekor qilish"]
                ])
                    .resize()
            );

            return;
        }


        // ==================================================
        // RASM YO‘Q
        // ==================================================

        if (
            step === "pizza_image" &&
            text === "⏭ O‘tkazib yuborish"
        ) {

            ctx.session.newPizza.image =
                "";

            await saveNewPizza(ctx);

            return;
        }

    } catch (error) {

        console.error(
            "❌ Admin pitsa text xatosi:",
            error
        );

        await ctx.reply(
            "❌ Pitsa ma'lumotini qabul qilishda xatolik."
        );

    }

});

// ==================================================
// ADMIN — PITSA RASMINI QABUL QILISH
// ==================================================

bot.on("photo", async (ctx) => {

    try {

        if (
            String(ctx.from.id) !==
            String(adminChatId)
        ) {
            return;
        }

        if (
            !ctx.session ||
            ctx.session.adminStep !==
            "pizza_image"
        ) {
            return;
        }


        const photos =
            ctx.message.photo;


        if (
            !photos ||
            photos.length === 0
        ) {

            await ctx.reply(
                "❌ Rasm topilmadi."
            );

            return;
        }


        // Eng sifatli rasm
        const photo =
            photos[photos.length - 1];


        // Telegram file_id
        ctx.session.newPizza.image =
            photo.file_id;


        await saveNewPizza(ctx);

    } catch (error) {

        console.error(
            "❌ Pitsa rasmini qabul qilishda xato:",
            error
        );

        await ctx.reply(
            "❌ Rasmni qabul qilishda xatolik."
        );

    }

});

// ==================================================
// YANGI PITSA — MONGODB'GA SAQLASH
// ==================================================

async function saveNewPizza(ctx) {

    try {

        const data =
            ctx.session.newPizza;


        if (!data) {

            await ctx.reply(
                "❌ Pitsa ma'lumotlari topilmadi."
            );

            return;
        }


        // Tekshirish
        if (!data.name) {

            await ctx.reply(
                "❌ Pitsa nomi mavjud emas."
            );

            return;
        }


        if (
            !data.price ||
            data.price <= 0
        ) {

            await ctx.reply(
                "❌ Pitsa narxi noto‘g‘ri."
            );

            return;
        }


        // ==================================================
        // MONGODB
        // ==================================================

        const pizza =
            await Pizza.create({

                name:
                    data.name,

                description:
                    data.description || "",

                price:
                    data.price,

                image:
                    data.image || "",

                isActive:
                    true,

            });


        console.log(
            "✅ YANGI PITSA QO‘SHILDI:",
            pizza._id
        );


        // ==================================================
        // SESSION TOZALASH
        // ==================================================

        ctx.session.adminStep =
            null;

        ctx.session.newPizza =
            null;


        // ==================================================
        // ADMIN MENYU
        // ==================================================

        await ctx.reply(

            `✅ PITSA MUVAFFAQIYATLI QO‘SHILDI!\n\n` +

            `🍕 Nomi: ${pizza.name}\n` +

            `📝 Tavsif: ${pizza.description ||
            "Mavjud emas"
            }\n` +

            `💰 Narxi: ${formatPrice(pizza.price)
            } so'm\n\n` +

            `🟢 Holati: Faol`,

            Markup.keyboard([

                ["🔔 Yangi buyurtmalar"],

                ["📦 Barcha buyurtmalar"],

                ["🍕 Pitsalar", "➕ Pitsa qo‘shish"],

                ["📊 Statistika"],

                ["❌ Admin paneldan chiqish"],

            ])
                .resize()

        );

    } catch (error) {

        console.error(
            "❌ MONGODB'GA PITSA SAQLASHDA XATO:",
            error
        );


        await ctx.reply(

            "❌ Pitsa qo‘shishda xatolik yuz berdi.\n\n" +

            `Xato: ${error.message}`

        );

    }

}


// ==================================================
// ADMIN PANELDAN CHIQISH
// ==================================================

bot.hears(
    "❌ Admin paneldan chiqish",
    async (ctx) => {

        if (
            String(ctx.from.id) !==
            String(adminChatId)
        ) {
            return;
        }


        await ctx.reply(

            "👋 Admin paneldan chiqdingiz.",

            mainMenu

        );

    }
);


// ==================================================
// ADMIN — YANGI BUYURTMALAR
// ==================================================

bot.hears("🔔 Yangi buyurtmalar", async (ctx) => {

    try {

        // Faqat admin
        if (String(ctx.from.id) !== String(adminChatId)) {
            return;
        }

        const orders = await Order.find({
            status: "pending"
        })
            .sort({
                createdAt: -1
            });

        if (orders.length === 0) {

            await ctx.reply(
                "🔔 Hozircha yangi buyurtmalar yo‘q."
            );

            return;
        }

        await ctx.reply(
            `🔔 YANGI BUYURTMALAR\n\n` +
            `Jami: ${orders.length} ta`
        );

        for (const order of orders) {

            let message =
                `🔔 YANGI BUYURTMA\n\n` +

                `📦 Buyurtma: #${order._id}\n` +

                `👤 Mijoz: ${order.firstName || "Noma'lum"}\n` +

                `👤 Username: ${order.username
                    ? "@" + order.username
                    : "mavjud emas"
                }\n` +

                `📱 Telefon: ${order.phone}\n\n`;

            // Manzil
            if (order.address) {

                message +=
                    `🏠 Manzil:\n` +
                    `${order.address}\n\n`;

            }

            // Lokatsiya mavjud bo‘lsa
            if (
                order.location &&
                typeof order.location.latitude === "number" &&
                typeof order.location.longitude === "number"
            ) {

                const mapUrl =
                    `https://www.google.com/maps?q=${order.location.latitude},${order.location.longitude}`;

                message +=
                    `📍 Lokatsiya:\n` +
                    `${order.location.latitude}, ${order.location.longitude}\n\n` +

                    `🗺 Xarita:\n` +
                    `${mapUrl}\n\n`;
            }

            message +=
                `🍕 BUYURTMALAR:\n\n`;

            order.items.forEach((item, index) => {

                const itemTotal =
                    item.price * item.quantity;

                message +=
                    `${index + 1}. ${item.name}\n` +
                    `   ${formatPrice(item.price)} so'm × ${item.quantity}\n` +
                    `   💵 ${formatPrice(itemTotal)} so'm\n\n`;
            });

            message +=
                "━━━━━━━━━━━━━━━━━━\n" +
                `💰 JAMI: ${formatPrice(order.totalPrice)} so'm\n\n` +
                `⏳ Status: Kutilmoqda`;

            await ctx.reply(
                message,

                Markup.inlineKeyboard([
                    [
                        Markup.button.callback(
                            "✅ Qabul qilish",
                            `accept_order_${order._id}`
                        )
                    ],
                    [
                        Markup.button.callback(
                            "❌ Rad etish",
                            `reject_order_${order._id}`
                        )
                    ]
                ])
            );
        }

    } catch (error) {

        console.error(
            "❌ Yangi buyurtmalarni olishda xato:",
            error
        );

        await ctx.reply(
            "❌ Buyurtmalarni olishda xatolik."
        );
    }

});


// ==================================================
// ADMIN — BARCHA BUYURTMALAR
// ==================================================

bot.hears("📦 Barcha buyurtmalar", async (ctx) => {

    try {

        if (String(ctx.from.id) !== String(adminChatId)) {
            return;
        }

        const orders = await Order.find()
            .sort({
                createdAt: -1
            })
            .limit(20);

        if (orders.length === 0) {

            await ctx.reply(
                "📦 Hozircha buyurtmalar mavjud emas."
            );

            return;
        }

        let message =
            `📦 BARCHA BUYURTMALAR\n\n` +
            `Jami: ${orders.length} ta\n\n`;

        orders.forEach((order, index) => {

            let status = "⏳ Kutilmoqda";

            if (order.status === "accepted") {
                status = "✅ Qabul qilingan";
            }

            if (order.status === "rejected") {
                status = "❌ Rad etilgan";
            }

            if (order.status === "completed") {
                status = "🏁 Yakunlangan";
            }

            message +=
                `${index + 1}. 📦 #${order._id}\n` +
                `👤 ${order.firstName || "Noma'lum"}\n` +
                `📱 ${order.phone || "Noma'lum"}\n` +
                `💰 ${formatPrice(order.totalPrice)} so'm\n` +
                `📊 ${status}\n\n`;
        });

        await ctx.reply(message);

    } catch (error) {

        console.error(
            "❌ Barcha buyurtmalarni olishda xato:",
            error
        );

        await ctx.reply(
            "❌ Buyurtmalarni olishda xatolik."
        );
    }

});


// ==================================================
// ADMIN — STATISTIKA
// ==================================================

bot.hears("📊 Statistika", async (ctx) => {

    try {

        if (String(ctx.from.id) !== String(adminChatId)) {
            return;
        }

        const totalOrders =
            await Order.countDocuments();

        const pendingOrders =
            await Order.countDocuments({
                status: "pending"
            });

        const acceptedOrders =
            await Order.countDocuments({
                status: "accepted"
            });

        const rejectedOrders =
            await Order.countDocuments({
                status: "rejected"
            });

        const completedOrders =
            await Order.countDocuments({
                status: "completed"
            });

        const orders =
            await Order.find();

        const totalRevenue =
            orders
                .filter(order =>
                    order.status === "accepted" ||
                    order.status === "completed"
                )
                .reduce(
                    (sum, order) =>
                        sum + Number(order.totalPrice || 0),
                    0
                );

        await ctx.reply(

            `📊 ${shopName} STATISTIKA\n\n` +

            `📦 Jami buyurtmalar: ${totalOrders} ta\n\n` +

            `⏳ Kutilmoqda: ${pendingOrders} ta\n` +

            `✅ Qabul qilingan: ${acceptedOrders} ta\n` +

            `❌ Rad etilgan: ${rejectedOrders} ta\n` +

            `🏁 Yakunlangan: ${completedOrders} ta\n\n` +

            `💰 Tushum: ${formatPrice(totalRevenue)} so'm`

        );

    } catch (error) {

        console.error(
            "❌ Statistika olishda xato:",
            error
        );

        await ctx.reply(
            "❌ Statistikani olishda xatolik."
        );
    }

});

// ==================================================
// PITSALAR
// ==================================================
bot.hears("🍕 Pitsalar", async (ctx) => {
    try {
        const isAdmin =
            String(ctx.from.id) === String(adminChatId);

        // Admin bo'lsa — admin pitsalar bo'limi
        if (isAdmin) {
            await ctx.reply(
                `🍕 ${shopName} — PITSALAR`
            );

            // Bu yerda admin uchun pitsa boshqaruvini yozishingiz mumkin
            return;
        }

        // Mijoz bo'lsa — faol pitsalarni chiqaramiz
        const pizzas = await Pizza.find({
            isActive: true
        });

        console.log("🍕 TOPILGAN PITSALAR:", pizzas.length);

        if (pizzas.length === 0) {
            await ctx.reply(
                "❌ Hozircha pitsalar mavjud emas."
            );
            return;
        }

        await ctx.reply(
            `🍕 ${shopName}\n\n` +
            `Bizning pitsalarimiz:`
        );

        for (const pizza of pizzas) {
            const caption =
                `🍕 ${pizza.name}\n\n` +
                `📝 ${pizza.description || "Mazali pizza"}\n\n` +
                `💰 ${formatPrice(pizza.price)} so'm`;

            const keyboard = Markup.inlineKeyboard([
                [
                    Markup.button.callback(
                        "➕ Savatga qo‘shish",
                        `add_${pizza._id}`
                    )
                ]
            ]);

            if (
                pizza.image &&
                typeof pizza.image === "string" &&
                pizza.image.trim() !== ""
            ) {
                try {
                    await ctx.replyWithPhoto(
                        pizza.image,
                        {
                            caption,
                            ...keyboard
                        }
                    );
                } catch (photoError) {
                    console.error(
                        "❌ Rasm yuborishda xato:",
                        photoError.message
                    );

                    await ctx.reply(
                        caption,
                        keyboard
                    );
                }
            } else {
                await ctx.reply(
                    caption,
                    keyboard
                );
            }
        }

    } catch (error) {
        console.error(
            "❌ Pitsalarni chiqarishda xato:",
            error
        );

        await ctx.reply(
            `❌ Pitsalarni chiqarishda xato:\n\n${error.message}`
        );
    }
});

// ==================================================
// SAVATGA QO‘SHISH
// ==================================================

bot.action(
    /^add_(.+)$/,
    async (ctx) => {

        try {

            const pizzaId =
                ctx.match[1];


            console.log(
                "🍕 Savatga qo‘shilmoqda:",
                pizzaId
            );


            const pizza =
                await Pizza.findById(
                    pizzaId
                );


            if (!pizza) {

                await ctx.answerCbQuery(
                    "❌ Pitsa topilmadi"
                );

                return;
            }


            const userId =
                ctx.from.id;


            const cart =
                getCart(userId);


            const existingPizza =
                cart.find(
                    item =>
                        item.pizzaId ===
                        pizzaId
                );


            if (existingPizza) {

                existingPizza.quantity += 1;

            } else {

                cart.push({

                    pizzaId:
                        pizzaId,

                    name:
                        pizza.name,

                    price:
                        pizza.price,

                    quantity:
                        1,

                });

            }


            console.log(
                "🛒 Savat:",
                cart
            );


            await ctx.answerCbQuery(

                `✅ ${pizza.name} savatga qo‘shildi`

            );


            await ctx.reply(

                `✅ ${pizza.name} savatga qo‘shildi!\n\n` +

                `🛒 Savatni ko‘rish uchun ` +

                `"🛒 Savat" tugmasini bosing.`

            );

        } catch (error) {

            console.error(
                "❌ Savatga qo‘shishda xato:",
                error
            );


            await ctx.answerCbQuery(
                "❌ Xatolik yuz berdi"
            );

        }

    }
);


// ==================================================
// SAVAT
// ==================================================

bot.hears("🛒 Savat", async (ctx) => {

    try {

        const userId =
            ctx.from.id;


        const cart =
            carts.get(userId);


        console.log(
            "🛒 Savatni tekshirish:",
            cart
        );


        if (
            !cart ||
            cart.length === 0
        ) {

            await ctx.reply(
                "🛒 Savatingiz hozircha bo‘sh."
            );

            return;
        }


        let message =
            "🛒 SIZNING SAVATINGIZ\n\n";


        cart.forEach(
            (item, index) => {

                const itemTotal =
                    item.price *
                    item.quantity;


                message +=

                    `${index + 1}. 🍕 ${item.name}\n` +

                    `   💰 ${formatPrice(item.price)
                    } so'm × ${item.quantity}\n` +

                    `   💵 ${formatPrice(itemTotal)
                    } so'm\n\n`;

            }
        );


        const total =
            calculateTotal(cart);


        message +=

            "━━━━━━━━━━━━━━━━━━\n" +

            `💰 JAMI: ${formatPrice(total)
            } so'm`;


        await ctx.reply(

            message,

            Markup.inlineKeyboard([

                [

                    Markup.button.callback(
                        "➖",
                        "cart_minus"
                    ),

                    Markup.button.callback(
                        "➕",
                        "cart_plus"
                    ),

                ],

                [

                    Markup.button.callback(
                        "🗑 Savatni tozalash",
                        "clear_cart"
                    ),

                ],

                [

                    Markup.button.callback(
                        "✅ Buyurtma berish",
                        "create_order"
                    ),

                ],

            ])

        );

    } catch (error) {

        console.error(
            "❌ Savatni ko‘rsatishda xato:",
            error
        );


        await ctx.reply(
            "❌ Savatni ochishda xatolik yuz berdi."
        );

    }

});


// ==================================================
// SAVATNI TOZALASH
// ==================================================

bot.action(
    "clear_cart",
    async (ctx) => {

        const userId =
            ctx.from.id;


        carts.delete(userId);


        await ctx.answerCbQuery(
            "🗑 Savat tozalandi"
        );


        await ctx.reply(
            "🗑 Savatingiz tozalandi."
        );

    }
);


// ==================================================
// SAVATDAGI MIQDORNI KAMAYTIRISH
// ==================================================

bot.action(
    "cart_minus",
    async (ctx) => {

        const userId =
            ctx.from.id;


        const cart =
            carts.get(userId);


        if (
            !cart ||
            cart.length === 0
        ) {

            await ctx.answerCbQuery(
                "❌ Savat bo‘sh"
            );

            return;
        }


        const item =
            cart[cart.length - 1];


        if (item.quantity > 1) {

            item.quantity -= 1;

        } else {

            cart.pop();

        }


        await ctx.answerCbQuery(
            "➖ Miqdor kamaytirildi"
        );


        await ctx.reply(

            "🛒 Savat yangilandi.\n\n" +

            `🍕 ${item.name}`

        );

    }
);


// ==================================================
// SAVATDAGI MIQDORNI OSHIRISH
// ==================================================

bot.action(
    "cart_plus",
    async (ctx) => {

        const userId =
            ctx.from.id;


        const cart =
            carts.get(userId);


        if (
            !cart ||
            cart.length === 0
        ) {

            await ctx.answerCbQuery(
                "❌ Savat bo‘sh"
            );

            return;
        }


        const item =
            cart[cart.length - 1];


        item.quantity += 1;


        await ctx.answerCbQuery(
            "➕ Miqdor oshirildi"
        );


        await ctx.reply(

            "🛒 Savat yangilandi.\n\n" +

            `🍕 ${item.name} × ${item.quantity}`

        );

    }
);


// ==================================================
// BUYURTMA BERISH — TELEFON
// ==================================================

bot.action(
    "create_order",
    async (ctx) => {

        try {

            const userId =
                ctx.from.id;


            const cart =
                carts.get(userId);


            console.log(
                "🛒 Buyurtma boshlanishidagi savat:",
                cart
            );


            if (
                !cart ||
                cart.length === 0
            ) {

                await ctx.answerCbQuery(
                    "❌ Savat bo‘sh"
                );


                await ctx.reply(
                    "🛒 Savatingiz hozircha bo‘sh."
                );


                return;
            }


            // Sessionga saqlaymiz

            ctx.session.cart =
                cart;

            ctx.session.orderStep =
                "phone";


            console.log(
                "💾 Sessionga saqlandi:",
                ctx.session
            );


            await ctx.answerCbQuery();


            await ctx.reply(

                "📱 Buyurtmani rasmiylashtirish uchun " +
                "telefon raqamingizni yuboring:",

                Markup.keyboard([

                    [

                        Markup.button.contactRequest(

                            "📱 Telefon raqamimni yuborish"

                        ),

                    ],

                ])

                    .resize()

                    .oneTime()

            );

        } catch (error) {

            console.error(
                "❌ Buyurtma boshlashda xato:",
                error
            );


            await ctx.reply(
                "❌ Buyurtmani boshlashda xatolik yuz berdi."
            );

        }

    }
);


// ==================================================
// TELEFONNI QABUL QILISH
// ==================================================

bot.on(
    "contact",
    async (ctx) => {

        try {

            if (
                !ctx.session ||
                ctx.session.orderStep !==
                "phone"
            ) {

                return;
            }


            const userId =
                ctx.from.id;


            const cart =
                carts.get(userId);


            if (
                !cart ||
                cart.length === 0
            ) {

                await ctx.reply(
                    "❌ Savatingiz bo‘sh."
                );

                return;
            }


            const phone =
                ctx.message.contact
                    .phone_number;


            ctx.session.phone =
                phone;


            ctx.session.orderStep =
                "location";


            await ctx.reply(

                "📍 Yetkazib berish uchun lokatsiyangizni yuboring.\n\n" +

                "Agar lokatsiya yubora olmasangiz, " +

                "🏠 Manzilni qo‘lda kiritish tugmasini bosing.",


                Markup.keyboard([

                    [

                        Markup.button.locationRequest(
                            "📍 Lokatsiyamni yuborish"
                        ),

                    ],

                    [

                        "🏠 Manzilni qo‘lda kiritish",

                    ],

                    [

                        "❌ Bekor qilish",

                    ],

                ])

                    .resize()

                    .oneTime()

            );

        } catch (error) {

            console.error(
                "❌ Telefon olishda xato:",
                error
            );

        }

    }
);


// ==================================================
// MANZILNI QO‘LDA KIRITISH
// ==================================================

bot.hears(
    "🏠 Manzilni qo‘lda kiritish",
    async (ctx) => {

        try {

            if (
                !ctx.session ||
                ctx.session.orderStep !==
                "location"
            ) {

                return;
            }


            ctx.session.orderStep =
                "address";


            await ctx.reply(

                "🏠 Yetkazib berish manzilingizni yozing:\n\n" +

                "Masalan:\n" +

                "Qo‘shko‘pir tumani, Mustaqillik ko‘chasi, 25-uy",

                Markup.keyboard([

                    [

                        "❌ Bekor qilish",

                    ],

                ])

                    .resize()

            );

        } catch (error) {

            console.error(
                "❌ Manzil kiritishni boshlashda xato:",
                error
            );

        }

    }
);


// ==================================================
// QO‘LDA KIRITILGAN MANZILNI QABUL QILISH
// ==================================================

bot.on(
    "message",
    async (ctx, next) => {

        try {

            if (
                !ctx.session ||
                ctx.session.orderStep !==
                "address"
            ) {

                return next();
            }


            if (
                !ctx.message.text
            ) {

                return;
            }


            const address =
                ctx.message.text.trim();


            // Bekor qilish

            if (
                address ===
                "❌ Bekor qilish"
            ) {

                ctx.session = {};


                await ctx.reply(

                    "❌ Buyurtma bekor qilindi.",

                    mainMenu

                );


                return;
            }


            if (!address) {

                await ctx.reply(
                    "❌ Iltimos, manzilingizni yozing."
                );

                return;
            }


            // Manzilni saqlaymiz

            ctx.session.address =
                address;


            // Qo‘lda manzil bo‘lsa
            // location null bo‘ladi

            ctx.session.location =
                null;


            ctx.session.orderStep =
                "confirm";


            const userId =
                ctx.from.id;


            const cart =
                carts.get(userId);


            if (
                !cart ||
                cart.length === 0
            ) {

                await ctx.reply(
                    "❌ Savatingiz bo‘sh.",
                    mainMenu
                );

                return;
            }


            const totalPrice =
                calculateTotal(cart);


            // ==================================================
            // BUYURTMA MA'LUMOTLARI
            // ==================================================

            let message =

                `📦 BUYURTMA MA'LUMOTLARI\n\n` +

                `📱 Telefon: ${ctx.session.phone
                }\n\n` +

                `🏠 Manzil:\n${address
                }\n\n` +

                `🍕 BUYURTMALAR:\n\n`;


            cart.forEach(
                (item, index) => {

                    const itemTotal =
                        item.price *
                        item.quantity;


                    message +=

                        `${index + 1}. 🍕 ${item.name
                        }\n` +

                        `   ${formatPrice(item.price)
                        } so'm × ${item.quantity
                        }\n` +

                        `   💵 ${formatPrice(itemTotal)
                        } so'm\n\n`;

                }
            );


            message +=

                "━━━━━━━━━━━━━━━━━━\n" +

                `💰 JAMI: ${formatPrice(totalPrice)
                } so'm`;


            await ctx.reply(

                message,

                Markup.removeKeyboard()

            );


            // ==================================================
            // TASDIQLASH
            // ==================================================

            await ctx.reply(

                "Buyurtmani tasdiqlaysizmi?",

                Markup.inlineKeyboard([

                    [

                        Markup.button.callback(
                            "✅ Tasdiqlash",
                            "confirm_order"
                        ),

                    ],

                    [

                        Markup.button.callback(
                            "❌ Bekor qilish",
                            "cancel_order"
                        ),

                    ],

                ])

            );

        } catch (error) {

            console.error(
                "❌ Manzilni qabul qilishda xato:",
                error
            );


            await ctx.reply(
                "❌ Manzilni qabul qilishda xatolik yuz berdi."
            );

        }

    }
);


// ==================================================
// LOKATSIYANI QABUL QILISH
// ==================================================

bot.on(
    "location",
    async (ctx) => {

        try {

            if (
                !ctx.session ||
                ctx.session.orderStep !==
                "location"
            ) {

                return;
            }


            const location =
                ctx.message.location;


            const latitude =
                location.latitude;


            const longitude =
                location.longitude;


            console.log(
                "📍 Lokatsiya:"
            );


            console.log(
                "Latitude:",
                latitude
            );


            console.log(
                "Longitude:",
                longitude
            );


            // Location sessionga saqlanadi

            ctx.session.location = {

                latitude:
                    latitude,

                longitude:
                    longitude,

            };


            // Lokatsiya orqali kelganda
            // address ham saqlanadi

            ctx.session.address =
                `${latitude}, ${longitude}`;


            const userId =
                ctx.from.id;


            const cart =
                carts.get(userId);


            if (
                !cart ||
                cart.length === 0
            ) {

                await ctx.reply(

                    "❌ Savatingiz bo‘sh.",

                    Markup.removeKeyboard()

                );

                return;
            }


            if (
                !ctx.session.phone
            ) {

                await ctx.reply(

                    "❌ Telefon raqamingiz topilmadi.",

                    Markup.removeKeyboard()

                );

                return;
            }


            const total =
                calculateTotal(cart);


            const mapUrl =

                `https://www.google.com/maps?q=${latitude},${longitude}`;


            ctx.session.orderStep =
                "confirm";


            // ==================================================
            // BUYURTMA MA'LUMOTLARI
            // ==================================================

            let message =

                `📦 BUYURTMA MA'LUMOTLARI\n\n` +

                `📱 Telefon: ${ctx.session.phone
                }\n\n` +

                `📍 Lokatsiya:\n` +

                `${latitude}, ${longitude}\n\n` +

                `🗺 Xarita:\n` +

                `${mapUrl}\n\n` +

                `🍕 BUYURTMALAR:\n\n`;


            cart.forEach(
                (item, index) => {

                    const itemTotal =
                        item.price *
                        item.quantity;


                    message +=

                        `${index + 1}. 🍕 ${item.name
                        }\n` +

                        `   ${formatPrice(item.price)
                        } so'm × ${item.quantity
                        }\n` +

                        `   💵 ${formatPrice(itemTotal)
                        } so'm\n\n`;

                }
            );


            message +=

                "━━━━━━━━━━━━━━━━━━\n" +

                `💰 JAMI: ${formatPrice(total)
                } so'm`;


            await ctx.reply(

                message,

                Markup.removeKeyboard()

            );


            await ctx.reply(

                "Buyurtmani tasdiqlaysizmi?",

                Markup.inlineKeyboard([

                    [

                        Markup.button.callback(
                            "✅ Tasdiqlash",
                            "confirm_order"
                        ),

                    ],

                    [

                        Markup.button.callback(
                            "❌ Bekor qilish",
                            "cancel_order"
                        ),

                    ],

                ])

            );

        } catch (error) {

            console.error(
                "❌ Lokatsiya xatosi:",
                error
            );


            await ctx.reply(
                "❌ Lokatsiyani qabul qilishda xatolik."
            );

        }

    }
);


// ==================================================
// BUYURTMANI TASDIQLASH
// ==================================================

bot.action(
    "confirm_order",
    async (ctx) => {

        try {

            if (
                !ctx.session ||
                ctx.session.orderStep !==
                "confirm"
            ) {

                await ctx.answerCbQuery(

                    "❌ Bu buyurtma allaqachon yakunlangan yoki eskirgan."

                );

                return;
            }


            const userId =
                ctx.from.id;


            const cart =
                carts.get(userId);


            // ==================================================
            // SAVAT
            // ==================================================

            if (
                !cart ||
                cart.length === 0
            ) {

                await ctx.answerCbQuery(
                    "❌ Savat bo‘sh"
                );

                return;
            }


            // ==================================================
            // TELEFON
            // ==================================================

            if (
                !ctx.session.phone
            ) {

                await ctx.answerCbQuery(
                    "❌ Telefon raqami topilmadi."
                );

                return;
            }


            // ==================================================
            // MANZIL / LOKATSIYA
            // ==================================================

            const hasAddress =

                typeof ctx.session.address ===
                "string" &&

                ctx.session.address
                    .trim()
                    .length > 0;


            const hasLocation =

                ctx.session.location &&

                typeof
                ctx.session.location.latitude ===
                "number" &&

                typeof
                ctx.session.location.longitude ===
                "number";


            if (
                !hasAddress &&
                !hasLocation
            ) {

                await ctx.answerCbQuery(

                    "❌ Manzil yoki lokatsiya topilmadi."

                );

                return;
            }


            // ==================================================
            // LOCATION
            // ==================================================

            const location =
                hasLocation

                    ? {

                        latitude:
                            ctx.session.location.latitude,

                        longitude:
                            ctx.session.location.longitude,

                    }

                    : null;


            // ==================================================
            // ADDRESS
            // ==================================================

            let address = "";


            if (hasAddress) {

                address =
                    ctx.session.address.trim();

            } else if (hasLocation) {

                address =

                    `${location.latitude}, ${location.longitude}`;

            }


            // ==================================================
            // JAMI
            // ==================================================

            const totalPrice =
                calculateTotal(cart);


            // ==================================================
            // GOOGLE MAPS
            // ==================================================

            let mapUrl =
                null;


            if (location) {

                mapUrl =

                    `https://www.google.com/maps?q=${location.latitude},${location.longitude}`;

            }


            // ==================================================
            // MONGODB
            // ==================================================

            const order =
                await Order.create({

                    userId:
                        userId,

                    orderNumber:
                        `LAVA-${Date.now()}`,

                    firstName:
                        ctx.from.first_name ||
                        "",

                    username:
                        ctx.from.username ||
                        "",

                    phone:
                        ctx.session.phone,

                    address:
                        address,

                    location:
                        location,

                    items:
                        cart,

                    totalPrice:
                        totalPrice,

                    status:
                        "pending",

                });


            console.log(
                "✅ Buyurtma MongoDB'ga saqlandi:",
                order._id
            );


            // ==================================================
            // ADMIN XABARI
            // ==================================================

            let adminMessage =

                `🔔 YANGI BUYURTMA!\n\n` +

                `📦 Buyurtma: #${order._id
                }\n\n` +

                `👤 Mijoz: ${ctx.from.first_name ||
                "Noma'lum"
                }\n` +

                `👤 Username: ${ctx.from.username
                    ? "@" +
                    ctx.from.username
                    : "mavjud emas"
                }\n` +

                `📱 Telefon: ${ctx.session.phone
                }\n\n`;


            // ==================================================
            // LOKATSIYA BO‘LSA
            // ==================================================

            if (location) {

                adminMessage +=

                    `📍 Lokatsiya:\n` +

                    `${location.latitude}, ${location.longitude
                    }\n\n` +

                    `🗺 Xarita:\n` +

                    `${mapUrl}\n\n`;

            }


            // ==================================================
            // QO‘LDA MANZIL BO‘LSA
            // ==================================================

            else {

                adminMessage +=

                    `🏠 Manzil:\n` +

                    `${address}\n\n`;

            }


            // ==================================================
            // BUYURTMALAR
            // ==================================================

            adminMessage +=

                `🍕 BUYURTMALAR:\n\n`;


            cart.forEach(
                (item, index) => {

                    const itemTotal =
                        item.price *
                        item.quantity;


                    adminMessage +=

                        `${index + 1}. 🍕 ${item.name
                        }\n` +

                        `   ${formatPrice(item.price)
                        } so'm × ${item.quantity
                        }\n` +

                        `   💵 ${formatPrice(itemTotal)
                        } so'm\n\n`;

                }
            );


            adminMessage +=

                "━━━━━━━━━━━━━━━━━━\n" +

                `💰 JAMI: ${formatPrice(totalPrice)
                } so'm\n\n` +

                `⏳ Status: Kutilmoqda`;


            // ==================================================
            // ADMIN TELEGRAM
            // ==================================================

            await bot.telegram.sendMessage(

                adminChatId,

                adminMessage,

                Markup.inlineKeyboard([

                    [

                        Markup.button.callback(

                            "✅ Qabul qilish",

                            `accept_order_${order._id}`

                        ),

                    ],

                    [

                        Markup.button.callback(

                            "❌ Rad etish",

                            `reject_order_${order._id}`

                        ),

                    ],

                ])

            );


            // ==================================================
            // MIJOZGA
            // ==================================================

            await ctx.answerCbQuery(
                "✅ Buyurtma yuborildi"
            );


            await ctx.editMessageText(

                `✅ Buyurtmangiz muvaffaqiyatli yuborildi!\n\n` +

                `📦 Buyurtma: #${order._id
                }\n` +

                `💰 Jami: ${formatPrice(totalPrice)
                } so'm\n\n` +

                `⏳ Admin buyurtmangizni ko‘rib chiqmoqda.`

            );


            // ==================================================
            // SAVATNI TOZALASH
            // ==================================================

            carts.delete(userId);


            // ==================================================
            // SESSIONNI TOZALASH
            // ==================================================

            ctx.session = {};


            // ==================================================
            // ASOSIY MENU
            // ==================================================

            await ctx.reply(

                "👇 Asosiy menyu:",

                mainMenu

            );

        } catch (error) {

            console.error(
                "❌ BUYURTMA YARATISHDA XATO:",
                error
            );


            console.error(
                "❌ XATO MESSAGE:",
                error.message
            );


            await ctx.answerCbQuery(
                "❌ Buyurtmani saqlashda xatolik"
            );


            await ctx.reply(

                "❌ Buyurtma berishda xatolik yuz berdi."

            );

        }

    }
);


// ==================================================
// BUYURTMANI BEKOR QILISH
// ==================================================

bot.action(
    "cancel_order",
    async (ctx) => {

        try {

            await ctx.answerCbQuery(
                "❌ Bekor qilindi"
            );


            await ctx.editMessageText(
                "❌ Buyurtma bekor qilindi."
            );


            ctx.session = {};


            await ctx.reply(
                "👇 Asosiy menyu:",
                mainMenu
            );

        } catch (error) {

            console.error(
                "❌ Buyurtmani bekor qilishda xato:",
                error
            );

        }

    }
);


// ==================================================
// ADMIN — BUYURTMANI QABUL QILISH
// ==================================================

bot.action(
    /^accept_order_(.+)$/,
    async (ctx) => {

        try {

            const orderId =
                ctx.match[1];


            if (
                String(ctx.from.id) !==
                String(adminChatId)
            ) {

                await ctx.answerCbQuery(
                    "❌ Siz admin emassiz."
                );

                return;
            }


            const order =
                await Order.findById(
                    orderId
                );


            if (!order) {

                await ctx.answerCbQuery(
                    "❌ Buyurtma topilmadi."
                );

                return;
            }


            if (
                order.status !==
                "pending"
            ) {

                await ctx.answerCbQuery(

                    "⚠️ Bu buyurtma allaqachon ko‘rib chiqilgan."

                );

                return;
            }


            order.status =
                "accepted";


            await order.save();


            await ctx.answerCbQuery(

                "✅ Buyurtma qabul qilindi."

            );


            await ctx.editMessageReplyMarkup({

                inline_keyboard: [

                    [

                        Markup.button.callback(

                            "✅ Qabul qilindi",

                            "already_done"

                        ),

                    ],

                ],

            });


            // Mijozga

            await bot.telegram.sendMessage(

                order.userId,

                `✅ BUYURTMANGIZ QABUL QILINDI!\n\n` +

                `📦 Buyurtma: #${order._id
                }\n` +

                `💰 Jami: ${formatPrice(
                    order.totalPrice
                )
                } so'm\n\n` +

                `🍕 Buyurtmangiz tayyorlanmoqda.\n` +

                `🚚 Tez orada yetkazib beriladi.`

            );

        } catch (error) {

            console.error(

                "❌ Buyurtmani qabul qilishda xato:",

                error

            );


            await ctx.answerCbQuery(
                "❌ Xatolik yuz berdi."
            );

        }

    }
);


// ==================================================
// ADMIN — BUYURTMANI RAD ETISH
// ==================================================

bot.action(
    /^reject_order_(.+)$/,
    async (ctx) => {

        try {

            const orderId =
                ctx.match[1];


            if (
                String(ctx.from.id) !==
                String(adminChatId)
            ) {

                await ctx.answerCbQuery(
                    "❌ Siz admin emassiz."
                );

                return;
            }


            const order =
                await Order.findById(
                    orderId
                );


            if (!order) {

                await ctx.answerCbQuery(
                    "❌ Buyurtma topilmadi."
                );

                return;
            }


            if (
                order.status !==
                "pending"
            ) {

                await ctx.answerCbQuery(

                    "⚠️ Bu buyurtma allaqachon ko‘rib chiqilgan."

                );

                return;
            }


            order.status =
                "rejected";


            await order.save();


            await ctx.answerCbQuery(

                "❌ Buyurtma rad etildi."

            );


            await ctx.editMessageReplyMarkup({

                inline_keyboard: [

                    [

                        Markup.button.callback(

                            "❌ Rad etildi",

                            "already_done"

                        ),

                    ],

                ],

            });


            // Mijozga

            await bot.telegram.sendMessage(

                order.userId,

                `❌ BUYURTMANGIZ RAD ETILDI.\n\n` +

                `📦 Buyurtma: #${order._id
                }\n\n` +

                `Kechirasiz, hozircha buyurtmangizni ` +

                `qabul qila olmaymiz.\n\n` +

                `📞 Batafsil ma'lumot uchun biz bilan bog‘laning.`

            );

        } catch (error) {

            console.error(

                "❌ Buyurtmani rad etishda xato:",

                error

            );


            await ctx.answerCbQuery(
                "❌ Xatolik yuz berdi."
            );

        }

    }
);


// ==================================================
// BUYURTMALARIM
// ==================================================

bot.hears(
    "📦 Buyurtmalarim",
    async (ctx) => {

        try {

            const userId =
                ctx.from.id;


            const orders =
                await Order.find({

                    userId:
                        userId,

                })

                    .sort({

                        createdAt:
                            -1,

                    })

                    .limit(10);


            if (
                orders.length === 0
            ) {

                await ctx.reply(

                    "📦 Sizda hozircha buyurtmalar mavjud emas."

                );

                return;
            }


            for (
                const order of orders
            ) {

                let message =

                    `📦 BUYURTMA #${order._id
                    }\n\n`;


                order.items.forEach(

                    (item, index) => {

                        message +=

                            `${index + 1}. 🍕 ${item.name
                            } × ${item.quantity
                            }\n`;

                    }

                );


                let statusText =
                    "⏳ Kutilmoqda";


                if (
                    order.status ===
                    "accepted"
                ) {

                    statusText =
                        "✅ Qabul qilingan";

                }


                if (
                    order.status ===
                    "rejected"
                ) {

                    statusText =
                        "❌ Rad etilgan";

                }


                if (
                    order.status ===
                    "completed"
                ) {

                    statusText =
                        "🏁 Yakunlangan";

                }


                message +=

                    `\n💰 Jami: ${formatPrice(
                        order.totalPrice
                    )
                    } so'm\n` +

                    `📱 Telefon: ${order.phone
                    }\n` +

                    `📍 Manzil: ${order.address
                    }\n\n` +

                    `📊 Holat: ${statusText
                    }`;


                await ctx.reply(
                    message
                );

            }

        } catch (error) {

            console.error(

                "❌ Buyurtmalarni olishda xato:",

                error

            );


            await ctx.reply(

                "❌ Buyurtmalarni olishda xatolik yuz berdi."

            );

        }

    }
);


// ==================================================
// ALOQA
// ==================================================

bot.hears(
    "📞 Aloqa",
    async (ctx) => {

        await ctx.reply(

            `📞 ALOQA\n\n` +

            `🍕 ${shopName}\n` +

            `☎️ Telefon: +998 988-430-66-66\n` +

            `📍 Manzil: Qo'shko'pir tuman\n\n` +

            `🕐 Ish vaqti: 10:00 - 03:00`

        );

    }
);


// ==================================================
// BOT ERROR
// ==================================================

bot.catch(
    (error, ctx) => {

        console.error(
            "❌ BOT ERROR:",
            error
        );

    }
);


// ==================================================
// DATABASE + BOT START
// ==================================================
const start = async () => {
    try {
        await connectDB();

        console.log("✅ MongoDB muvaffaqiyatli ulandi");

        // Render Web Service portini DARHOL ochamiz
        const server = http.createServer((req, res) => {
            res.writeHead(200, {
                "Content-Type": "text/plain",
            });

            res.end("Lava Pizza Bot is running");
        });

        server.listen(PORT, "0.0.0.0", () => {
            console.log(`🌐 Server ${PORT} portda ishlayapti`);
        });

        // Keyin Telegram botni ishga tushiramiz
        bot.use(async (ctx, next) => {
            console.log("📩 UPDATE KELDI:", ctx.updateType);
            console.log("💬 TEXT:", ctx.message?.text);
            await next();
        });

        console.log("🚀 Polling boshlanmoqda...");

        await bot.launch();

        console.log("✅ Polling ishlayapti");

        console.log("🍕 Lava Pizza bot ishga tushdi");

    } catch (error) {
        console.error(
            "❌ Bot ishga tushishida xato:",
            error
        );

        process.exit(1);
    }
};

start();


// ==================================================
// GRACEFUL STOP
// ==================================================

process.once(
    "SIGINT",
    () => bot.stop("SIGINT")
);


process.once(
    "SIGTERM",
    () => bot.stop("SIGTERM")
);
// ```
