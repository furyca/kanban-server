import express from "express";
import { createTask, deleteTask, readTasks, updateTask, bulkUpdate, readProjectTasks } from "../controllers/taskController.js";

const router = express.Router();

router.post("/create_task", createTask);
//router.post("/read_tasks", readTasks);
router.post("/read_project_tasks", readProjectTasks);
router.put("/update_task", updateTask);
router.patch("/bulk_update_tasks", bulkUpdate);
router.delete("/delete_task", deleteTask);

export default router;
