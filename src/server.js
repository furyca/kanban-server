import "dotenv/config";
import express from "express";
import cors from "cors";
import sessionMiddleware from "./middleware/session.js";
import routes from "./routes/index.js";
import cookieParser from "cookie-parser";

const allowedOrigins = [process.env.DEV_URL, process.env.PROD_URL];

const app = express();

app.set("trust proxy", 1);
app.get("/", (req, res) => {
  res.send("Good to go!");
});

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, origin);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["POST", "PUT", "GET", "PATCH", "OPTIONS", "HEAD", "DELETE"],
    credentials: true,
  })
);
app.use(cookieParser());
app.use(sessionMiddleware);
app.use(express.json());
app.use("/", routes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Express server running at http://localhost:${PORT}/`);
});
