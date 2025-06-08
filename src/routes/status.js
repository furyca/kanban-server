import express from "express";
import { addStatus, removeStatus } from "../controllers/statusController.js";
import { readProjects } from "../controllers/projectController.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.post("/add_status", verifyToken, addStatus, readProjects);
router.delete("/remove_status", verifyToken, removeStatus, readProjects);

export default router;
