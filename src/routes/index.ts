import { Router } from "express";
import categoryRoutes from "./category.routes";
import areaRoutes from "./area.routes";

const router = Router();
router.use("/categories", categoryRoutes);
router.use("/areas", areaRoutes);
export default router;