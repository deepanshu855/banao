import "dotenv/config";
import mongoose from "mongoose";

export const connectToDb = async () => {
  try {
    await mongoose.connect(process.env.SANDBOX);
    console.log("MongoDB connected!");
  } catch (err) {
    console.error("Sandbox database connection failed");
    process.exit(1);
  }
};

