import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import {
  getRecyclingList,
  processItem,
  completeRequest,
} from "../controllers/recycling.controller";

const router = Router();
router.use(verifyJWT, requireRole("operator"));

router.get("/", getRecyclingList);
router.patch("/:id/items/:itemId", processItem);
router.patch("/:id/complete", completeRequest);

export default router;