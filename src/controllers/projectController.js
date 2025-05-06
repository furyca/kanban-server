import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";

export const createProject = async (req, res, next) => {
  const { title, description, status } = req.body;
  const user_id = req.cookies.userID;

  try {
    const id = uuidv4();
    const created_at = new Date().toISOString();

    if (title.trim().length < 1) {
      return res.status(500).json({ message: "Project title must be at least 3 characters long" });
    }

    for (const state of status || []) {
      if (state.text.trim().length < 1) {
        return res.status(500).json({ message: "All status must be at least 3 characters long" });
      }
    }

    const { error: projectError } = await supabase
      .from("projects")
      .insert([{ id, user_id, title, description, created_at }]);

    if (projectError) throw projectError;

    for (const state of status || []) {
      const { error: statusError } = await supabase
        .from("status")
        .insert([{ id: state.id, text: state.text, project_id: id }]);
      if (statusError) throw statusError;
    }

    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding project" });
  }
};

export const readProjects = async (req, res) => {
  const user_id = req.cookies.userID;

  try {
    const { data: projects, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("user_id", user_id)
      .order("created_at", { ascending: false });

    if (projectError) throw projectError;

    for (let project of projects) {
      const { data: statuses, error: statusError } = await supabase
        .from("status")
        .select("*")
        .eq("project_id", project.id);

      if (statusError) throw statusError;
      project.status = statuses;
    }

    return res.status(200).json({
      message: "Projects read successfully!",
      projects,
      selectedProjectID: req.selectedProjectID,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error reading projects" });
  }
};

export const updateProject = async (req, res, next) => {
  const { id, title, description, status } = req.body;

  try {
    const { data: existingStatuses, error: existingStatusError } = await supabase
      .from("status")
      .select("*")
      .eq("project_id", id);

    if (existingStatusError) throw existingStatusError;

    for (const existingStatus of existingStatuses) {
      if (!status.find((s) => s.id === existingStatus.id)) {
        const { error } = await supabase.from("status").delete().eq("id", existingStatus.id);
        if (error) throw error;
      }
    }

    for (const state of status || []) {
      if (existingStatuses.find((s) => s.id === state.id)) {
        const { error } = await supabase.from("status").update({ text: state.text }).eq("id", state.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("status").insert([{ id: state.id, text: state.text, project_id: id }]);
        if (error) throw error;
      }
    }

    const { error: updateError } = await supabase.from("projects").update({ title, description }).eq("id", id);

    if (updateError) throw updateError;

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
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) throw error;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error deleting project" });
  }
};