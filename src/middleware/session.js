import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import pool from "../config/db.js";

const PgSession = connectPgSimple(session);
const pgSession = new PgSession({
  pool,
  tableName: "session",
});

const sessionMiddleware = session({
  store: pgSession,
  secret: "dark_night",
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 30 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    secure: false,
    sameSite: false,
  }, //30 days
});

export default sessionMiddleware;
