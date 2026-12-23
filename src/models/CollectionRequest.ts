import { Schema, model } from "mongoose";

const itemSchema = new Schema({
  categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
  categoryName: { type: String, required: true },
  unitPrice: { type: Number, required: true },
  estimatedWeight: { type: Number, required: true, min: 0.1 },
  description: String,
  image: { url: String, publicId: String },
  actualWeight: { type: Number, default: null },
  recyclableWeight: { type: Number, default: null },
  nonRecyclableWeight: { type: Number, default: null },
  recyclingCenter: String,
  processingNotes: String,
  processingStatus: { type: String, enum: ["PENDING", "PROCESSED"], default: "PENDING" },
});

const timelineSchema = new Schema(
  { status: String, note: String, at: { type: Date, default: Date.now } },
  { _id: false }
);

const requestSchema = new Schema(
  {
    requestNo: { type: String, unique: true, required: true },
    customerId: { type: String, required: true, index: true },
    customerName: String,
    customerEmail: String,
    customerPhone: String,
    operatorId: { type: String, default: null, index: true },
    operatorName: String,
    items: [itemSchema],
    pickup: {
      address: { type: String, required: true },
      areaId: { type: Schema.Types.ObjectId, ref: "Area", required: true },
      areaName: String,
      city: String,
      preferredDate: { type: Date, required: true },
      preferredSlot: { type: String, required: true },
      instructions: String,
    },
    schedule: { date: Date, slot: String },
    estimatedFee: { type: Number, required: true },
    finalFee: { type: Number, default: null },
    status: {
      type: String,
      enum: ["REQUESTED", "APPROVED", "REJECTED", "SCHEDULED", "COLLECTED",
             "AWAITING_PAYMENT", "PAID", "COMPLETED", "CANCELLED"],
      default: "REQUESTED",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PENDING", "PAID", "FAILED"],
      default: "UNPAID",
    },
    rejectionReason: String,
    collectionNotes: String,
    proofImage: { url: String, publicId: String },
    collectedAt: Date,
    timeline: [timelineSchema],
  },
  { timestamps: true }
);

export const CollectionRequest = model("CollectionRequest", requestSchema);