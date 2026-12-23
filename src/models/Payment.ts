import { Schema, model } from "mongoose";

const paymentSchema = new Schema(
  {
    requestId: { type: Schema.Types.ObjectId, ref: "CollectionRequest", required: true },
    requestNo: String,
    customerId: { type: String, required: true, index: true },
    sessionId: { type: String, required: true, unique: true },
    transactionId: { type: String, unique: true, sparse: true },
    amount: { type: Number, required: true },
    method: { type: String, default: "stripe" },
    status: { type: String, enum: ["PENDING", "PAID", "FAILED"], default: "PENDING" },
    paidAt: Date,
  },
  { timestamps: true }
);

export const Payment = model("Payment", paymentSchema);