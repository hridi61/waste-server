import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import { upload } from "../middlewares/upload";
import {
  getAssigned,
  schedulePickup,
  recordCollection,
} from "../controllers/operatorRequest.controller";

const router = Router();
router.use(verifyJWT, requireRole("operator"));
router.get("/", getAssigned);
router.patch("/:id/schedule", schedulePickup);
router.patch("/:id/collect", upload.single("proof"), recordCollection);
export default router;