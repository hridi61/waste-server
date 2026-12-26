import { Router } from "express";
import categoryRoutes from "./category.routes";
import areaRoutes from "./area.routes";
import operatorRoutes from "./operator.routes";
import requestRoutes from "./request.routes";
import operatorRequestRoutes from "./operatorRequest.routes";
import paymentRoutes from "./payment.routes";
import recyclingRoutes from "./recycling.routes";
import statsRoutes from "./stats.routes";
import aiRoutes from "./ai.routes";

const router = Router();
router.use("/categories", categoryRoutes);
router.use("/areas", areaRoutes);
router.use("/operators", operatorRoutes);
router.use("/requests", requestRoutes);
router.use("/operator-requests", operatorRequestRoutes);
router.use("/payments", paymentRoutes);
router.use("/recycling", recyclingRoutes);
router.use("/stats", statsRoutes);
router.use("/ai", aiRoutes);

export default router;