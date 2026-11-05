import { Router, type IRouter } from "express";
import healthRouter from "./health";
import applianceCircleRouter from "./appliance-circle";
import authRouter from "./auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use(applianceCircleRouter);

export default router;
