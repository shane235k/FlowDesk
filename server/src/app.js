import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import workspacesRoutes from './modules/workspaces/workspaces.routes.js';
import invitationsAcceptRoutes from './modules/invitations/invitations.accept.routes.js';
import notificationsRoutes from './modules/notifications/notifications.routes.js';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json({ limit: '100kb' }));

app.get('/api/v1/health', (_req, res) => {
  res.status(200).json({ success: true, status: 'ok' });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/workspaces', workspacesRoutes);
app.use('/api/v1/invitations', invitationsAcceptRoutes);
app.use('/api/v1/notifications', notificationsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
