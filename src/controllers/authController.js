import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import pool from "../config/db.js";

export const logout = async (req, res) => {  
  try {
    await req.session.destroy();
    await res.clearCookie("connect.sid", { path: "/" });

    return res.status(200).json({ redirect: '/login' });
  } catch (error) {
    return res.status(401).json({ redirect: false });
  }
};

export const signup = async (req, res) => {
  const { email, username, password } = req.body;

  try {
    const id = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
    const created_at = new Date().toISOString()

    await pool.query("INSERT INTO users (id, username, password, email, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING *", [
      id,
      username,
      hash,
      email,
      created_at
    ]);
    res.status(201).json({ message: "User added successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error saving user" });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;  
  
  try {
    const result = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
    const user = result.rows[0];    

    if (user) {
      const match = await bcrypt.compare(password, user.password);
      req.session.userID = user.id;
      req.session.username = user.username;
      if (match) {
        return res.status(200).json({
          message: "Login successful!",
          redirect: "/dashboard",
          sessionID: req.session.userID,
          username: req.session.username,
        });
      }
      return res.status(401).json({ message: "Invalid credentials." });
    }
    return res.status(401).json({ message: "Invalid credentials." });
  } catch (error) {
    console.error("Error querying database", error);
    return res.status(500).json({ message: "Internal server error." });
  }
};

export const getLogin = (req, res) => {
  // console.log(req.session.userID);
};
export const getSignup = (req, res) => {
  //console.log(req.session.userID);
};
export const getDashboard = (req, res, next) => {
  //console.log(req.session.userID);
  next()
};
