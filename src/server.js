import express from "express";
import cors from "cors";
import config from "./config.js";
import authRoutes from "./routes/auth.js";
import tenantsRoutes from "./routes/tenants.js";
import tasksRoutes from "./routes/tasks.js";
import emailRoutes from "./routes/email.js";
import usersRoutes from "./routes/users.js";
import { swaggerUi, specs } from "./swagger.js";
import { getDb } from "./database/db.js";

const app = express();

const allowedOrigins = new Set([
  "https://mnsoftware.vercel.app",
  "https://fd46ae76-d76b-4ebd-b57d-a421d75c163d.lovableproject.com",
  "https://mnsolutions-completed.lovable.app",
  "http://localhost:5173",
  "http://localhost:8080"
]);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
};

app.use("/uploads", express.static("uploads"));
app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(express.json());

app.use("/auth", authRoutes);
app.use("/tenants", tenantsRoutes);
app.use("/tasks", tasksRoutes);
app.use("/emails", emailRoutes);
app.use("/users", usersRoutes);

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(specs));

app.get("/", (req, res) => res.send("Offline-first CRM API"));
app.get("/health", (req, res) => res.json({ ok: true }));

async function bootstrap() {
  await getDb();

  app.listen(config.PORT, () =>
    console.log(`Server running on http://localhost:${config.PORT}`)
  );
}

bootstrap().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
