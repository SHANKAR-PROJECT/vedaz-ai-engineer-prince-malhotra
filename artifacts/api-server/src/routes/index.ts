import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dashboardRouter from "./dashboard";
import checkerRouter from "./checker";
import generatorRouter from "./generator";
import testerRouter from "./tester";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(checkerRouter);
router.use(generatorRouter);
router.use(testerRouter);

export default router;
