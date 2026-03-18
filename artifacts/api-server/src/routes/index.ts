import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import agentsRouter from "./agents.js";
import customersRouter from "./customers.js";
import conversationsRouter from "./conversations.js";
import messagesRouter from "./messages.js";
import webhookRouter from "./webhook.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(agentsRouter);
router.use(customersRouter);
router.use(conversationsRouter);
router.use(messagesRouter);

export { webhookRouter };
export default router;
