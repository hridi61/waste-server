import { ObjectId } from "mongodb";
import mongoose from "mongoose";
import { z } from "zod";
import { User } from "../models/User";
import { CollectionRequest } from "../models/CollectionRequest";
import { asyncHandler } from "../utils/asyncHandler";
import { getPagination } from "../utils/pagination";

const fail = (message: string, status = 400) =>
  Object.assign(new Error(message), { status });

const updateZod = z.object({
  name: z.string().min(2, "Name দিতে হবে"),
  phone: z.string().regex(/^(?:\+?88)?01[3-9]\d{8}$/, "সঠিক ফোন নম্বর দাও"),
  isActive: z.boolean(),
});

export const getOperators = asyncHandler(async (req: any, res: any) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter: any = { role: "operator" };
  if (req.query.status === "active") filter.isActive = { $ne: false };
  if (req.query.status === "inactive") filter.isActive = false;
  if (req.query.search)
    filter.$or = [
      { name: { $regex: req.query.search, $options: "i" } },
      { email: { $regex: req.query.search, $options: "i" } },
    ];

  const [data, total] = await Promise.all([
    User.find(filter).sort((req.query.sort === "name" ? { name: 1 } : { createdAt: -1 }) as any).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const getOperator = asyncHandler(async (req: any, res: any) => {
  const op: any = await User.findOne({ _id: req.params.id, role: "operator" }).lean();
  if (!op) throw fail("Operator not found", 404);
  const requests = await CollectionRequest.find({ operatorId: String(op._id) })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  res.json({ success: true, data: { operator: op, requests } });
});

export const updateOperator = asyncHandler(async (req: any, res: any) => {
  const body = updateZod.parse(req.body);
  const op: any = await User.findOneAndUpdate(
    { _id: req.params.id, role: "operator" },
    { $set: body },
    { new: true }
  ).lean();
  if (!op) throw fail("Operator not found", 404);
  res.json({ success: true, data: op });
});

export const deleteOperator = asyncHandler(async (req: any, res: any) => {
  const op: any = await User.findOne({ _id: req.params.id, role: "operator" });
  if (!op) throw fail("Operator not found", 404);

  const used = await CollectionRequest.exists({ operatorId: String(op._id) });
  if (used) {
    await User.updateOne({ _id: op._id }, { $set: { isActive: false } });
    return res.json({
      success: true,
      message: "Operator-এর collection record আছে, তাই deactivate করা হয়েছে",
    });
  }

  const db = mongoose.connection.db!;
  await db.collection("account").deleteMany({ userId: String(op._id) });
  await db.collection("session").deleteMany({ userId: String(op._id) });
  await User.deleteOne({ _id: op._id });
  res.json({ success: true, message: "Operator deleted" });
});