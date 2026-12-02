import { supabase } from "../config/db.js";

/**
 * Error carrying an HTTP status, so controllers can map ownership/validation
 * failures to the right response with a single catch block.
 */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const sendError = (res, err, fallbackMessage) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message });
  }
  console.error(err);
  return res.status(500).json({ message: fallbackMessage });
};

/** Throws 404 unless the project exists and belongs to the user. */
export const assertProjectOwner = async (projectId, userId) => {
  if (!projectId) throw new HttpError(400, "Project ID is required");

  const { data, error } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  // 404 instead of 403 so we don't reveal that someone else's project exists.
  if (!data) throw new HttpError(404, "Project not found");
};

/** Returns the task's project_id after checking the task belongs to the user. */
export const assertTaskOwner = async (taskId, userId) => {
  if (!taskId) throw new HttpError(400, "Task ID is required");

  const { data, error } = await supabase.from("tasks").select("id, project_id").eq("id", taskId).maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, "Task not found");

  await assertProjectOwner(data.project_id, userId);
  return data.project_id;
};

/** Returns the status' project_id after checking the status belongs to the user. */
export const assertStatusOwner = async (statusId, userId) => {
  if (!statusId) throw new HttpError(400, "Status ID is required");

  const { data, error } = await supabase.from("status").select("id, project_id").eq("id", statusId).maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, "Status not found");

  await assertProjectOwner(data.project_id, userId);
  return data.project_id;
};

/** Throws 400 unless every given status ID belongs to the project. */
export const assertStatusesInProject = async (statusIds, projectId) => {
  const ids = [...new Set(statusIds.filter(Boolean))];
  if (ids.length === 0) return;

  const { data, error } = await supabase.from("status").select("id").eq("project_id", projectId).in("id", ids);

  if (error) throw error;
  if (data.length !== ids.length) throw new HttpError(400, "Invalid status for this project");
};

export const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
