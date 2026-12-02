import mongoose from "mongoose";

export async function connectDB() {
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/rasa";
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  console.log(`[db] connected → ${uri.replace(/\/\/.*@/, "//***@")}`);
  return mongoose.connection;
}

export const dbReady = () => mongoose.connection.readyState === 1;
