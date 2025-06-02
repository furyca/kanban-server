import express from "express";
import { createProject, deleteProject, readProjects, updateProject } from "../controllers/projectController.js";
import { getUser } from "../middleware/getUser.js";

const router = express.Router();

router.post("/create_project", getUser, createProject, readProjects);
router.get("/read_projects", getUser, readProjects);
router.put("/update_project", getUser, updateProject, readProjects);
router.delete("/delete_project", getUser, deleteProject, readProjects);

export default router;