import { Router } from "express";
import { verifyJWT } from "../middlewares/auth";
import { upload, uploadToCloudinary } from "../middlewares/upload";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();
router.post("/", verifyJWT, upload.single("image"), asyncHandler(async (req: any, res: any) => {
  if (!req.file) return res.status(400).json({ success: false, message: "ছবি দিন" });
  const image = await uploadToCloudinary(req.file.buffer, "waste/uploads");
  res.status(201).json({ success: true, data: image });
}));
export default router;
