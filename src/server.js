import "dotenv/config";
import express from "express";
import cors from "cors";
import sessionMiddleware from "./middleware/session.js";
import routes from "./routes/index.js";
import cookieParser from "cookie-parser";

const app = express();

app.set("trust proxy", 1);
app.use(
  cors({
    origin: process.env.DEV_URL,
    methods: ["POST", "PUT", "GET", "PATCH", "OPTIONS", "HEAD", "DELETE"],
    credentials: true,
  })
);
app.use(cookieParser());
app.use(sessionMiddleware);
app.use(express.json());
app.use("/", routes);

app.listen(process.env.DEV_SERVER_PORT, () => {
  console.log(`Express server running at http://localhost:${process.env.DEV_SERVER_PORT}/`);
});