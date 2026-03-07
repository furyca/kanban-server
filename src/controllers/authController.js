import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import { supabase } from "../config/db.js";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";

if (!process.env.ACCESS_TOKEN_SECRET || !process.env.REFRESH_TOKEN_SECRET) {
  throw new Error("JWT secrets not set in environment variables!");
}

export const isProd = process.env.NODE_ENV === "production";
export const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET;
export const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET;
export const ACCESS_TOKEN_EXPIRES = "15m";
export const REFRESH_TOKEN_EXPIRES_DAYS = 7;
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

    const accessToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
      },
      ACCESS_TOKEN_SECRET,
      { expiresIn: ACCESS_TOKEN_EXPIRES },
    );

    const refreshToken = jwt.sign(
      {
        id: user.id,
      },
      REFRESH_TOKEN_SECRET,
      { expiresIn: `${REFRESH_TOKEN_EXPIRES_DAYS}d` },
    );

    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000).toISOString();

    const { error: tokenError } = await supabase.from("user_tokens").insert([
      {
        user_id: user.id,
        token: refreshToken,
        expires_at: expiresAt,
        user_agent: req.headers["user-agent"],
        ip_address: req.ip,
      },
    ]);

    if (tokenError) {
      console.error("Failed to save refresh token:", tokenError);
      return res.status(500).json({ error: "Internal server error" });
    }

    res.cookie("refresh_token", refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    });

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

export const signup = async (req, res) => {
  const { email, password } = req.body;

  try {
    const id = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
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
    const { data: user, error } = await supabase.from("users").select("*").eq("email", email).single();

    if (error || !user) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const accessToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
      },
      ACCESS_TOKEN_SECRET,
      { expiresIn: ACCESS_TOKEN_EXPIRES },
    );

    const refreshToken = jwt.sign(
      {
        id: user.id,
      },
      REFRESH_TOKEN_SECRET,
      { expiresIn: `${REFRESH_TOKEN_EXPIRES_DAYS}d` },
    );

    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000).toISOString();

    const { error: tokenError } = await supabase.from("user_tokens").insert([
      {
        user_id: user.id,
        token: refreshToken,
        expires_at: expiresAt,
        user_agent: req.headers["user-agent"],
        ip_address: req.ip,
      },
    ]);

    if (tokenError) {
      console.error("Failed to save refresh token:", tokenError);
      return res.status(500).json({ error: "Internal server error" });
    }

    res.cookie("refresh_token", refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    });

    // const user = {
    //   id: data.id,
    //   avatar: data.avatar || null,
    //   email: data.email,
    //   created_at: data.created_at,
    // };

    return res.status(200).json({
      message: "Login successful!",
      redirect: "/dashboard",
      accessToken,
      user,
    });
  } catch (error) {
    console.error("Error querying Supabase", error);
    return res.status(500).json({ message: "Internal server error." });
  }
};

export const logout = async (req, res) => {
  try {
    const refreshToken = req.cookies.refresh_token;

    if (refreshToken) {
      // Delete refresh token from DB
      await supabase.from("user_tokens").delete().eq("token", refreshToken);
    }

    // Clear cookie
    res.clearCookie("refresh_token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });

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

export const refreshAccessToken = async (req, res) => {
  try {
    const refreshToken = req.cookies.refresh_token;

    if (!refreshToken) {
      return res.status(200).json({
        authenticated: false,
      });
    }

    // 1. Verify refresh token
    const decoded = jwt.verify(refreshToken, REFRESH_TOKEN_SECRET);

    // 2. Check refresh token existence in DB
    const { data: tokenRow } = await supabase.from("user_tokens").select("*").eq("token", refreshToken).single();

    if (!tokenRow) {
      return res.status(200).json({
        authenticated: false,
      });
    }

    // 3. Check expiration in DB
    if (new Date(tokenRow.expires_at) < new Date()) {
      return res.status(200).json({
        authenticated: false,
      });
    }

    // 4. Fetch user from DB
    const { data: user } = await supabase
      .from("users")
      .select("id, email, avatar, created_at")
      .eq("id", decoded.id)
      .single();

    if (!user) {
      return res.status(404).json({ msg: "User not found" });
    }

    // 5. Generate new access token
    const accessToken = jwt.sign({ id: user.id, email: user.email }, ACCESS_TOKEN_SECRET, {
      expiresIn: ACCESS_TOKEN_EXPIRES,
    });

    return res.json({
      accessToken,
      user,
    });
  } catch (error) {
    console.error(error);
    return res.status(403).json({ msg: "Could not refresh access token" });
  }
};
