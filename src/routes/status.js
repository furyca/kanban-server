import express from "express";
import { addStatus, removeStatus } from "../controllers/statusController.js";
import { readProjects } from "../controllers/projectController.js";
import { getUser } from "../middleware/getUser.js";

const router = express.Router();

router.post("/add_status", addStatus, getUser, readProjects);
router.delete("/remove_status", removeStatus, getUser, readProjects);

export default router;
