import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";

export const SECRET_KEY = process.env.JWT_SECRET || "leo";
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

    const { data: existingUser } = await supabase.from("users").select("*").eq("google_id", payload.sub).single();

    let user;

    if (!existingUser) {
      const userID = uuidv4();
      const created_at = new Date().toISOString();

      const { error: insertError } = await supabase.from("users").insert([
        {
          id: userID,
          username: payload.name,
          google_id: payload.sub,
          avatar: payload.picture,
          email: payload.email,
          created_at,
        },
      ]);

      if (insertError) throw insertError;

      user = {
        id: userID,
        username: payload.name,
        avatar: payload.picture,
        email: payload.email,
        created_at,
      };
    } else {
      user = {
        id: existingUser.id,
        username: existingUser.username,
        email: existingUser.email,
        avatar: existingUser.avatar,
        created_at: existingUser.created_at,
      };
    }

    const accessToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
        username: user.username,
      },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );

    return res.status(200).json({
      message: "Login successful!",
      redirect: "/dashboard",
      token: accessToken,
      user: user,
    });
  } catch (error) {
    res.status(401).json({ error: "Invalid token" });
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
    const { data, error } = await supabase.from("users").select("*").eq("email", email).single();

    if (error || !data) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const match = await bcrypt.compare(password, data.password);

    if (!match) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const token = jwt.sign(
      {
        id: data.id,
        username: data.username,
        email: data.email,
      },
      SECRET_KEY,
      { expiresIn: "2h" }
    );

    const user = {
      id: data.id,
      username: data.username,
      avatar: data.avatar || null,
      email: data.email,
      created_at: data.created_at,
    };
    return res.status(200).json({
      message: "Login successful!",
      redirect: "/dashboard",
      token,
      user,
    });
  } catch (error) {
    console.error("Error querying Supabase", error);
    return res.status(500).json({ message: "Internal server error." });
  }
};
