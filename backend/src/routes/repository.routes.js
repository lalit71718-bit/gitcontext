import { Router } from "express";
import * as controller from "../controllers/repository.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { explainLimiter } from "../middlewares/rateLimit.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  commitParamSchema, explainSchema, fileQuerySchema, idParamSchema, importSchema, pageSchema, pullParamSchema,
} from "../validators/repository.validator.js";

const router = Router();
router.use(requireAuth);

const byId = validate(idParamSchema, "params");
const paged = validate(pageSchema, "query");

router.get("/", controller.list);
router.post("/", validate(importSchema), controller.importOne);
router.get("/:id", byId, controller.getOne);
router.delete("/:id", byId, controller.remove);
router.post("/:id/index", byId, controller.startIndexing);
router.get("/:id/analysis", byId, controller.getAnalysis);
router.get("/:id/stack", byId, controller.getStack);
router.post("/:id/explain", explainLimiter, byId, validate(explainSchema), controller.explain);
router.get("/:id/files", byId, controller.listFiles);
router.get("/:id/content", byId, validate(fileQuerySchema, "query"), controller.getFileContent);
router.get("/:id/readme", byId, controller.getReadme);
router.get("/:id/commits", byId, paged, controller.getCommits);
router.get("/:id/commits/:sha", validate(commitParamSchema, "params"), controller.getCommit);
router.get("/:id/pulls", byId, paged, controller.getPulls);
router.get("/:id/pulls/:number", validate(pullParamSchema, "params"), controller.getPull);

export default router;
