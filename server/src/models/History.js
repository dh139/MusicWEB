import mongoose from "mongoose";
import { trackSchema } from "./trackSchema.js";

const historySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    track: { type: trackSchema, required: true },
    playCount: { type: Number, default: 1 },
    lastPlayedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

historySchema.index({ user: 1, "track.id": 1 }, { unique: true });
historySchema.index({ user: 1, lastPlayedAt: -1 });

export default mongoose.model("History", historySchema);
