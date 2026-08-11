const mongoose = require("mongoose");


// ==========================================
// BUYURTMA ICHIDAGI PIZZA
// ==========================================

const orderItemSchema = new mongoose.Schema(
    {
        pizzaId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Pizza",
            required: true,
        },
      

        name: {
            type: String,
            required: true,
        },

        price: {
            type: Number,
            required: true,
        },

        quantity: {
            type: Number,
            required: true,
            min: 1,
        },
    },
    {
        _id: false,
    }
);


// ==========================================
// MIJOZ LOKATSIYASI
// ==========================================

const locationSchema = new mongoose.Schema(
    {
        latitude: {
            type: Number,
            required: true,
        },

        longitude: {
            type: Number,
            required: true,
        },
    },
    {
        _id: false,
    }
);


// ==========================================
// ORDER SCHEMA
// ==========================================

const orderSchema = new mongoose.Schema(
    {
        // Telegram foydalanuvchi ID
        userId: {
            type: Number,
            required: true,
        },

        orderNumber: {
            type: String,
            unique: true,
            required: true,
        },

        // Mijoz ismi
        firstName: {
            type: String,
            default: "",
        },

        // Telegram username
        username: {
            type: String,
            default: "",
        },

        // Telefon raqami
        phone: {
            type: String,
            required: true,
        },

        // Manzil haqida qo‘shimcha ma'lumot
        address: {
            type: String,
            required: true,
        },

        // ==========================================
        // LOKATSIYA
        // ==========================================

        location: {
            type: locationSchema,
            required: false,
        },

        // ==========================================
        // BUYURTMA ICHIDAGI PITSALAR
        // ==========================================

        items: {
            type: [orderItemSchema],
            required: true,
        },

        // Umumiy summa
        totalPrice: {
            type: Number,
            required: true,
        },

        // Buyurtma statusi
        status: {
            type: String,

            enum: [
                "pending",
                "accepted",
                "rejected",
                "completed",
            ],

            default: "pending",
        },
    },

    {
        timestamps: true,
    }
);


module.exports = mongoose.model(
    "Order",
    orderSchema
);