import { supabase } from "../config/db.js";

export const getUser = async (req, res, next) => {
  const sessionID = req.cookies.sessionID;

  const { data: session, error } = await supabase
    .from("sessions")
    .select("user_id, users(id, username, email, created_at)")
    .eq("id", sessionID)
    .single();

  if (!session || !session.users) {
    return res.status(401).json({ message: "Invalid session." });
  }  

  req.user = session.users;  

  next();
};
