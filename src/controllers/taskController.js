import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";

export const createTask = async (req, res, next) => {
  const { title, subtasks, project_id, statusID, toDelete } = req.body;

  if (!project_id) {
    return res.status(500).json({ message: "Project id cannot be null" });
  }
  if (title.trim().length < 1) {
    return res.status(500).json({ message: "All task titles must be at least 3 characters long" });
  }

  try {
    const task_id = uuidv4();
    const created_at = new Date().toISOString();

    const { data: taskData, error: taskError } = await supabase
      .from("tasks")
      .insert([{ id: task_id, project_id, title, statusID, created_at }])
      .select()
      .single();

    if (taskError) {
      console.error(taskError);
      return res.status(500).json({ message: "Error adding task" });
    }

    if (subtasks && subtasks.length > 0) {
      for (const subtask of subtasks) {
        if (toDelete?.includes(subtask.subtask_id) || subtask.text.trim().length < 1) {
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
    }

    const tasks = await readTasks(project_id);

    return res.status(201).json({ message: "Task added successfully", tasks });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Error adding task" });
  }
};

export const readProjectTasks = async (req, res) => {
  const project_id = req.body.project_id;
  if (!project_id) return res.status(400).json({ message: "No project id found" });

  const tasks = await readTasks(project_id);

  if (tasks) {
    return res.status(200).json({ message: "Tasks read successfully!", tasks });
  } else {
    return res.status(500).json({ message: "Error reading tasks" });
  }
};

export const readTasks = async (project_id) => {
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

      task.subtasks = subtasks;
    }

    return tasks;
  } catch (err) {
    console.error(err);
    return null;
  }
};

export const updateTask = async (req, res) => {
  const { id, title, statusID, project_id, toDelete, toUpdate, toAdd } = req.body;
  if (!project_id || !id) return res.status(400).json({ message: "Missing task ID or project ID" });

  try {
    const updated_at = new Date().toISOString();
    const { error: updateError } = await supabase.from("tasks").update({ title, statusID, updated_at }).eq("id", id);

    if (updateError) throw updateError;

    await updateSubtasks(id, toDelete, toUpdate, toAdd);

    const tasks = await readTasks(project_id);

    return res.status(200).json({ message: "Task updated successfully", tasks });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Error updating task" });
  }
};

export const bulkUpdate = async (req, res, next) => {
  const { updates, project_id } = req.body;

  try {
    for (const task in updates) {
      const { error } = await supabase.from("tasks").update({ statusID: updates[task] }).eq("id", task);
      if (error) throw error;
    }

    req.activeProjectID = project_id;
    return res.status(200).json({ message: "Tasks updated successfully" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Error updating task" });
  }
};

export const deleteTask = async (req, res, next) => {
  const { id, project_id } = req.body;

  try {
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) throw error;

    req.activeProjectID = project_id;
    return res.status(200).json({
      message: "Task deleted successfully",
      deletedTaskID: id,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Error deleting task" });
  }
};

export const updateSubtasks = async (task_id, toDelete, toUpdate, toAdd) => {
  if (toDelete && toDelete.length > 0) {
    for (let i = 0; i < toDelete.length; i++) {
      await supabase.from("subtasks").delete().eq("id", toDelete[i]);
    }
  }
  if (toAdd && toAdd.length > 0) {
    for (let i = 0; i < toAdd.length; i++) {
      await supabase
        .from("subtasks")
        .insert([{ id: toAdd[i].id, text: toAdd[i].text, task_id, completed: toAdd[i].completed }]);
    }
  }
  if (toUpdate && toUpdate.length > 0) {
    for (let i = 0; i < toUpdate.length; i++) {
      await supabase
        .from("subtasks")
        .update({ text: toUpdate[i].text, completed: toUpdate[i].completed })
        .eq("id", toUpdate[i].id);
    }
  }
};
