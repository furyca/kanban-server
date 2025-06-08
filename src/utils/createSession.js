// import { v4 as uuidv4 } from "uuid";
// import { supabase } from "../config/db.js";

// export const createSession = async (user_id) => {
//   const sessionID = uuidv4();
//   const expires_at = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

//   const { error } = await supabase.from("sessions").insert([
//     {
//       id: sessionID,
//       user_id,
//       expires_at,
//     },
//   ]);

//   if (error) {
//     throw new Error("Session creation failed: " + error.message);
//   }

//   return sessionID;
// };
