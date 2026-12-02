import mongoose from "mongoose";
import { trackSchema } from "./trackSchema.js";

const playlistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: "", maxlength: 300 },
    tracks: { type: [trackSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model("Playlist", playlistSchema);
