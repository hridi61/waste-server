import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import {
  createRequest,
  getMyRequests,
  getRequest,
  cancelRequest,
} from "../controllers/request.controller";

const router = Router();
router.use(verifyJWT);
router.post("/", requireRole("customer"), createRequest);
router.get("/mine", requireRole("customer"), getMyRequests);
router.patch("/:id/cancel", requireRole("customer"), cancelRequest);
router.get("/:id", getRequest);
export default router;