import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";

export const createTask = async (req, res, next) => {
  const { title, subtasks, project_id, status, removalList } = req.body;

  if (!project_id) {
    return res.status(500).json({ message: "Project id cannot be null" });
  }

  try {
    const task_id = uuidv4();
    const created_at = new Date().toISOString();

    // Error checking
    if (title.trim().length < 1) {
      return res.status(500).json({ message: "All task titles must be at least 3 characters long" });
    }
    for (const subtask of subtasks || []) {
      if (subtask.text.trim().length < 1) {
        return res.status(500).json({ message: "All subtasks must be at least 3 characters long" });
      }
    }

    const { data: taskData, error: taskError } = await supabase
      .from("tasks")
      .insert([{ id: task_id, project_id, title, status, created_at }]);

    if (taskError) {
      console.error(taskError);
      return res.status(500).json({ message: "Error adding task" });
    }

    for (const subtask of subtasks || []) {      
      if (removalList.includes(subtask.subtask_id)) {
        continue;
      }
      const subtask_id = uuidv4();
      const { error: subtaskError } = await supabase
        .from("subtasks")
        .insert([{ id: subtask_id, text: subtask.text, task_id }]);

      if (subtaskError) {
        console.error(subtaskError);
        return res.status(500).json({ message: "Error adding subtask" });
      }
    }

    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding task" });
  }
};

export const readTasks = async (req, res) => {
  let project_id = req.body.project_id || req.activeProjectID;
  if (!project_id) return res.status(400).json({ message: "Project ID is required." });

  try {
    const { data: tasks, error: taskError } = await supabase
      .from("tasks")
      .select("*")
      .eq("project_id", project_id)
      .order("updated_at", { ascending: false });

    if (taskError) throw taskError;

    for (const task of tasks) {
      const { data: subtasks, error: subtaskError } = await supabase
        .from("subtasks")
        .select("*")
        .eq("task_id", task.id)
        .order("created_at", { ascending: true });

      if (subtaskError) throw subtaskError;

      task.subtasks = subtasks.map((subtask) => ({
        subtask_id: subtask.id,
        ...subtask,
      }));
    }

    return res.status(200).json({ message: "Tasks read successfully!", tasks });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error reading tasks" });
  }
};

export const updateTask = async (req, res, next) => {
  const { id, title, subtasks, status, project_id, removalList } = req.body;
  if (!project_id || !id) return res.status(400).json({ message: "Missing task ID or project ID" });

  try {
    const updated_at = new Date().toISOString();
    const { error: updateError } = await supabase.from("tasks").update({ title, status, updated_at }).eq("id", id);

    if (updateError) throw updateError;

    await updateSubtasks(id, subtasks, removalList);
    req.activeProjectID = project_id;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error updating task" });
  }
};

export const bulkUpdate = async (req, res, next) => {
  const { updates, project_id } = req.body;

  try {
    for (const task in updates) {
      const { error } = await supabase.from("tasks").update({ status: updates[task] }).eq("id", task);
      if (error) throw error;
    }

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
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) throw error;

    req.activeProjectID = project_id;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error deleting task" });
  }
};

export const updateSubtasks = async (task_id, subtasks, removalList) => {
  const { data: existing, error: readError } = await supabase.from("subtasks").select("id").eq("task_id", task_id);

  if (readError) throw readError;

  //from database
  const existingIds = new Set(existing.map((st) => st.id));

  //loop the newcomers
  for (const subtask of subtasks || []) {
    //skip empty subtasks
    if (subtask.text.trim().length < 1) continue;
    //if subtask has an id and it exists in the database, update it
    if (subtask.id && existingIds.has(subtask.id)) {
      await supabase.from("subtasks").update({ text: subtask.text, completed: subtask.completed }).eq("id", subtask.id);
      existingIds.delete(subtask.id);
    }
    //if the subtask is a new one, insert it
    else {
      const new_id = uuidv4();
      await supabase.from("subtasks").insert([{ id: new_id, text: subtask.text, task_id }]);
    }
  }

  //remove subtasks that are in the removalList
  for (let i = 0; i < removalList.length; i++) {
    await supabase.from("subtasks").delete().eq("id", removalList[i]);
  }
};
