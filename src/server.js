import "dotenv/config";
import express from "express";
import cors from "cors";
import sessionMiddleware from "./middleware/session.js";
import routes from "./routes/index.js";
import cookieParser from "cookie-parser";

const app = express();

app.set("trust proxy", 1);
const allowedOrigins = ["https://kanbanian.netlify.app", "http://localhost:5173"];
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["POST", "PUT", "GET", "PATCH", "OPTIONS", "HEAD", "DELETE"],
    credentials: true,
  })
);
app.options("*", cors());
app.use(cookieParser());
app.use(sessionMiddleware);
app.use(express.json());
app.use("/", routes);

const PORT = process.env.PROD_SERVER_PORT || 3000;

app.listen(PORT, () => {
  console.log(`Express server running at http://localhost:${PORT}/`);
});
