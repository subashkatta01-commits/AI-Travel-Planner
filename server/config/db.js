import mongoose from "mongoose";

let connected = false;

export async function connectDb() {
  if (connected) return mongoose.connection;
  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes("<user>") || uri.includes("your_mongodb")) {
    throw new Error("MONGODB_URI is not configured. Set it in .env (MongoDB Atlas).");
  }
  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB || "ai-trip-planner",
    serverSelectionTimeoutMS: 5000,
  });
  connected = true;
  console.log("MongoDB connected");
  return mongoose.connection;
}

export function getDb() {
  if (!connected) throw new Error("Database not connected. Call connectDb() first.");
  return mongoose.connection;
}
