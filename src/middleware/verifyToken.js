import jwt from "jsonwebtoken";
import { ACCESS_TOKEN_SECRET } from "../controllers/authController.js";

export const verifyToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader?.split(" ")[1];

  if (!token) {
    return res.sendStatus(401);
  }

  try {
    const user = jwt.verify(token, ACCESS_TOKEN_SECRET);
    req.user = user;
    next();
  } catch (err) {
    //console.log("Token verification error:", err.name);

    if (err.name === "TokenExpiredError") {
      // retry without an error on console
      return res.status(200).json({
        success: false,
        reason: "TOKEN_EXPIRED",
      });
      //return res.status(401).json({ reason: "TOKEN_EXPIRED" });
    }

    return res.sendStatus(403);
  }
};
