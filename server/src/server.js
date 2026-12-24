import 'dotenv/config';
import http from 'node:http';
import env from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';
import { initSocket } from './realtime/socket.js';
import { startDueReminderScheduler } from './modules/notifications/dueReminder.scheduler.js';

async function startServer() {
  try {
    const conn = await connectDB(env.MONGO_URI);
    console.log(`MongoDB connected: ${conn.connection.host}`);

    const httpServer = http.createServer(app);
    initSocket(httpServer);

    if (env.NODE_ENV !== 'test') {
      startDueReminderScheduler();
    }

    httpServer.listen(env.PORT, () => {
      console.log(`FlowDesk server running on http://localhost:${env.PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
