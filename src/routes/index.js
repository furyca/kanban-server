import express from "express";
import authRoutes from "./auth.js";
import projectRoutes from "./project.js";
import taskRoutes from "./task.js";
import statusRoutes from "./status.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.use("/", authRoutes);

router.use(verifyToken);

router.use("/", projectRoutes);
router.use("/", taskRoutes);
router.use("/", statusRoutes);

export default router;
