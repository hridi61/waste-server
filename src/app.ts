import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import routes from "./routes";
import { errorHandler } from "./middlewares/error";
import { webhook } from "./controllers/payment.controller";

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(morgan("dev"));

// Stripe webhook-এর raw body লাগে, তাই এটা express.json()-এর আগে
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), webhook);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});
app.use("/api", routes);

app.use(errorHandler);

export default app;