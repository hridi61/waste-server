import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import {
  createRequest,
  getMyRequests,
  getRequest,
  cancelRequest,
} from "../controllers/request.controller";
import {
  getAllRequests,
  approveRequest,
  rejectRequest,
  cancelByAdmin,
} from "../controllers/adminRequest.controller";

const router = Router();
router.use(verifyJWT);

router.post("/", requireRole("customer"), createRequest);
router.get("/mine", requireRole("customer"), getMyRequests);
router.get("/", requireRole("admin"), getAllRequests);
router.patch("/:id/cancel", requireRole("customer"), cancelRequest);
router.patch("/:id/approve", requireRole("admin"), approveRequest);
router.patch("/:id/reject", requireRole("admin"), rejectRequest);
router.patch("/:id/admin-cancel", requireRole("admin"), cancelByAdmin);
router.get("/:id", getRequest);

export default router;