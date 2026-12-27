import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import {
  getRecyclingList,
  processItem,
  completeRequest,
} from "../controllers/recycling.controller";

import { RecyclingCenter } from "../models/RecyclingCenter";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();
router.use(verifyJWT, requireRole("operator"));

router.get("/", getRecyclingList);
router.get("/centers", asyncHandler(async (_req: any, res: any) => {
  if ((await RecyclingCenter.countDocuments()) === 0) {
    await RecyclingCenter.insertMany([
      { name: "Green Recycling Hub", location: "Uttara, Dhaka" },
      { name: "Eco Process Center", location: "Mirpur, Dhaka" },
      { name: "Chattogram Recycle Point", location: "Agrabad, Chattogram" },
    ]);
  }
  res.json({ success: true, data: await RecyclingCenter.find({ isActive: true }) });
}));
router.patch("/:id/items/:itemId", processItem);
router.patch("/:id/complete", completeRequest);

export default router;