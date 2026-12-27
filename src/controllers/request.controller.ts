import { z } from "zod";
import { Category } from "../models/Category";
import { Area } from "../models/Area";
import { User } from "../models/User";
import { Notification } from "../models/Notification";
import { CollectionRequest } from "../models/CollectionRequest";
import { asyncHandler } from "../utils/asyncHandler";
import { getPagination } from "../utils/pagination";

const fail = (message: string, status = 400) =>
  Object.assign(new Error(message), { status });

const createZod = z.object({
  items: z
    .array(
      z.object({
        categoryId: z.string().min(1),
        estimatedWeight: z.number().min(0.1, "Weight কমপক্ষে 0.1 kg"),
        description: z.string().optional(),
        imageUrl: z.string().url().startsWith("https://res.cloudinary.com/").optional(),
      })
    )
    .min(1, "কমপক্ষে একটি category বেছে নিন"),
  pickup: z.object({
    address: z.string().min(5, "Pickup address দিন"),
    areaId: z.string().min(1, "Area বেছে নিন"),
    preferredDate: z.string().min(1, "Pickup date দিন"),
    preferredSlot: z.string().min(1, "Time slot বেছে নিন"),
    instructions: z.string().optional(),
  }),
});

const genRequestNo = async () => {
  const d = new Date();
  const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const count = await CollectionRequest.countDocuments({
    requestNo: { $regex: `^WR-${day}` },
  });
  return `WR-${day}-${String(count + 1).padStart(4, "0")}`;
};

export const createRequest = asyncHandler(async (req: any, res: any) => {
  const body = createZod.parse(req.body);

  const date = new Date(body.pickup.preferredDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (isNaN(date.getTime()) || date < today)
    throw fail("Pickup date আজ বা ভবিষ্যতের হতে হবে");

  const area: any = await Area.findById(body.pickup.areaId);
  if (!area || !area.isActive) throw fail("Area সক্রিয় নয়");

  const items: any[] = [];
  let estimatedFee = 0;
  for (const it of body.items) {
    const cat: any = await Category.findById(it.categoryId);
    if (!cat || !cat.isActive) throw fail("একটি category সক্রিয় নয়");
    estimatedFee += cat.pricePerKg * it.estimatedWeight;
    items.push({
      categoryId: cat._id,
      categoryName: cat.name,
      unitPrice: cat.pricePerKg, // DB থেকে, frontend থেকে নয়
      estimatedWeight: it.estimatedWeight,
      description: it.description,
      image: it.imageUrl ? { url: it.imageUrl } : undefined,
    });
  }

  const me: any = await User.findById(req.user.id).lean();
  const requestNo = await genRequestNo();

  const doc = await CollectionRequest.create({
    requestNo,
    customerId: req.user.id,
    customerName: me?.name,
    customerEmail: me?.email,
    customerPhone: me?.phone,
    items,
    pickup: {
      address: body.pickup.address,
      areaId: area._id,
      areaName: area.name,
      city: area.city,
      preferredDate: date,
      preferredSlot: body.pickup.preferredSlot,
      instructions: body.pickup.instructions,
    },
    estimatedFee,
    status: "REQUESTED",
    paymentStatus: "UNPAID",
    timeline: [{ status: "REQUESTED", note: "Request submitted" }],
  });

  const admins: any[] = await User.find({ role: "admin" }).lean();
  await Notification.insertMany(
    admins.map((a) => ({
      userId: String(a._id),
      title: "New collection request",
      message: `${requestNo} submitted`,
      type: "REQUESTED",
      link: "/admin/requests",
    }))
  );

  res.status(201).json({ success: true, data: doc });
});

export const getMyRequests = asyncHandler(async (req: any, res: any) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter: any = { customerId: req.user.id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search)
    filter.requestNo = { $regex: req.query.search, $options: "i" };
  const sort: any = req.query.sort === "oldest" ? { createdAt: 1 } : { createdAt: -1 };

  const [data, total] = await Promise.all([
    CollectionRequest.find(filter).sort(sort).skip(skip).limit(limit),
    CollectionRequest.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const getRequest = asyncHandler(async (req: any, res: any) => {
  const doc: any = await CollectionRequest.findById(req.params.id);
  if (!doc) throw fail("Request not found", 404);

  const { id, role } = req.user;
  const allowed =
    role === "admin" ||
    (role === "customer" && doc.customerId === id) ||
    (role === "operator" && doc.operatorId === id);
  if (!allowed) throw fail("Forbidden: এই request আপনার নয়", 403);

  res.json({ success: true, data: doc });
});

export const cancelRequest = asyncHandler(async (req: any, res: any) => {
  const doc: any = await CollectionRequest.findById(req.params.id);
  if (!doc) throw fail("Request not found", 404);
  if (doc.customerId !== req.user.id) throw fail("Forbidden", 403);

  if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(doc.status))
    throw fail("Collection শুরু হয়ে গেছে, cancel করা যাবে না");

  doc.status = "CANCELLED";
  doc.timeline.push({ status: "CANCELLED", note: "Cancelled by customer" });
  await doc.save();

  if (doc.operatorId)
    await Notification.create({
      userId: doc.operatorId,
      title: "Request cancelled",
      message: `${doc.requestNo} was cancelled by the customer`,
      type: "CANCELLED",
      link: "/operator/requests",
    });

  res.json({ success: true, data: doc });
});