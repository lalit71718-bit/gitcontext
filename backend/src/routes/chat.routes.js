import { Router } from "express";
import * as controller from "../controllers/chat.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { reviewLimiter } from "../middlewares/rateLimit.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createConversationSchema, messageSchema } from "../validators/chat.validator.js";
import { idParamSchema } from "../validators/repository.validator.js";

const router = Router();
router.use(requireAuth);

const byId = validate(idParamSchema, "params");

router.post("/", validate(createConversationSchema), controller.create);
router.get("/", controller.list);
router.get("/:id", byId, controller.getOne);
router.post("/:id/messages", byId, validate(messageSchema), controller.sendMessage);
router.post("/:id/review", reviewLimiter, byId, controller.review);
router.delete("/:id", byId, controller.remove);

export default router;
