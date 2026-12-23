import { z } from "zod";
import { Category } from "../models/Category";
import { CollectionRequest } from "../models/CollectionRequest";
import { asyncHandler } from "../utils/asyncHandler";
import { getPagination } from "../utils/pagination";
import { uploadToCloudinary, deleteFromCloudinary } from "../middlewares/upload";

const categoryZod = z.object({
  name: z.string().min(2, "Name is required"),
  description: z.string().min(10, "Description কমপক্ষে ১০ অক্ষর"),
  pricePerKg: z.number().min(0, "Price negative হতে পারবে না"),
  isActive: z.boolean(),
  examples: z.array(z.string()),
});

const parseBody = (b: any) =>
  categoryZod.parse({
    name: b.name,
    description: b.description,
    pricePerKg: Number(b.pricePerKg),
    isActive: b.isActive === "true" || b.isActive === true,
    examples: b.examples ? JSON.parse(b.examples) : [],
  });

const fail = (message: string, status = 400) =>
  Object.assign(new Error(message), { status });

export const getCategories = asyncHandler(async (req: any, res: any) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter: any = {};
  if (req.query.active === "true") filter.isActive = true;
  if (req.query.status === "active") filter.isActive = true;
  if (req.query.status === "inactive") filter.isActive = false;
  if (req.query.search) filter.name = { $regex: req.query.search, $options: "i" };

  const sortMap: any = {
    price_asc: { pricePerKg: 1 },
    price_desc: { pricePerKg: -1 },
    name: { name: 1 },
  };
  const sort = sortMap[req.query.sort] || { createdAt: -1 };

  const [data, total] = await Promise.all([
    Category.find(filter).sort(sort).skip(skip).limit(limit),
    Category.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const getCategory = asyncHandler(async (req: any, res: any) => {
  const cat = await Category.findById(req.params.id);
  if (!cat) throw fail("Category not found", 404);
  res.json({ success: true, data: cat });
});

export const createCategory = asyncHandler(async (req: any, res: any) => {
  const body = parseBody(req.body);
  if (!req.file) throw fail("Category image is required");
  const image = await uploadToCloudinary(req.file.buffer, "waste/categories");
  const cat = await Category.create({ ...body, image });
  res.status(201).json({ success: true, data: cat });
});

export const updateCategory = asyncHandler(async (req: any, res: any) => {
  const cat: any = await Category.findById(req.params.id);
  if (!cat) throw fail("Category not found", 404);
  const body = parseBody(req.body);
  if (req.file) {
    await deleteFromCloudinary(cat.image?.publicId);
    cat.image = await uploadToCloudinary(req.file.buffer, "waste/categories");
  }
  Object.assign(cat, body);
  await cat.save();
  res.json({ success: true, data: cat });
});

export const deleteCategory = asyncHandler(async (req: any, res: any) => {
  const cat: any = await Category.findById(req.params.id);
  if (!cat) throw fail("Category not found", 404);

  const used = await CollectionRequest.exists({ "items.categoryId": cat._id });
  if (used) {
    cat.isActive = false;
    await cat.save();
    return res.json({
      success: true,
      message: "Category আগে ব্যবহার হয়েছে, তাই delete না করে deactivate করা হয়েছে",
    });
  }
  await deleteFromCloudinary(cat.image?.publicId);
  await cat.deleteOne();
  res.json({ success: true, message: "Category deleted" });
});