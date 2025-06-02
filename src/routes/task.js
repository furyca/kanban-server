import express from "express";
import { createTask, deleteTask, readTasks, updateTask, bulkUpdate } from "../controllers/taskController.js";

const router = express.Router();

router.post("/create_task", createTask, readTasks);
router.post("/read_tasks", readTasks); // post, because we are sending the project_id in the body
router.put("/update_task", updateTask, readTasks);
router.patch("/bulk_update_tasks", bulkUpdate, readTasks);
router.delete("/delete_task", deleteTask, readTasks);

export default router;
