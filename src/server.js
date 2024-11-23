import "dotenv/config";
import express from "express";
import cors from "cors";
import sessionMiddleware from "./middleware/session.js";
import routes from "./routes/index.js";

const app = express();

app.set("trust proxy", 1);
app.use(
  cors({
    origin: "http://localhost:5173",
    methods: ["POST", "PUT", "GET", "OPTIONS", "HEAD", "DELETE"],
    credentials: true,
  })
);
app.use(sessionMiddleware);
app.use(express.json());
app.use("/", routes);

app.listen(process.env.DEV_SERVER_PORT, () => {
  console.log(`Express server running at http://localhost:${process.env.DEV_SERVER_PORT}/`);
});