require("dotenv").config();

const connectDB = require("../database/connect");
const Pizza = require("../models/Pizza");

const pizzas = [
    {
        name: "Kolarado",
        description: "Mazali go‘sht, pomidor, pishloq va maxsus sous",
        price: 55000,
        image: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=800",
    },

    {
        name: "Pizza Sezar",
        description: "Tovuq go‘shti, salat, pomidor, pishloq va Sezar sousi",
        price: 60000,
        image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800",
    },

    {
        name: "Pizza Chizburger",
        description: "Mol go‘shti, cheddar pishlog‘i, pomidor va maxsus sous",
        price: 65000,
        image: "https://images.unsplash.com/photo-1566843972142-a7fcb70de55a?w=800",
    },

    {
        name: "Pizza Peperoni",
        description: "Pepperoni, mozzarella pishlog‘i va pomidor sousi",
        price: 60000,
        image: "https://images.unsplash.com/photo-1628840042765-356cda07504e?w=800",
    },

    {
        name: "Pizza Barbekyu",
        description: "Tovuq go‘shti, mozzarella, piyoz va barbekyu sousi",
        price: 65000,
        image: "https://images.unsplash.com/photo-1579751626657-72bc17010498?w=800",
    },

    {
        name: "Pizza Texas",
        description: "Go‘sht, kolbasa, pomidor, pishloq va Texas sousi",
        price: 70000,
        image: "https://images.unsplash.com/photo-1579751626657-72bc17010498?w=800",
    },

    {
        name: "Pizza Santa Barbara",
        description: "Tovuq go‘shti, qo‘ziqorin, pomidor, mozzarella va maxsus sous",
        price: 70000,
        image: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=800",
    },
];

const seed = async () => {
    try {
        await connectDB();

        await Pizza.deleteMany({});

        await Pizza.insertMany(pizzas);

        console.log("✅ 7 ta pitsa MongoDB ga qo‘shildi");

        process.exit(0);
    } catch (error) {
        console.error("❌ Seed xatosi:", error.message);

        process.exit(1);
    }
};

seed();