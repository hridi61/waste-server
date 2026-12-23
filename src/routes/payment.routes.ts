import { Router } from "express";
import { verifyJWT, requireRole } from "../middlewares/auth";
import {
  createSession,
  verifyPayment,
  cancelPayment,
  myPayments,
} from "../controllers/payment.controller";

const router = Router();
router.use(verifyJWT, requireRole("customer"));

router.post("/create-session", createSession);
router.get("/mine", myPayments);
router.get("/verify/:sessionId", verifyPayment);
router.patch("/cancel/:requestId", cancelPayment);

export default router;