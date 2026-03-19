import express, { type Express } from "express";
import cors from "cors";
import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import router, { webhookRouter } from "./routes/index.js";
import { verifyToken } from "./lib/auth.js";

const app: Express = express();

app.use(cors({ origin: "*" }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);
app.use("/api", webhookRouter);

const httpServer = createServer(app);

const io = new SocketIOServer(httpServer, {
  path: "/api/socket.io",
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) {
    return next(new Error("Authentication required"));
  }
  const user = verifyToken(token as string);
  if (!user) {
    return next(new Error("Invalid token"));
  }
  (socket as any).user = user;
  next();
});

io.on("connection", (socket) => {
  const user = (socket as any).user;
  console.log(`Socket connected: user ${user.id} (${user.role})`);

  socket.on("disconnect", () => {
    console.log(`Socket disconnected: user ${user.id}`);
  });
});

app.set("io", io);
(global as any).__io = io;

export { httpServer };
export default app;
