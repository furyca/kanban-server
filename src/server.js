import "dotenv/config";
import express from "express";
import cors from "cors";
import routes from "./routes/index.js";
import cookieParser from "cookie-parser";
import { supabase } from "./config/db.js";

const app = express();

app.set("trust proxy", 1);
const allowedOrigins = [process.env.DEV_URL, process.env.PROD_URL];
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
app.use(express.json());
app.use("/", routes);

app.get("/ping", async (req, res) => {
  await supabase.from("users").select("id").limit(1);

  res.send("pong");
});

const PORT = process.env.PROD_SERVER_PORT || 3000;

app.listen(PORT, () => {
  console.log(`Express server running at http://localhost:${PORT}/`);
});
