import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import Workspace from '../modules/workspaces/workspace.model.js';
import WorkspaceMember from '../modules/memberships/workspaceMember.model.js';
import Project from '../modules/projects/project.model.js';

/**
 * Verifies the authenticated user is a member of :workspaceId and attaches
 * req.workspace and req.workspaceRole from persisted membership records.
 */
export const requireWorkspaceMember = asyncHandler(async (req, _res, next) => {
  const workspaceId = req.params.workspaceId || req.headers['x-workspace-id'];
  if (!workspaceId || !mongoose.Types.ObjectId.isValid(workspaceId)) {
    throw new AppError('Valid workspace identifier is required', 400, 'INVALID_WORKSPACE_ID');
  }

  const membership = await WorkspaceMember.findOne({
    workspaceId,
    userId: req.user._id,
    status: 'active',
  });

  if (!membership) {
    throw new AppError('You do not have access to this workspace', 403, 'FORBIDDEN');
  }

  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) {
    throw new AppError('Workspace not found', 404, 'WORKSPACE_NOT_FOUND');
  }

  req.workspace = workspace;
  req.workspaceId = workspace._id;
  req.workspaceRole = membership.role;
  req.membership = membership;
  next();
});

/**
 * Enforces that req.workspaceRole is one of the allowed workspace roles.
 */
export function requireWorkspaceRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.workspaceRole || !allowedRoles.includes(req.workspaceRole)) {
      return next(
        new AppError(
          'You do not have permission to perform this workspace action',
          403,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}

/**
 * Verifies project existence within req.workspaceId and enforces project-level
 * visibility or management authority.
 */
export function requireProjectAccess({ manageOnly = false } = {}) {
  return asyncHandler(async (req, _res, next) => {
    const projectId = req.params.projectId;
    if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
      throw new AppError('Valid project identifier is required', 400, 'INVALID_PROJECT_ID');
    }

    const project = await Project.findOne({
      _id: projectId,
      workspaceId: req.workspaceId,
    });

    if (!project) {
      throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    const userIdStr = req.user._id.toString();
    const isAdminOrOwner = req.workspaceRole === 'Owner' || req.workspaceRole === 'Admin';
    const isProjectManager = project.managerId.toString() === userIdStr;
    const isProjectMember = project.memberIds.some((id) => id.toString() === userIdStr);

    if (manageOnly) {
      if (!isAdminOrOwner && !isProjectManager) {
        throw new AppError(
          'You do not have permission to manage this project',
          403,
          'FORBIDDEN'
        );
      }
    } else if (!isAdminOrOwner && !isProjectManager && !isProjectMember) {
      throw new AppError(
        'You do not have access to this project',
        403,
        'FORBIDDEN'
      );
    }

    req.project = project;
    req.isProjectManager = isAdminOrOwner || isProjectManager;
    next();
  });
}
