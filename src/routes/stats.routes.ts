import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { CollectionRequest } from "../models/CollectionRequest";
import { Payment } from "../models/Payment";
import { User } from "../models/User";

const router = Router();
const month = (field: string) => ({ $dateToString: { format: "%Y-%m", date: field } });

router.get("/admin", verifyJWT, requireRole("admin"), asyncHandler(async (_req: any, res: any) => {
  const [customers, operators, status, monthly, revenue, categories, areas, centers] =
    await Promise.all([
      User.countDocuments({ role: "customer" }),
      User.countDocuments({ role: "operator" }),
      CollectionRequest.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      CollectionRequest.aggregate([
        { $group: { _id: month("$createdAt"), count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Payment.aggregate([
        { $match: { status: "PAID" } },
        { $group: { _id: month("$paidAt"), amount: { $sum: "$amount" } } },
        { $sort: { _id: 1 } },
      ]),
      CollectionRequest.aggregate([
        { $unwind: "$items" },
        { $match: { "items.actualWeight": { $ne: null } } },
        { $group: {
          _id: "$items.categoryName",
          collected: { $sum: "$items.actualWeight" },
          recycled: { $sum: "$items.recyclableWeight" },
          nonRecycled: { $sum: "$items.nonRecyclableWeight" },
        } },
      ]),
      CollectionRequest.aggregate([{ $group: { _id: "$pickup.areaName", count: { $sum: 1 } } }]),
      CollectionRequest.aggregate([
        { $unwind: "$items" },
        { $match: { "items.processingStatus": "PROCESSED" } },
        { $group: {
          _id: { $ifNull: ["$items.recyclingCenter", "Not specified"] },
          recycled: { $sum: "$items.recyclableWeight" },
        } },
      ]),
    ]);

  res.json({
    success: true,
    data: { customers, operators, status, monthly, revenue, categories, areas, centers },
  });
}));

export default router;