import { supabase } from "../config/db.js";

export const addStatus = async (req, res, next) => {
  const { id: project_id, statuses } = req.body;

  try {
    for (let i = 0; i < statuses.length; i++) {
      const { id, text } = statuses[i];

      const { error } = await supabase.from("status").insert([{ id, text, project_id }]);
      if (error) throw error;
    }
    res.status(201).json({ message: "Status added successfully", statuses });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding status" });
  }
};

export const removeStatus = async (req, res, next) => {
  const { statusID } = req.body;
  
  if (!statusID) {
    return res.status(400).json({ message: "Status ID is required" });
  }
  
  try {    
    const { error } = await supabase.from("status").delete().eq("id", statusID);
    if (error) throw error;
    res.status(200).json({ message: "Status deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error deleting status" });
  }
};
