import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";
import { OAuth2Client } from "google-auth-library";
import { createSession } from "../utils/createSession.js";

const CLIENT_ID = "908384412110-vkaoej6m1ef82drrise1sl06nct5hqur.apps.googleusercontent.com";
const client = new OAuth2Client(CLIENT_ID);

export const googleAuth = async (req, res) => {
  const { token } = req.body;

  try {
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: CLIENT_ID,
    });

    const payload = ticket.getPayload();

    const { data: existingUser } = await supabase.from("users").select("*").eq("email", payload.email).single();    

    let userID;

    if (!existingUser) {
      userID = uuidv4();
      const hash = await bcrypt.hash(uuidv4(), 10);
      const created_at = new Date().toISOString();

      const { error: insertError } = await supabase.from("users").insert([
        {
          id: userID,
          username: payload.name,
          password: hash,
          email: payload.email,
          created_at,
        },
      ]);

      if (insertError) throw insertError;
    } else {
      userID = existingUser.id;
    }

    const sessionID = await createSession(userID);

    res.cookie("sessionID", sessionID, {
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      message: "Login successful!",
      redirect: "/dashboard",
      user: {
        id: existingUser.id,
        username: existingUser.username,
        email: existingUser.email,
      },
    });
  } catch (error) {
    res.status(401).json({ error: "Invalid token" });
  }
};

export const logout = async (req, res) => {
  try {
    const sessionID = req.cookies?.sessionID;

    if (sessionID) {
      await supabase.from("sessions").delete().eq("id", sessionID);
      res.clearCookie("sessionID");
    }

    return res.status(200).json({ redirect: "/login" });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(401).json({ redirect: false });
  }
};

export const signup = async (req, res) => {
  const { email, username, password } = req.body;

  try {
    const id = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
    const created_at = new Date().toISOString();

    const { error } = await supabase.from("users").insert([
      {
        id,
        username,
        password: hash,
        email,
        created_at,
      },
    ]);

    if (error) throw error;
    res.status(201).json({ message: "User added successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error saving user" });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const { data: user, error } = await supabase.from("users").select("*").eq("email", email).single();

    if (error || !user) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const sessionID = await createSession(user.id);

    res.cookie("sessionID", sessionID, {
      httpOnly: true,
      secure: true,
      sameSite: "None",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      message: "Login successful!",
      redirect: "/dashboard",
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Error querying Supabase", error);
    return res.status(500).json({ message: "Internal server error." });
  }
};

export const getLogin = (req, res) => {
  return res.status(200);
};

export const getSignup = (req, res) => {
  return res.status(200);
};

export const getDashboard = (req, res, next) => {
  next();
};
