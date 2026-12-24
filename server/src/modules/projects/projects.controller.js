import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as projectsService from './projects.service.js';

export const create = asyncHandler(async (req, res) => {
  const result = await projectsService.createProject(
    req.workspaceId,
    req.workspaceRole,
    req.user._id,
    req.body
  );
  return sendSuccess(res, result, 201);
});

export const list = asyncHandler(async (req, res) => {
  const result = await projectsService.listProjects(
    req.workspaceId,
    req.workspaceRole,
    req.user._id,
    req.query
  );
  return sendSuccess(res, result, 200);
});

export const getOne = asyncHandler(async (req, res) => {
  const result = projectsService.getProjectDetails(req.project);
  return sendSuccess(res, result, 200);
});

export const update = asyncHandler(async (req, res) => {
  const result = await projectsService.updateProject(req.project, req.body, req.user._id);
  return sendSuccess(res, result, 200);
});

export const archive = asyncHandler(async (req, res) => {
  const result = await projectsService.archiveProject(req.project, req.user._id);
  return sendSuccess(res, result, 200);
});

export const restore = asyncHandler(async (req, res) => {
  const result = await projectsService.restoreProject(req.project, req.user._id);
  return sendSuccess(res, result, 200);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await projectsService.deleteProject(req.project, req.user._id);
  return sendSuccess(res, result, 200);
});

export const listMembers = asyncHandler(async (req, res) => {
  const result = await projectsService.listProjectMembers(req.project);
  return sendSuccess(res, result, 200);
});

export const addMember = asyncHandler(async (req, res) => {
  const result = await projectsService.addProjectMember(
    req.project,
    req.body.userId,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});

export const removeMember = asyncHandler(async (req, res) => {
  const result = await projectsService.removeProjectMember(
    req.project,
    req.params.userId,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});

export const changeManager = asyncHandler(async (req, res) => {
  const result = await projectsService.changeProjectManager(
    req.project,
    req.body.managerId,
    req.user._id
  );
  return sendSuccess(res, result, 200);
});
