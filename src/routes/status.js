import express from "express";
import { addStatus, removeStatus } from "../controllers/statusController.js";

const router = express.Router();

router.post("/add_status", addStatus);
router.delete("/remove_status", removeStatus);

export default router;
