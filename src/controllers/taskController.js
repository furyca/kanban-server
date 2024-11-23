import pool from "../config/db.js";
import { v4 as uuidv4 } from "uuid";

export const createTask = async (req, res, next) => {
  const { title, description, project_id, status } = req.body;

  if (!project_id) {
    return res.status(500).json({ message: "Project id cannot be null" });
  }

  try {
    const id = uuidv4();
    const created_at = new Date().toISOString();

    await pool.query(
      "INSERT INTO tasks (id, project_id, title, description, status, created_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
      [id, project_id, title, description, status, created_at]
    );
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding task" });
  }
};

export const readTasks = async (req, res) => {
  let project_id = req.body.project_id;

  if (!project_id) {
    project_id = req.activeProjectID;
  }

  try {
    const response = await pool.query("SELECT * FROM tasks WHERE project_id=$1", [project_id]);

    return res.status(200).json({
      message: "Tasks read successfully!",
      tasks: response.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error reading tasks" });
  }
};

export const updateTask = async (req, res, next) => {
  const { id, title, description, status, project_id } = req.body;

  if (!project_id || !id) {
    return;
  }

  try {
    await pool.query("UPDATE tasks SET title=$1, description=$2, status=$3 WHERE id=$4 RETURNING *", [
      title,
      description,
      status,
      id,
    ]);
    req.activeProjectID = project_id;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error updating task" });
  }
};

export const deleteTask = async (req, res, next) => {
  const { id, project_id } = req.body;

  try {
    await pool.query("DELETE FROM tasks WHERE id=$1", [id]);
    req.activeProjectID = project_id;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error deleting task" });
  }
};
