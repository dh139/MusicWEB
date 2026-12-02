import mongoose from "mongoose";

export const trackSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: "" },
    artists: { type: [{ name: String, id: String }], default: [] },
    album: { type: String, default: null },
    albumId: { type: String, default: null },
    art: {
      small: String,
      medium: String,
      large: String,
    },
    duration: { type: String, default: "" },
    durationSeconds: { type: Number, default: 0 },
    year: { type: String, default: null },
    explicit: { type: Boolean, default: false },
  },
  { _id: false }
);
