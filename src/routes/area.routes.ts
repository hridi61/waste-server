import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import {
  getAreas,
  createArea,
  updateArea,
  deleteArea,
} from "../controllers/area.controller";

const router = Router();
router.get("/", getAreas);
router.post("/", verifyJWT, requireRole("admin"), createArea);
router.patch("/:id", verifyJWT, requireRole("admin"), updateArea);
router.delete("/:id", verifyJWT, requireRole("admin"), deleteArea);
export default router;