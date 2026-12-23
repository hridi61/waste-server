import { Schema, model } from "mongoose";

const categorySchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true },
    image: { url: { type: String, required: true }, publicId: String },
    examples: [String],
    pricePerKg: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const Category = model("Category", categorySchema);