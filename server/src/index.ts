import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import usersRouter from './routes/users.js';
import roomsRouter from './routes/rooms.js';
import { verifySocketAuth } from './middleware/auth.js';
import { registerSocketHandlers } from './socket/handlers.js';

const PORT = Number(process.env.PORT) || 4000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const app = express();
app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/users', usersRouter);
app.use('/api/rooms', roomsRouter);

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: CLIENT_URL,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

io.use(verifySocketAuth);
registerSocketHandlers(io);

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
