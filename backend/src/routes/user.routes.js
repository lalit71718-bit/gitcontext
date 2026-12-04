import { Router } from "express";
import * as controller from "../controllers/user.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { updateProfileSchema } from "../validators/user.validator.js";

const router = Router();
router.use(requireAuth);

router.get("/me", controller.getMe);
router.patch("/me", validate(updateProfileSchema), controller.updateMe);

export default router;
