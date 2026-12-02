import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { supabase } from "../config/db.js";

export const isProd = process.env.NODE_ENV === "production";
export const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET;
export const REFRESH_TOKEN_EXPIRES_DAYS = 7;
const REFRESH_TOKEN_MAX_AGE_MS = REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000;

/**
 * After rotation the previous token stays valid for this long, so requests
 * that were already in flight with the old cookie (e.g. another tab) don't
 * log the user out. Uses the existing expires_at column, no schema change.
 */
export const ROTATION_GRACE_MS = 30 * 1000;

const COOKIE_NAME = "refresh_token";
const cookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? "none" : "lax",
};

/** Only the SHA-256 hash of a refresh token is stored in the database. */
export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const clearRefreshCookie = (res) => res.clearCookie(COOKIE_NAME, cookieOptions);

/**
 * Creates a refresh token, stores its hash and sets it as an httpOnly cookie.
 * Also removes the user's expired tokens so the table doesn't grow forever.
 */
export const issueRefreshToken = async (req, res, userId) => {
  // jti makes every token unique, even when two are issued in the same second.
  const refreshToken = jwt.sign({ id: userId, jti: crypto.randomUUID() }, REFRESH_TOKEN_SECRET, {
    expiresIn: `${REFRESH_TOKEN_EXPIRES_DAYS}d`,
  });

  const now = new Date().toISOString();
  await supabase.from("user_tokens").delete().eq("user_id", userId).lt("expires_at", now);

  const { error } = await supabase.from("user_tokens").insert([
    {
      user_id: userId,
      token: hashToken(refreshToken),
      expires_at: new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS).toISOString(),
      user_agent: req.headers["user-agent"],
      ip_address: req.ip,
    },
  ]);
  if (error) throw error;

  res.cookie(COOKIE_NAME, refreshToken, { ...cookieOptions, maxAge: REFRESH_TOKEN_MAX_AGE_MS });
};

/**
 * Returns the DB row of a refresh token. Rows created before hashing was
 * introduced hold the raw token; they are still accepted so existing sessions
 * survive the upgrade, and they get replaced by a hashed row on next refresh.
 */
export const findTokenRow = async (refreshToken) => {
  const { data: hashed, error } = await supabase
    .from("user_tokens")
    .select("*")
    .eq("token", hashToken(refreshToken))
    .maybeSingle();
  if (error) throw error;
  if (hashed) return hashed;

  const { data: legacy, error: legacyError } = await supabase
    .from("user_tokens")
    .select("*")
    .eq("token", refreshToken)
    .maybeSingle();
  if (legacyError) throw legacyError;
  return legacy;
};

/** Shortens a rotated token's lifetime to the grace window. */
export const retireTokenRow = async (row) => {
  const graceEnd = new Date(Date.now() + ROTATION_GRACE_MS);
  if (new Date(row.expires_at) <= graceEnd) return;

  const { error } = await supabase
    .from("user_tokens")
    .update({ expires_at: graceEnd.toISOString() })
    .eq("token", row.token);
  if (error) throw error;
};

/** Deletes a refresh token (hashed or legacy raw form). */
export const revokeRefreshToken = async (refreshToken) => {
  const { error } = await supabase
    .from("user_tokens")
    .delete()
    .in("token", [hashToken(refreshToken), refreshToken]);
  if (error) throw error;
};
