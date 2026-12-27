import { z } from "zod";
import { CollectionRequest } from "../models/CollectionRequest";
import { Notification } from "../models/Notification";
import { User } from "../models/User";
import { asyncHandler } from "../utils/asyncHandler";
import { getPagination } from "../utils/pagination";
import { uploadToCloudinary } from "../middlewares/upload";

const fail = (message: string, status = 400) =>
  Object.assign(new Error(message), { status });

const mine = async (req: any) => {
  const doc: any = await CollectionRequest.findById(req.params.id);
  if (!doc) throw fail("Request not found", 404);
  if (doc.operatorId !== req.user.id) throw fail("Forbidden: এই request আপনার নয়", 403);
  return doc;
};

export const getAssigned = asyncHandler(async (req: any, res: any) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter: any = { operatorId: req.user.id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search)
    filter.$or = [
      { requestNo: { $regex: req.query.search, $options: "i" } },
      { customerName: { $regex: req.query.search, $options: "i" } },
    ];
  const [data, total] = await Promise.all([
    CollectionRequest.find(filter).sort({ createdAt: req.query.sort === "oldest" ? 1 : -1 }).skip(skip).limit(limit),
    CollectionRequest.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const scheduleZod = z.object({
  date: z.string().min(1, "Pickup date দিন"),
  slot: z.string().min(1, "Time slot দিন"),
});

export const schedulePickup = asyncHandler(async (req: any, res: any) => {
  const body = scheduleZod.parse(req.body);
  const doc = await mine(req);
  if (!["APPROVED", "SCHEDULED"].includes(doc.status))
    throw fail("এই অবস্থায় schedule করা যাবে না");

  const date = new Date(body.date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (isNaN(date.getTime()) || date < today) throw fail("Date আজ বা ভবিষ্যতের হতে হবে");

  doc.schedule = { date, slot: body.slot };
  doc.status = "SCHEDULED";
  doc.timeline.push({ status: "SCHEDULED", note: `Pickup on ${body.date} (${body.slot})` });
  await doc.save();

  await Notification.create({
    userId: doc.customerId,
    title: "Pickup scheduled",
    message: `${doc.requestNo}: ${body.date}, ${body.slot}`,
    type: "SCHEDULED",
    link: `/dashboard/requests/${doc._id}`,
  });
  res.json({ success: true, data: doc });
});

export const recordCollection = asyncHandler(async (req: any, res: any) => {
  const doc = await mine(req);
  if (doc.status !== "SCHEDULED") throw fail("আগে pickup schedule করতে হবে");

  const weights = z
    .record(z.string(), z.number().min(0, "Weight negative হতে পারবে না"))
    .parse(JSON.parse(req.body.weights || "{}"));

  for (const it of doc.items) {
    const w = weights[String(it._id)];
    if (w === undefined || w <= 0)
      throw fail(`${it.categoryName}-এর actual weight দিন (০-এর বেশি)`);
    if (w > it.estimatedWeight * 10)
      throw fail(`${it.categoryName}-এর weight অস্বাভাবিক বেশি, আবার যাচাই করুন`);
  }

  let finalFee = 0;
  for (const it of doc.items) {
    const w = weights[String(it._id)];
    it.actualWeight = w;
    finalFee += w * it.unitPrice; // saved unit price, backend calculation
  }

  if (req.file) doc.proofImage = await uploadToCloudinary(req.file.buffer, "waste/proofs");
  doc.collectionNotes = req.body.notes || undefined;
  doc.collectedAt = new Date();
  doc.finalFee = Math.round(finalFee * 100) / 100;

  doc.timeline.push({ status: "COLLECTED", note: "Waste collected" });
  doc.status = "AWAITING_PAYMENT";
  doc.timeline.push({
    status: "AWAITING_PAYMENT",
    note: `Final fee ৳${doc.finalFee}`,
  });
  await doc.save();

  await Notification.insertMany([
    {
      userId: doc.customerId,
      title: "Waste collected",
      message: `${doc.requestNo} collected`,
      type: "COLLECTED",
      link: `/dashboard/requests/${doc._id}`,
    },
    {
      userId: doc.customerId,
      title: "Payment due",
      message: `${doc.requestNo}: pay ৳${doc.finalFee}`,
      type: "AWAITING_PAYMENT",
      link: `/dashboard/requests/${doc._id}`,
    },
  ]);
  res.json({ success: true, data: doc });
});