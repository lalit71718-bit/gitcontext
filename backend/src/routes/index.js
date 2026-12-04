import { Router } from "express";
import authRoutes from "./auth.routes.js";
import chatRoutes from "./chat.routes.js";
import githubRoutes from "./github.routes.js";
import repositoryRoutes from "./repository.routes.js";
import userRoutes from "./user.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/github", githubRoutes);
router.use("/repositories", repositoryRoutes);
router.use("/conversations", chatRoutes);

export default router;
