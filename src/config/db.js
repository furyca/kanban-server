import pkg from "pg";
const { Pool } = pkg;

const pool = new Pool({
  user: process.env.DEV_USERNAME,
  host: process.env.DEV_HOST,
  database: process.env.DEV_DB_NAME,
  password: process.env.DEV_PASSWORD,
  port: process.env.DEV_DB_PORT,
});

pool
  .connect()
  .then(() => {
    console.log("Connected to PostgreSQL database!");
  })
  .catch((err) => {
    console.error("Connection error", err.stack);
  });

export default pool;
