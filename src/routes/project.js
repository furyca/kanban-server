import express from "express";
import { createProject, deleteProject, readProjects, updateProject } from "../controllers/projectController.js";

const router = express.Router();

router.post("/create_project", createProject);
router.post("/read_projects", readProjects);
router.put("/update_project", updateProject);
router.delete("/delete_project", deleteProject);

export default router;