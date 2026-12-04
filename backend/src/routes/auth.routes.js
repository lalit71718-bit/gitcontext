import { Router } from "express";
import * as controller from "../controllers/auth.controller.js";
import { authLimiter } from "../middlewares/rateLimit.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { finishLoginSchema, providerSchema, refreshSchema } from "../validators/auth.validator.js";

const router = Router();
const provider = validate(providerSchema, "params");

router.post("/oauth/:provider/start", authLimiter, provider, controller.startLogin);
router.post("/oauth/:provider/finish", authLimiter, provider, validate(finishLoginSchema), controller.finishLogin);
router.post("/refresh", validate(refreshSchema), controller.refresh);
router.post("/logout", validate(refreshSchema), controller.logout);

export default router;
