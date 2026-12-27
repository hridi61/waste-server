import { Schema, model } from "mongoose";

const centerSchema = new Schema({
  name: { type: String, required: true, unique: true },
  location: String,
  isActive: { type: Boolean, default: true },
});

export const RecyclingCenter = model("RecyclingCenter", centerSchema);
