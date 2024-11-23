import express from "express";
import { createTask, deleteTask, readTasks, updateTask } from "../controllers/taskController.js";

const router = express.Router();

router.post("/create_task", createTask, readTasks);
router.post("/read_tasks", readTasks);
router.put("/update_task", updateTask, readTasks);
router.delete("/delete_task", deleteTask, readTasks);

export default router;
