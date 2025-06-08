import express from "express";
import { createProject, deleteProject, readProjects, updateProject } from "../controllers/projectController.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.post("/create_project", verifyToken, createProject, readProjects);
router.get("/read_projects", verifyToken, readProjects);
router.put("/update_project", verifyToken, updateProject, readProjects);
router.delete("/delete_project", verifyToken, deleteProject, readProjects);

export default router;