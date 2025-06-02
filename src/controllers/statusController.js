import { supabase } from "../config/db.js";

export const addStatus = async (req, res, next) => {
  const { id: project_id, status } = req.body;

  try {
    for (let i = 0; i < status.length; i++) {
      const { id, text } = status[i];

      const { error } = await supabase.from("status").insert([{ id, text, project_id }]);
      if (error) throw error;
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding status" });
  }
};

export const removeStatus = async (req, res, next) => {
  const { status } = req.body;  

  try {
    const { error } = await supabase.from("status").delete().eq("id", status.id);
    if (error) throw error;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error deleting status" });
  }
};
