import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import geoRoutes from "./routes/geo.js";
import tripRoutes from "./routes/trips.js";
import { connectDb } from "./config/db.js";

dotenv.config();

// In database-disabled mode, reject writes immediately instead of buffering
// them for Mongoose's 10-second default.
mongoose.set("bufferCommands", false);

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "ai-trip-planner-server", time: new Date().toISOString() });
});

app.use("/api/geo", geoRoutes);
app.use("/api/trips", tripRoutes);

app.use((err, _req, res, _next) => {
  console.error("Server error:", err);
  const status = err.status || 500;
  res.status(status).json({ error: err.message || "Internal server error" });
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

async function start() {
  let dbReady = false;
  try {
    await connectDb();
    dbReady = true;
    console.log("MongoDB connected");
  } catch (err) {
    console.warn("MongoDB not available:", err.message, "- running without persistence");
  }
  app.listen(PORT, () => {
    console.log(`AI Trip Planner server running on http://localhost:${PORT} (db:${dbReady ? "connected" : "disabled"})`);
  });
}

start();

export default app;
