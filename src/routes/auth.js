import express from "express";
import { googleAuth, login, logout, me, refreshAccessToken, signup } from "../controllers/authController.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.post("/signup", signup);
router.post("/login", login);
router.post("/googleAuth", googleAuth);
router.get("/me", verifyToken, me);
router.post("/refresh-token", refreshAccessToken);
router.post("/logout", logout);


export default router;
