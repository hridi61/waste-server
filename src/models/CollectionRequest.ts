import { Schema, model } from "mongoose";

const itemSchema = new Schema({
  categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
  categoryName: String,
  unitPrice: Number,
  estimatedWeight: Number,
  actualWeight: Number,
  recyclableWeight: Number,
  nonRecyclableWeight: Number,
  processingStatus: { type: String, enum: ["PENDING", "PROCESSED"], default: "PENDING" },
});

const requestSchema = new Schema(
  {
    requestNo: { type: String, unique: true, sparse: true },
    items: [itemSchema],
    status: { type: String, default: "REQUESTED" },
    paymentStatus: { type: String, default: "UNPAID" },
  },
  { timestamps: true, strict: false }
);
export const CollectionRequest = model("CollectionRequest", requestSchema);