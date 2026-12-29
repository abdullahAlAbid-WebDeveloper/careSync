import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { notFoundHandler } from "./middlewares/notFoundHandler.js";
import { apiRateLimiter } from "./middlewares/rateLimiter.js";
import { requestLogger } from "./middlewares/requestLogger.js";
import apiRouter from "./routes/index.js";

const app = express();

app.disable("x-powered-by");

app.use(helmet());
const allowedOrigins = ["http://localhost:3000", env.CLIENT_URL];

// SSLCommerz POSTs payment callbacks from its own gateway origins. Those
// server-to-server callbacks do not use the client origin, so they must not be
// rejected by the client CORS policy.
const PAYMENT_CALLBACK_PATH =
  /^\/api\/payments\/(?:success|fail|cancel|ipn)\/?$/;

const paymentCallbackCors = cors({
  origin: [
    "https://sandbox.sslcommerz.com",
    "https://securepay.sslcommerz.com",
  ],
  methods: ["POST", "OPTIONS"],
  credentials: false,
});

const clientCors = cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
});

app.use((req, res, next) => {
  if (PAYMENT_CALLBACK_PATH.test(req.path)) {
    paymentCallbackCors(req, res, next);
    return;
  }
  clientCors(req, res, next);
});
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(requestLogger);
app.use(apiRateLimiter);
app.get("/", (_req, res) => {
  res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CareSync API</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      background: linear-gradient(135deg, #f0fdfa 0%, #ffffff 60%, #ecfdf5 100%);
      color: #0f172a;
      padding: 24px;
    }
    .card {
      max-width: 460px;
      width: 100%;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 40px 32px;
      text-align: center;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
    }
    .pulse {
      width: 64px;
      height: 64px;
      margin: 0 auto 20px;
      border-radius: 50%;
      background: #ccfbf1;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    }
    .pulse::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: 50%;
      border: 2px solid #14b8a6;
      animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;
    }
    .dot { width: 18px; height: 18px; border-radius: 50%; background: #14b8a6; }
    @keyframes ping {
      0% { transform: scale(1); opacity: 0.8; }
      80%, 100% { transform: scale(1.9); opacity: 0; }
    }
    h1 { font-size: 1.5rem; font-weight: 700; letter-spacing: -0.02em; }
    h1 span { color: #0d9488; }
    .status {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-top: 14px;
      padding: 6px 14px;
      border-radius: 999px;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #047857;
      font-size: 0.85rem;
      font-weight: 600;
    }
    .status i {
      width: 8px; height: 8px; border-radius: 50%;
      background: #10b981; display: inline-block;
    }
    p { margin-top: 16px; color: #64748b; font-size: 0.95rem; line-height: 1.6; }
    .links { margin-top: 24px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
    .links a {
      font-size: 0.85rem;
      color: #0d9488;
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-radius: 8px;
      padding: 7px 14px;
      text-decoration: none;
      transition: background 0.15s ease;
    }
    .links a:hover { background: #ccfbf1; }
    footer { margin-top: 26px; font-size: 0.78rem; color: #94a3b8; }
  </style>
</head>
<body>
  <main class="card">
    <div class="pulse"><span class="dot"></span></div>
    <h1>CareSync <span>Backend</span></h1>
    <div class="status"><i></i> Working successfully</div>
    <p>
      The CareSync API is up and running. All services are healthy and
      ready to serve the telehealth platform.
    </p>
    <div class="links">
      <a href="/health">Health Check</a>
      <a href="/api">API Root</a>
    </div>
    <footer>&copy; ${new Date().getFullYear()} CareSync &middot; Telehealth API</footer>
  </main>
</body>
</html>`);
});

app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: "ok",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    message: "CareSync API is healthy",
  });
});

app.use("/api", apiRouter);

app.get("/api", (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      name: "CareSync API",
      status: "running",
      endpoints: [
        "/api/doctors",
        "/api/slots",
        "/api/appointments",
        "/api/payments",
        "/api/patients",
        "/api/analytics",
        "/api/admin",
        "/api/ai/suggestions",
        "/api/departments",
        "/api/support-tickets",
        "/api/me",
      ],
    },
    message: "CareSync API is running successfully",
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
