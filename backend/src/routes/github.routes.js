import { Router } from "express";
import * as controller from "../controllers/github.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { connectGithubSchema, pageSchema } from "../validators/repository.validator.js";

const router = Router();

// GitHub calls this one, so it is protected by a signature instead of a login
router.post("/webhook", controller.webhook);

router.get("/auth-url", requireAuth, controller.getAuthUrl);
router.post("/connect", requireAuth, validate(connectGithubSchema), controller.connect);
router.delete("/connect", requireAuth, controller.disconnect);
router.get("/repositories", requireAuth, validate(pageSchema, "query"), controller.listRepositories);

export default router;
