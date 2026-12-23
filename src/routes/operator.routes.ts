import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import {
  getOperators, getOperator, updateOperator, deleteOperator,
} from "../controllers/operator.controller";

const router = Router();
router.use(verifyJWT, requireRole("admin"));
router.get("/", getOperators);
router.get("/:id", getOperator);
router.patch("/:id", updateOperator);
router.delete("/:id", deleteOperator);
export default router;