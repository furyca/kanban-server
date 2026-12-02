import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";
import {
  HttpError,
  assertProjectOwner,
  assertStatusesInProject,
  assertTaskOwner,
  isNonEmptyString,
  sendError,
} from "../utils/ownership.js";

export const createTask = async (req, res) => {
  const { title, subtasks, project_id, statusID, toDelete } = req.body;

  try {
    if (!project_id) throw new HttpError(400, "Project id cannot be null");
    if (!isNonEmptyString(title)) throw new HttpError(400, "Task title cannot be empty");

    await assertProjectOwner(project_id, req.user.id);
    await assertStatusesInProject([statusID], project_id);

    const task_id = uuidv4();
    const created_at = new Date().toISOString();

    const { error: taskError } = await supabase
      .from("tasks")
      .insert([{ id: task_id, project_id, title, statusID, created_at }]);

    if (taskError) throw taskError;

    const subtaskRows = (subtasks || [])
      .filter((s) => !toDelete?.includes(s.subtask_id) && isNonEmptyString(s.text))
      .map((s) => ({ id: uuidv4(), text: s.text, task_id }));

    if (subtaskRows.length) {
      const { error: subtaskError } = await supabase.from("subtasks").insert(subtaskRows);
      if (subtaskError) throw subtaskError;
    }

    const tasks = await readTasks(project_id);

    return res.status(201).json({ message: "Task added successfully", tasks });
  } catch (err) {
    return sendError(res, err, "Error adding task");
  }
};

export const readProjectTasks = async (req, res) => {
  const project_id = req.body.project_id;

  try {
    if (!project_id) throw new HttpError(400, "No project id found");
    await assertProjectOwner(project_id, req.user.id);

    const tasks = await readTasks(project_id);
    return res.status(200).json({ message: "Tasks read successfully!", tasks });
  } catch (err) {
    return sendError(res, err, "Error reading tasks");
  }
};

/**
 * Returns all tasks of a project with their subtasks (two queries in total).
 * Callers are responsible for checking ownership; throws on DB errors.
 */
export const readTasks = async (project_id) => {
  if (!project_id) throw new HttpError(400, "Project ID is required");

  const { data: tasks, error: taskError } = await supabase
    .from("tasks")
    .select("*")
    .eq("project_id", project_id)
    .order("updated_at", { ascending: false });

  if (taskError) throw taskError;
  if (tasks.length === 0) return tasks;

  const { data: subtasks, error: subtaskError } = await supabase
    .from("subtasks")
    .select("*")
    .in(
      "task_id",
      tasks.map((t) => t.id),
    )
    .order("created_at", { ascending: true });

  if (subtaskError) throw subtaskError;

  const byTask = Object.fromEntries(tasks.map((t) => [t.id, []]));
  for (const subtask of subtasks) byTask[subtask.task_id].push(subtask);
  for (const task of tasks) task.subtasks = byTask[task.id];

  return tasks;
};

export const updateTask = async (req, res) => {
  const { id, title, statusID, project_id, toDelete, toUpdate, toAdd } = req.body;

  try {
    if (!project_id || !id) throw new HttpError(400, "Missing task ID or project ID");
    if (title !== undefined && !isNonEmptyString(title)) throw new HttpError(400, "Task title cannot be empty");

    const taskProjectId = await assertTaskOwner(id, req.user.id);
    if (taskProjectId !== project_id) throw new HttpError(400, "Task does not belong to this project");
    await assertStatusesInProject([statusID], project_id);

    const updated_at = new Date().toISOString();
    const { error: updateError } = await supabase
      .from("tasks")
      .update({ title, statusID, updated_at })
      .eq("id", id)
      .eq("project_id", project_id);

    if (updateError) throw updateError;

    await updateSubtasks(id, toDelete, toUpdate, toAdd);

    const tasks = await readTasks(project_id);

    return res.status(200).json({ message: "Task updated successfully", tasks });
  } catch (err) {
    return sendError(res, err, "Error updating task");
  }
};

export const bulkUpdate = async (req, res) => {
  const { updates, project_id } = req.body;

  try {
    if (!updates || typeof updates !== "object") throw new HttpError(400, "Updates are required");

    await assertProjectOwner(project_id, req.user.id);
    await assertStatusesInProject(Object.values(updates), project_id);

    for (const [taskId, statusID] of Object.entries(updates)) {
      // Scoping by project_id ensures tasks of other projects are never touched.
      const { error } = await supabase
        .from("tasks")
        .update({ statusID })
        .eq("id", taskId)
        .eq("project_id", project_id);
      if (error) throw error;
    }

    return res.status(200).json({ message: "Tasks updated successfully" });
  } catch (err) {
    return sendError(res, err, "Error updating task");
  }
};

export const deleteTask = async (req, res) => {
  const { id } = req.body;

  try {
    const project_id = await assertTaskOwner(id, req.user.id);

    const { error } = await supabase.from("tasks").delete().eq("id", id).eq("project_id", project_id);
    if (error) throw error;

    return res.status(200).json({
      message: "Task deleted successfully",
      deletedTaskID: id,
    });
  } catch (err) {
    return sendError(res, err, "Error deleting task");
  }
};

/**
 * Applies subtask changes. Every query is scoped by task_id so subtasks of
 * other tasks can't be modified. The caller must verify task ownership.
 */
export const updateSubtasks = async (task_id, toDelete, toUpdate, toAdd) => {
  if (toDelete?.length) {
    const { error } = await supabase.from("subtasks").delete().eq("task_id", task_id).in("id", toDelete);
    if (error) throw error;
  }

  const rowsToAdd = (toAdd || []).filter((s) => isNonEmptyString(s.text));
  if (rowsToAdd.length) {
    const { error } = await supabase
      .from("subtasks")
      .insert(rowsToAdd.map((s) => ({ id: s.id, text: s.text, task_id, completed: s.completed })));
    if (error) throw error;
  }

  for (const subtask of toUpdate || []) {
    const { error } = await supabase
      .from("subtasks")
      .update({ text: subtask.text, completed: subtask.completed })
      .eq("id", subtask.id)
      .eq("task_id", task_id);
    if (error) throw error;
  }
};
