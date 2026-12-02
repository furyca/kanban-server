import { supabase } from "../config/db.js";
import { HttpError, assertProjectOwner, assertStatusOwner, isNonEmptyString, sendError } from "../utils/ownership.js";

export const addStatus = async (req, res) => {
  // `id` is kept for backward compatibility with older clients.
  const project_id = req.body.project_id ?? req.body.id;
  const { statuses } = req.body;

  try {
    if (!Array.isArray(statuses) || statuses.length === 0) throw new HttpError(400, "Statuses are required");
    for (const state of statuses) {
      if (!state?.id || !isNonEmptyString(state.text)) throw new HttpError(400, "Status names cannot be empty");
    }

    await assertProjectOwner(project_id, req.user.id);

    const { data, error } = await supabase
      .from("status")
      .insert(statuses.map(({ id, text }) => ({ id, text, project_id })))
      .select();
    if (error) throw error;

    return res.status(201).json({ message: "Status added successfully", statuses: data });
  } catch (err) {
    return sendError(res, err, "Error adding status");
  }
};

export const removeStatus = async (req, res) => {
  const { statusID } = req.body;

  try {
    const project_id = await assertStatusOwner(statusID, req.user.id);

    const { error } = await supabase.from("status").delete().eq("id", statusID).eq("project_id", project_id);
    if (error) throw error;

    return res.status(200).json({ message: "Status deleted successfully" });
  } catch (err) {
    return sendError(res, err, "Error deleting status");
  }
};
