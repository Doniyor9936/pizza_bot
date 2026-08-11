const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        telegramId: {
            type: Number,
            required: true,
            unique: true,
        },

        firstName: {
            type: String,
            required: true,
        },

        username: {
            type: String,
            default: null,
        },

        phone: {
            type: String,
            default: null,
        },

        address: {
            type: String,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("User", userSchema);