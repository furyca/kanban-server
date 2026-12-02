import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";
import { HttpError, assertProjectOwner, isNonEmptyString, sendError } from "../utils/ownership.js";

const validateProjectInput = (title, statuses) => {
  if (!isNonEmptyString(title)) {
    throw new HttpError(400, "Project title cannot be empty");
  }
  if (statuses !== undefined && !Array.isArray(statuses)) {
    throw new HttpError(400, "Statuses must be an array");
  }
  for (const state of statuses || []) {
    if (!state?.id || !isNonEmptyString(state.text)) {
      throw new HttpError(400, "Status names cannot be empty");
    }
  }
};

/** Fetches statuses of several projects in one query, grouped by project_id. */
const statusesByProject = async (projectIds) => {
  const grouped = Object.fromEntries(projectIds.map((id) => [id, []]));
  if (projectIds.length === 0) return grouped;

  const { data, error } = await supabase.from("status").select("*").in("project_id", projectIds);
  if (error) throw error;

  for (const status of data) grouped[status.project_id].push(status);
  return grouped;
};

export const createProject = async (req, res) => {
  const { title, description, statuses } = req.body;
  // Always take the owner from the verified token, never from the request body.
  const user_id = req.user.id;

  try {
    validateProjectInput(title, statuses);

    const id = uuidv4();
    const created_at = new Date().toISOString();

    const { data: projectData, error: projectError } = await supabase
      .from("projects")
      .insert([{ id, user_id, title, description, created_at }])
      .select()
      .single();

    if (projectError) throw projectError;

    let createdStatuses = [];

    if (statuses?.length) {
      const { data, error: statusError } = await supabase
        .from("status")
        .insert(statuses.map((s) => ({ id: s.id, text: s.text, project_id: id })))
        .select();

      if (statusError) throw statusError;
      createdStatuses = data;
    }

    const project = { ...projectData, statuses: createdStatuses };

    return res.status(200).json({
      message: "Project created successfully",
      project,
    });
  } catch (err) {
    return sendError(res, err, "Error adding project");
  }
};

export const readProjects = async (req, res) => {
  const user_id = req.user?.id;
  if (!user_id) return res.status(403).json({ message: "No user id found" });

  try {
    const { data: projects, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("user_id", user_id)
      .order("created_at", { ascending: false });

    if (projectError) throw projectError;

    const grouped = await statusesByProject(projects.map((p) => p.id));
    for (const project of projects) project.statuses = grouped[project.id];

    return res.status(200).json({
      message: "Projects read successfully!",
      projects,
    });
  } catch (err) {
    return sendError(res, err, "Error reading projects");
  }
};

export const updateProject = async (req, res) => {
  const { projectID, title, description } = req.body;
  const statuses = req.body.statuses || [];

  try {
    validateProjectInput(title, statuses);
    await assertProjectOwner(projectID, req.user.id);

    const { data: existingStatuses, error: existingStatusError } = await supabase
      .from("status")
      .select("*")
      .eq("project_id", projectID);

    if (existingStatusError) throw existingStatusError;

    const existingIds = new Set(existingStatuses.map((s) => s.id));
    const incomingIds = new Set(statuses.map((s) => s.id));

    const toRemove = existingStatuses.filter((s) => !incomingIds.has(s.id)).map((s) => s.id);
    if (toRemove.length) {
      const { error } = await supabase.from("status").delete().eq("project_id", projectID).in("id", toRemove);
      if (error) throw error;
    }

    const updatedStatuses = [];

    for (const state of statuses) {
      if (existingIds.has(state.id)) {
        const { data, error } = await supabase
          .from("status")
          .update({ text: state.text })
          .eq("id", state.id)
          .eq("project_id", projectID)
          .select()
          .single();
        if (error) throw error;
        updatedStatuses.push(data);
      } else {
        const { data, error } = await supabase
          .from("status")
          .insert([{ id: state.id, text: state.text, project_id: projectID }])
          .select()
          .single();
        if (error) throw error;
        updatedStatuses.push(data);
      }
    }

    const { data: projectData, error: updateError } = await supabase
      .from("projects")
      .update({ title, description })
      .eq("id", projectID)
      .eq("user_id", req.user.id)
      .select()
      .single();

    if (updateError) throw updateError;

    const project = { ...projectData, statuses: updatedStatuses };

    return res.status(200).json({
      message: "Project updated successfully",
      project,
    });
  } catch (err) {
    return sendError(res, err, "Error updating project");
  }
};

export const deleteProject = async (req, res) => {
  const { id } = req.body;

  try {
    await assertProjectOwner(id, req.user.id);

    const { error } = await supabase.from("projects").delete().eq("id", id).eq("user_id", req.user.id);
    if (error) throw error;

    return res.status(200).json({
      message: "Project deleted successfully",
      deletedProjectID: id,
    });
  } catch (err) {
    return sendError(res, err, "Error deleting project");
  }
};
