import express from "express";
import { createProject, deleteProject, readProjects, updateProject } from "../controllers/projectController.js";

const router = express.Router();

router.post("/create_project", createProject, readProjects);
router.get("/read_projects", readProjects);
router.put("/update_project", updateProject, readProjects);
router.delete("/delete_project", deleteProject, readProjects);

export default router;