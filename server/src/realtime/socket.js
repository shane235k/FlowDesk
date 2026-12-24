import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import env from '../config/env.js';
import User from '../modules/users/user.model.js';
import WorkspaceMember from '../modules/memberships/workspaceMember.model.js';
import Project from '../modules/projects/project.model.js';
import { getIO, setIO } from './emitter.js';

function extractToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const header = socket.handshake.headers?.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

/**
 * Initializes Socket.IO with JWT + tokenVersion authentication and
 * server-side authorized room joins.
 */
export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = extractToken(socket);
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
      if (!payload?.sub || typeof payload.v !== 'number') {
        return next(new Error('Authentication token is invalid'));
      }

      const user = await User.findById(payload.sub);
      if (!user || user.tokenVersion !== payload.v) {
        return next(new Error('Session is no longer valid'));
      }

      socket.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
      };
      return next();
    } catch {
      return next(new Error('Authentication token is invalid or expired'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    // Server-side automatic personal room; clients can never join another user's room.
    socket.join(`user:${userId}`);

    socket.on('workspace:join', async ({ workspaceId } = {}, ack) => {
      try {
        if (!workspaceId || !mongoose.Types.ObjectId.isValid(workspaceId)) {
          return ack?.({ ok: false, error: 'Invalid workspace ID' });
        }

        const membership = await WorkspaceMember.findOne({
          workspaceId,
          userId,
          status: 'active',
        }).lean();

        if (!membership) {
          return ack?.({ ok: false, error: 'Forbidden' });
        }

        await socket.join(`workspace:${workspaceId}`);
        return ack?.({ ok: true, workspaceId });
      } catch {
        return ack?.({ ok: false, error: 'Unable to join workspace room' });
      }
    });

    socket.on('workspace:leave', async ({ workspaceId } = {}) => {
      if (workspaceId) {
        await socket.leave(`workspace:${workspaceId}`);
      }
    });

    socket.on('project:join', async ({ workspaceId, projectId } = {}, ack) => {
      try {
        if (
          !workspaceId ||
          !projectId ||
          !mongoose.Types.ObjectId.isValid(workspaceId) ||
          !mongoose.Types.ObjectId.isValid(projectId)
        ) {
          return ack?.({ ok: false, error: 'Invalid workspace or project ID' });
        }

        const membership = await WorkspaceMember.findOne({
          workspaceId,
          userId,
          status: 'active',
        }).lean();

        if (!membership) {
          return ack?.({ ok: false, error: 'Forbidden' });
        }

        const project = await Project.findOne({
          _id: projectId,
          workspaceId,
        }).lean();

        if (!project) {
          return ack?.({ ok: false, error: 'Project not found' });
        }

        const isAdminOrOwner =
          membership.role === 'Owner' || membership.role === 'Admin';
        const isManager = project.managerId.toString() === userId;
        const isMember = (project.memberIds || []).some(
          (id) => id.toString() === userId
        );

        if (!isAdminOrOwner && !isManager && !isMember) {
          return ack?.({ ok: false, error: 'Forbidden' });
        }

        await socket.join(`project:${projectId}`);
        return ack?.({ ok: true, projectId });
      } catch {
        return ack?.({ ok: false, error: 'Unable to join project room' });
      }
    });

    socket.on('project:leave', async ({ projectId } = {}) => {
      if (projectId) {
        await socket.leave(`project:${projectId}`);
      }
    });
  });

  setIO(io);
  return io;
}

/**
 * Evicts all active sockets of a user from a workspace room and all its project rooms.
 */
export async function evictUserFromWorkspace(userId, workspaceId) {
  const io = getIO();
  if (!io || !userId || !workspaceId) return;

  const userRoom = `user:${userId.toString()}`;
  const projects = await Project.find({ workspaceId }).select('_id').lean();

  io.in(userRoom).socketsLeave(`workspace:${workspaceId.toString()}`);
  for (const p of projects) {
    io.in(userRoom).socketsLeave(`project:${p._id.toString()}`);
  }

  io.to(userRoom).emit('membership:revoked', {
    workspaceId: workspaceId.toString(),
  });
}

/**
 * Evicts all active sockets of a user from a specific project room.
 */
export function evictUserFromProject(userId, projectId, workspaceId = null) {
  const io = getIO();
  if (!io || !userId || !projectId) return;

  const userRoom = `user:${userId.toString()}`;
  io.in(userRoom).socketsLeave(`project:${projectId.toString()}`);
  io.to(userRoom).emit('project:access_revoked', {
    projectId: projectId.toString(),
    ...(workspaceId ? { workspaceId: workspaceId.toString() } : {}),
  });
}
