import { z } from "zod";
import { CollectionRequest } from "../models/CollectionRequest";
import { Notification } from "../models/Notification";
import { RecyclingCenter } from "../models/RecyclingCenter";
import { asyncHandler } from "../utils/asyncHandler";

const fail = (message: string, status = 400) =>
  Object.assign(new Error(message), { status });

const ownPaid = async (req: any) => {
  const doc: any = await CollectionRequest.findById(req.params.id);
  if (!doc) throw fail("Request not found", 404);
  if (doc.operatorId !== req.user.id) throw fail("Forbidden: এই request আপনার নয়", 403);
  if (doc.status !== "PAID") throw fail("Payment হওয়ার পরই recycling করা যাবে");
  return doc;
};

export const getRecyclingList = asyncHandler(async (req: any, res: any) => {
  const data = await CollectionRequest.find({
    operatorId: req.user.id,
    status: { $in: ["PAID", "COMPLETED"] },
  }).sort({ updatedAt: -1 });
  res.json({ success: true, data });
});

const itemZod = z.object({
  recyclableWeight: z.number().min(0, "Weight negative হতে পারবে না"),
  nonRecyclableWeight: z.number().min(0, "Weight negative হতে পারবে না"),
  recyclingCenter: z.string().optional(),
  processingNotes: z.string().optional(),
});

export const processItem = asyncHandler(async (req: any, res: any) => {
  const body = itemZod.parse(req.body);
  const doc = await ownPaid(req);
  if (body.recyclingCenter && !(await RecyclingCenter.exists({ name: body.recyclingCenter, isActive: true })))
    throw fail("Recycling center সক্রিয় নয়");
  const item = doc.items.id(req.params.itemId);
  if (!item) throw fail("Item not found", 404);

  const total = body.recyclableWeight + body.nonRecyclableWeight;
  if (Math.abs(total - item.actualWeight) > 0.01)
    throw fail(`দুটোর যোগফল ঠিক ${item.actualWeight} kg হতে হবে`);

  Object.assign(item, body, { processingStatus: "PROCESSED" });
  await doc.save();
  res.json({ success: true, data: doc });
});

export const completeRequest = asyncHandler(async (req: any, res: any) => {
  const doc = await ownPaid(req);
  if (doc.items.some((i: any) => i.processingStatus !== "PROCESSED"))
    throw fail("আগে সব item process করুন");

  doc.status = "COMPLETED";
  doc.timeline.push({ status: "COMPLETED", note: "Recycling processed" });
  await doc.save();

  await Notification.create({
    userId: doc.customerId,
    title: "Request completed",
    message: `${doc.requestNo}: recycling completed`,
    type: "COMPLETED",
    link: `/dashboard/requests/${doc._id}`,
  });
  res.json({ success: true, data: doc });
});