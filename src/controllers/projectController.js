import pool from "../config/db.js";
import { v4 as uuidv4 } from "uuid";

export const createProject = async (req, res, next) => {
  const { title, description, statuses } = req.body;

  try {
    const id = uuidv4();
    const created_at = new Date().toISOString();
    const user_id = req.session.userID;

    await pool.query(
      "INSERT INTO projects (id, user_id, title, description, created_at, statuses) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
      [id, user_id, title, description, created_at, statuses]
    );
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding project" });
  }
};

export const readProjects = async (req, res) => {
  try {
    const user_id = req.session.userID;

    const response = await pool.query("SELECT * FROM projects WHERE user_id=$1 ORDER BY created_at ASC", [user_id]);

    return res.status(200).json({
      message: "Projects read successfully!",
      projects: response.rows,
      selectedProjectID: req.selectedProjectID,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error reading projects" });
  }
};

export const updateProject = async (req, res, next) => {
  const { id, title, description, statuses } = req.body;

  try {
    await pool.query("UPDATE projects SET title=$1, description=$2, statuses=$3 WHERE id=$4 RETURNING *", [
      title,
      description,
      statuses,
      id,
    ]);
    req.selectedProjectID = id;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error updating project" });
  }
};

export const deleteProject = async (req, res, next) => {
  const { id } = req.body;

  try {
    await pool.query("DELETE FROM projects WHERE id=$1", [id]);
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error deleting project" });
  }
};
