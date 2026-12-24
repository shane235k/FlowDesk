import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import Project from '../projects/project.model.js';
import Task from './task.model.js';
import * as tasksService from './tasks.service.js';

/**
 * Resolves task -> project -> workspace context for ID-based task routes
 * (/workspaces/:workspaceId/tasks/:taskId).
 */
export const loadTaskContext = asyncHandler(async (req, _res, next) => {
  const { taskId } = req.params;
  if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
    throw new AppError('Valid task identifier is required', 400, 'INVALID_TASK_ID');
  }

  const task = await Task.findOne({
    _id: taskId,
    workspaceId: req.workspaceId,
  });

  if (!task) {
    throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
  }

  const project = await Project.findOne({
    _id: task.projectId,
    workspaceId: req.workspaceId,
  });

  if (!project) {
    throw new AppError('Parent project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const userIdStr = req.user._id.toString();
  const isAdminOrOwner =
    req.workspaceRole === 'Owner' || req.workspaceRole === 'Admin';
  const isProjectManager = project.managerId.toString() === userIdStr;
  const isProjectMember = project.memberIds.some((id) => id.toString() === userIdStr);

  if (!isAdminOrOwner && !isProjectManager && !isProjectMember) {
    throw new AppError('You do not have access to this task', 403, 'FORBIDDEN');
  }

  req.task = task;
  req.project = project;
  req.isProjectManager = isAdminOrOwner || isProjectManager;
  next();
});

export const create = asyncHandler(async (req, res) => {
  const result = await tasksService.createTask(
    req.project,
    req.isProjectManager,
    req.user._id,
    req.body
  );
  return sendSuccess(res, result, 201);
});

export const listByProject = asyncHandler(async (req, res) => {
  const result = await tasksService.listProjectTasks(req.project, req.query);
  return sendSuccess(res, result, 200);
});

export const listMine = asyncHandler(async (req, res) => {
  const result = await tasksService.listMyTasks(
    req.workspaceId,
    req.workspaceRole,
    req.user._id,
    req.query
  );
  return sendSuccess(res, result, 200);
});

export const getOne = asyncHandler(async (req, res) => {
  const result = tasksService.getTaskDetails(req.task);
  return sendSuccess(res, result, 200);
});

export const update = asyncHandler(async (req, res) => {
  const result = await tasksService.updateTask(
    req.task,
    req.project,
    req.isProjectManager,
    req.user._id,
    req.body
  );
  return sendSuccess(res, result, 200);
});

export const toggleChecklist = asyncHandler(async (req, res) => {
  const result = await tasksService.toggleChecklistItem(
    req.task,
    req.project,
    req.isProjectManager,
    req.user._id,
    req.params.itemId,
    req.body.completed
  );
  return sendSuccess(res, result, 200);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await tasksService.deleteTask(
    req.task,
    req.project,
    req.isProjectManager,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});
