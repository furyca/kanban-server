import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import {
  REFRESH_TOKEN_SECRET,
  clearRefreshCookie,
  findTokenRow,
  issueRefreshToken,
  retireTokenRow,
  revokeRefreshToken,
} from "../utils/refreshTokens.js";

if (!process.env.ACCESS_TOKEN_SECRET || !process.env.REFRESH_TOKEN_SECRET) {
  throw new Error("JWT secrets not set in environment variables!");
}

export const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET;
export const ACCESS_TOKEN_EXPIRES = "15m";

const signAccessToken = (user) =>
  jwt.sign({ id: user.id, email: user.email }, ACCESS_TOKEN_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES });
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
          google_id: payload.sub,
          avatar: payload.picture,
          email: payload.email,
          created_at,
        },
      ]);

      if (insertError) {
        console.error("Insert error:", insertError);
        throw insertError;
      }

      user = {
        id: userID,
        avatar: payload.picture,
        email: payload.email,
        created_at,
      };
    } else {
      user = {
        id: existingUser.id,
        email: existingUser.email,
        avatar: existingUser.avatar,
        created_at: existingUser.created_at,
      };
    }

    const accessToken = signAccessToken(user);
    await issueRefreshToken(req, res, user.id);

    return res.status(200).json({
      message: "Login successful!",
      redirect: "/dashboard",
      accessToken,
      user: user,
    });
  } catch (error) {
    res.status(401).json({ error: "Invalid token" });
  }
};

const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
// Kept identical to the client's pattern (kanban-client/src/utils/patterns.ts) so the
// server never rejects a password the sign-up form accepted.
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&-_])[A-Za-z\d@$!%*?&-_]{8,}$/;

const publicUser = (user) => ({
  id: user.id,
  email: user.email,
  avatar: user.avatar ?? null,
  created_at: user.created_at,
});

export const signup = async (req, res) => {
  const { email, password } = req.body;

  if (typeof email !== "string" || !EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ message: "Invalid email." });
  }
  if (typeof password !== "string" || !PASSWORD_PATTERN.test(password)) {
    return res.status(400).json({
      message:
        "Password must be at least 8 characters long and include a lowercase, an uppercase, a digit and a special character.",
    });
  }

  try {
    const { data: existingUser, error: lookupError } = await supabase
      .from("users")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (existingUser) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const id = uuidv4();
    const hash = await bcrypt.hash(password, 10);
    const created_at = new Date().toISOString();

    const { error } = await supabase.from("users").insert([
      {
        id,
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
  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required." });
  }

  try {
    const { data: user, error } = await supabase.from("users").select("*").eq("email", email).maybeSingle();

    // Google-only accounts have no password; treat them as invalid credentials.
    if (error || !user || !user.password) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const accessToken = signAccessToken(user);
    await issueRefreshToken(req, res, user.id);

    return res.status(200).json({
      message: "Login successful!",
      redirect: "/dashboard",
      accessToken,
      // Never send the password hash (or other internal columns) to the client.
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Error querying Supabase", error);
    return res.status(500).json({ message: "Internal server error." });
  }
};

export const logout = async (req, res) => {
  try {
    const refreshToken = req.cookies.refresh_token;
    if (refreshToken) await revokeRefreshToken(refreshToken);

    clearRefreshCookie(res);
    return res.json({ message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({ msg: "Server error" });
  }
};

export const me = async (req, res) => {
  const userId = req.user.id;

  const { data: user } = await supabase.from("users").select("id, email, avatar, created_at").eq("id", userId).single();

  if (!user) return res.status(404).json({ msg: "User not found" });

  res.json({ user });
};

/**
 * Exchanges a valid refresh token for a new access token AND a new refresh
 * token (rotation). The old refresh token remains usable only for a short
 * grace window to tolerate concurrent requests.
 */
export const refreshAccessToken = async (req, res) => {
  const unauthenticated = () => {
    clearRefreshCookie(res);
    return res.status(200).json({ authenticated: false });
  };

  try {
    const refreshToken = req.cookies.refresh_token;
    if (!refreshToken) return res.status(200).json({ authenticated: false });

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, REFRESH_TOKEN_SECRET);
    } catch {
      return unauthenticated();
    }

    const tokenRow = await findTokenRow(refreshToken);
    if (!tokenRow || tokenRow.user_id !== decoded.id || new Date(tokenRow.expires_at) < new Date()) {
      return unauthenticated();
    }

    const { data: user, error: userError } = await supabase
      .from("users")
      .select("id, email, avatar, created_at")
      .eq("id", decoded.id)
      .maybeSingle();

    if (userError) throw userError;
    if (!user) return unauthenticated();

    await issueRefreshToken(req, res, user.id);
    await retireTokenRow(tokenRow);

    return res.json({
      accessToken: signAccessToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ msg: "Could not refresh access token" });
  }
};
