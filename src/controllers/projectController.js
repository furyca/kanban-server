import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";

export const createProject = async (req, res, next) => {
  const { user_id, title, description, statuses } = req.body;

  try {
    const id = uuidv4();
    const created_at = new Date().toISOString();

    if (title.trim().length < 1) {
      return res.status(500).json({ message: "Project title must be at least 3 characters long" });
    }

    for (const state of statuses || []) {
      if (state.text.trim().length < 1) {
        return res.status(500).json({ message: "All status must be at least 3 characters long" });
      }
    }
    const { data: projectData, error: projectError } = await supabase
      .from("projects")
      .insert([{ id, user_id, title, description, created_at }])
      .select()
      .single();

    if (projectError) throw projectError;

    let createdStatuses = []

    for (const state of statuses || []) {
      const { data: insertedStatus, error: statusError } = await supabase
        .from("status")
        .insert([{ id: state.id, text: state.text, project_id: id }]).select().single();

      createdStatuses.push(insertedStatus)
      if (statusError) throw statusError;
    }

    const project = { ...projectData, statuses: createdStatuses }

    return res.status(200).json({
      message: "Project created successfully",
      project,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding project" });
  }
};

export const readProjects = async (req, res) => {
  const user_id = req.user.id;
  if (!user_id) res.status(403).json({ message: "No user id found" });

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
      project.statuses = statuses;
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
  const { projectID, title, description, statuses } = req.body;

  try {
    const { data: existingStatuses, error: existingStatusError } = await supabase
      .from("status")
      .select("*")
      .eq("project_id", projectID);

    if (existingStatusError) throw existingStatusError;

    for (const existingStatus of existingStatuses) {
      if (!statuses.find((s) => s.id === existingStatus.id)) {
        const { error } = await supabase.from("status").delete().eq("id", existingStatus.id);
        if (error) throw error;
      }
    }

    let updatedStatuses = statuses

    for (const state of statuses || []) {
      if (existingStatuses.find((s) => s.id === state.id)) {
        const { error } = await supabase.from("status").update({ text: state.text }).eq("id", state.id);
        if (error) throw error;
      } else {
        const { data: insertedStatus, error } = await supabase
          .from("status")
          .insert([{ id: state.id, text: state.text, project_id: projectID }]).select().single();

          updatedStatuses.push(insertedStatus)
        if (error) throw error;
      }
    }

    const { data: projectData, error: updateError } = await supabase
      .from("projects")
      .update({ title, description })
      .eq("id", projectID)
      .select()
      .single();

    if (updateError) throw updateError;

    const project = { ...projectData, statuses: updatedStatuses }

    return res.status(200).json({
      message: "Project updated successfully",
      project,
    });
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
    return res.status(200).json({
      message: "Project deleted successfully",
      deletedProjectID: id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error deleting project" });
  }
};
