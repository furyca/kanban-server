import { supabase } from "../config/db.js";

const sessionMiddleware = async (req, res, next) => {
  const sessionID = req.cookies?.sessionID;

  if (!sessionID) return next();

  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("id", sessionID)
    .gt("expires_at", new Date().toISOString())
    .single();

  if (error || !data) return next();

  req.session = {
    userID: data.user_id,
    sessionID: data.id,
  };

  next();
};

export default sessionMiddleware;
