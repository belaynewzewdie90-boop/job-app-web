// create-admin.js - Run this ONCE to create your first admin

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");

dotenv.config();

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log("Connected to MongoDB");

    // Import the Admin model
    const Admin = require("./models/Admin");

    const username = "admin";
    const password = "admin123"; // Change this after first login!

    // Check if admin already exists
    const existing = await Admin.findOne({ username });
    if (existing) {
      console.log("Admin user already exists!");
      process.exit(0);
    }

    // Create new admin
    const newAdmin = new Admin({
      username: username,
      password: password, // will be auto-hashed by pre-save hook
    });

    await newAdmin.save();

    console.log("SUCCESS! First admin user created.");
    console.log("Username:", username);
    console.log("Password:", password);
    console.log("You can now login with these credentials.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Error:", err.message);
    process.exit(1);
  });
