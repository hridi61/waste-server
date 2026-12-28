import { z } from "zod";
import { CollectionRequest } from "../models/CollectionRequest";
import { Notification } from "../models/Notification";
import { User } from "../models/User";
import { asyncHandler } from "../utils/asyncHandler";
import { getPagination } from "../utils/pagination";

const fail = (message: string, status = 400) =>
  Object.assign(new Error(message), { status });

export const getAllRequests = asyncHandler(async (req: any, res: any) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter: any = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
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

const approveZod = z.object({ operatorId: z.string().min(1, "Operator বেছে নিন") });

export const approveRequest = asyncHandler(async (req: any, res: any) => {
  const { operatorId } = approveZod.parse(req.body);
  const doc: any = await CollectionRequest.findById(req.params.id);
  if (!doc) throw fail("Request not found", 404);

  if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(doc.status))
    throw fail("এই অবস্থায় approve/reassign করা যাবে না");

  const op: any = await User.findOne({ _id: operatorId, role: "operator" }).lean();
  if (!op || op.isActive === false) throw fail("Operator সক্রিয় নয়");

  const isReassign = doc.status !== "REQUESTED";
  doc.operatorId = String(op._id);
  doc.operatorName = op.name;
  if (!isReassign) doc.status = "APPROVED";
  doc.timeline.push({
    status: doc.status,
    note: isReassign ? `Reassigned to ${op.name}` : `Approved, assigned to ${op.name}`,
  });
  await doc.save();

  await Notification.insertMany([
    {
      userId: doc.customerId,
      title: isReassign ? "Operator changed" : "Request approved",
      message: `${doc.requestNo} is assigned to ${op.name}`,
      type: "APPROVED",
      link: `/dashboard/requests/${doc._id}`,
    },
    {
      userId: String(op._id),
      title: "New assignment",
      message: `${doc.requestNo} assigned to you`,
      type: "ASSIGNED",
      link: `/operator/requests/${doc._id}`,
    },
  ]);

  res.json({ success: true, data: doc });
});

const rejectZod = z.object({ reason: z.string().min(5, "Rejection reason দিন (৫+ অক্ষর)") });

export const rejectRequest = asyncHandler(async (req: any, res: any) => {
  const { reason } = rejectZod.parse(req.body);
  const doc: any = await CollectionRequest.findById(req.params.id);
  if (!doc) throw fail("Request not found", 404);
  if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(doc.status))
    throw fail("Collection শুরু হয়ে গেছে, reject করা যাবে না");

  doc.status = "REJECTED";
  doc.rejectionReason = reason;
  doc.timeline.push({ status: "REJECTED", note: reason });
  await doc.save();

  await Notification.create({
    userId: doc.customerId,
    title: "Request rejected",
    message: `${doc.requestNo}: ${reason}`,
    type: "REJECTED",
    link: `/dashboard/requests/${doc._id}`,
  });

  res.json({ success: true, data: doc });
});
export const cancelByAdmin = asyncHandler(async (req: any, res: any) => {
  const doc: any = await CollectionRequest.findById(req.params.id);
  if (!doc) throw fail("Request not found", 404);
  if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(doc.status))
    throw fail("Collection শুরু হয়ে গেছে, cancel করা যাবে না");
  doc.status = "CANCELLED";
  doc.timeline.push({ status: "CANCELLED", note: "Cancelled by admin" });
  await doc.save();
  await Notification.create({
    userId: doc.customerId,
    title: "Request cancelled",
    message: doc.requestNo + " was cancelled by admin",
    type: "CANCELLED",
    link: "/dashboard/requests/" + doc._id,
  });
  res.json({ success: true, data: doc });
});
