import { Router } from "express";
import categoryRoutes from "./category.routes";
import areaRoutes from "./area.routes";
import operatorRoutes from "./operator.routes";
import requestRoutes from "./request.routes";

const router = Router();
router.use("/categories", categoryRoutes);
router.use("/areas", areaRoutes);
router.use("/operators", operatorRoutes);
router.use("/requests", requestRoutes);
export default router;