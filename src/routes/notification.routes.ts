import { Router } from "express";
import { verifyJWT } from "../middlewares/auth";
import { getMine, markRead, markAllRead } from "../controllers/notification.controller";

const router = Router();
router.use(verifyJWT);
router.get("/", getMine);
router.patch("/read-all", markAllRead);
router.patch("/:id/read", markRead);
export default router;