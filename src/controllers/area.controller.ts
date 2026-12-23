import { z } from "zod";
import { Area } from "../models/Area";
import { CollectionRequest } from "../models/CollectionRequest";
import { asyncHandler } from "../utils/asyncHandler";
import { getPagination } from "../utils/pagination";

const areaZod = z.object({
  name: z.string().min(2, "Area name দিতে হবে"),
  city: z.string().min(2, "City দিতে হবে"),
  description: z.string().optional().default(""),
  isActive: z.boolean().default(true),
});

const fail = (message: string, status = 400) =>
  Object.assign(new Error(message), { status });

export const getAreas = asyncHandler(async (req: any, res: any) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter: any = {};
  if (req.query.active === "true") filter.isActive = true;
  if (req.query.status === "active") filter.isActive = true;
  if (req.query.status === "inactive") filter.isActive = false;
  if (req.query.search)
    filter.$or = [
      { name: { $regex: req.query.search, $options: "i" } },
      { city: { $regex: req.query.search, $options: "i" } },
    ];

  const [data, total] = await Promise.all([
    Area.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Area.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const createArea = asyncHandler(async (req: any, res: any) => {
  const body = areaZod.parse(req.body);
  const area = await Area.create(body);
  res.status(201).json({ success: true, data: area });
});

export const updateArea = asyncHandler(async (req: any, res: any) => {
  const body = areaZod.parse(req.body);
  const area = await Area.findByIdAndUpdate(req.params.id, body, { new: true });
  if (!area) throw fail("Area not found", 404);
  res.json({ success: true, data: area });
});

export const deleteArea = asyncHandler(async (req: any, res: any) => {
  const area: any = await Area.findById(req.params.id);
  if (!area) throw fail("Area not found", 404);

  const used = await CollectionRequest.exists({ "pickup.areaId": area._id });
  if (used) {
    area.isActive = false;
    await area.save();
    return res.json({
      success: true,
      message: "Area আগে ব্যবহার হয়েছে, তাই deactivate করা হয়েছে",
    });
  }
  await area.deleteOne();
  res.json({ success: true, message: "Area deleted" });
});