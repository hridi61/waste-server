import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import { upload } from "../middlewares/upload";
import {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/category.controller";

const router = Router();
router.get("/", getCategories);
router.get("/:id", getCategory);
router.post("/", verifyJWT, requireRole("admin"), upload.single("image"), createCategory);
router.patch("/:id", verifyJWT, requireRole("admin"), upload.single("image"), updateCategory);
router.delete("/:id", verifyJWT, requireRole("admin"), deleteCategory);
export default router;