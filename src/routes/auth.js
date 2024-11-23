import express from "express";
import { getDashboard, getLogin, getSignup, login, logout, signup } from "../controllers/authController.js";
import checkUser from "../middleware/checkUser.js";
import { readProjects } from "../controllers/projectController.js";

const router = express.Router();

router.post("/logout", logout);
router.post("/signup", signup);
router.post("/login", login);

router.use(checkUser);
router.get("/login", getLogin);
router.get("/signup", getSignup);
router.get("/dashboard", getDashboard, readProjects);

export default router;
