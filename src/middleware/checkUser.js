// import { supabase } from "../config/db.js";

// const checkUser = async (req, res, next) => {
//   const authPaths = ["/login", "/signup"];
  
//   const sessionID = req.cookies.sessionID;
  
//   if (!sessionID) {
//     const authPath = authPaths.includes(req.path);
//     if (!authPath) {
//       return res.send({ redirect: "/login" });
//     }
//   }

//   try {
//     const { data: session, error } = await supabase
//       .from('sessions')
//       .select('*')
//       .eq('sessionID', sessionID)
//       .single();

//     if (error || !session) {
//       const authPath = authPaths.includes(req.path);
//       if (!authPath) {
//         return res.send({ redirect: "/login" });
//       }
//     }

//     req.user = { userID: session.userID };

//     if (authPaths.includes(req.path) && req.user) {
//       return res.send({ redirect: "/dashboard" });
//     }

//     next();

//   } catch (error) {
//     console.error("Error checking session", error);
//     return res.status(500).json({ message: "Internal server error." });
//   }
// };

// export default checkUser;