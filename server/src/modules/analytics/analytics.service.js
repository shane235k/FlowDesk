import Project from '../projects/project.model.js';
import Task, { TASK_PRIORITIES, TASK_STATUSES, toTaskDTO } from '../tasks/task.model.js';
import User from '../users/user.model.js';
import { listWorkspaceActivity } from '../activity/activity.service.js';

function toCountMap(aggRows, keys) {
  const map = {};
  for (const k of keys) map[k] = 0;
  for (const row of aggRows) {
    if (row._id && map[row._id] !== undefined) {
      map[row._id] = row.count;
    }
  }
  return map;
}

function calcPercent(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100);
}

async function getAccessibleProjects(workspaceId, workspaceRole, userId, { includeArchived = false } = {}) {
  const filter = { workspaceId };
  if (!includeArchived) {
    filter.status = { $ne: 'Archived' };
  }
  if (workspaceRole !== 'Owner' && workspaceRole !== 'Admin') {
    filter.$or = [{ managerId: userId }, { memberIds: userId }];
  }
  return Project.find(filter).sort({ updatedAt: -1 }).lean();
}

export async function getPersonalDashboard(workspaceId, workspaceRole, userId) {
  const now = new Date();
  const activeProjects = await getAccessibleProjects(workspaceId, workspaceRole, userId, {
    includeArchived: false,
  });
  const activeProjectIds = activeProjects.map((p) => p._id);
  const projectMap = new Map(activeProjects.map((p) => [p._id.toString(), p]));

  const baseMatch = {
    workspaceId,
    projectId: { $in: activeProjectIds },
    assigneeId: userId,
  };

  const [
    statusCounts,
    priorityCounts,
    overdueCount,
    upcomingDocs,
    overdueDocs,
    projectTaskCounts,
    recentActivityResult,
  ] = await Promise.all([
    Task.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Task.countDocuments({
      ...baseMatch,
      status: { $ne: 'Done' },
      dueDate: { $ne: null, $lt: now },
    }),
    Task.find({
      ...baseMatch,
      status: { $ne: 'Done' },
      dueDate: { $ne: null, $gte: now },
    })
      .sort({ dueDate: 1 })
      .limit(8),
    Task.find({
      ...baseMatch,
      status: { $ne: 'Done' },
      dueDate: { $ne: null, $lt: now },
    })
      .sort({ dueDate: 1 })
      .limit(8),
    Task.aggregate([
      {
        $match: {
          workspaceId,
          projectId: { $in: activeProjectIds.slice(0, 6) },
        },
      },
      {
        $group: {
          _id: '$projectId',
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
          },
        },
      },
    ]),
    listWorkspaceActivity(workspaceId, workspaceRole, userId, { page: 1, limit: 10 }),
  ]);

  const byStatus = toCountMap(statusCounts, TASK_STATUSES);
  const byPriority = toCountMap(priorityCounts, TASK_PRIORITIES);
  const totalAssigned = Object.values(byStatus).reduce((sum, n) => sum + n, 0);

  const countByProjId = new Map(
    projectTaskCounts.map((r) => [r._id.toString(), r])
  );

  const recentProjects = activeProjects.slice(0, 6).map((p) => {
    const counts = countByProjId.get(p._id.toString()) || {
      totalTasks: 0,
      completedTasks: 0,
    };
    return {
      id: p._id.toString(),
      key: p.key,
      name: p.name,
      status: p.status,
      dueDate: p.dueDate,
      totalTasks: counts.totalTasks,
      completedTasks: counts.completedTasks,
      progress: calcPercent(counts.completedTasks, counts.totalTasks),
    };
  });

  const enrichTask = (doc) => {
    const dto = toTaskDTO(doc);
    const proj = projectMap.get(dto.projectId);
    return {
      ...dto,
      projectName: proj?.name || '',
      projectKey: proj?.key || '',
    };
  };

  return {
    summary: {
      totalAssigned,
      inProgress: byStatus['In Progress'],
      inReview: byStatus['In Review'],
      completed: byStatus.Done,
      overdue: overdueCount,
    },
    priorityDistribution: byPriority,
    upcomingDeadlines: upcomingDocs.map(enrichTask),
    overdueTasks: overdueDocs.map(enrichTask),
    recentProjects,
    recentActivity: recentActivityResult.activities,
  };
}

export async function getWorkspaceAnalytics(workspaceId, workspaceRole, userId) {
  const now = new Date();
  const allAccessibleProjects = await getAccessibleProjects(
    workspaceId,
    workspaceRole,
    userId,
    { includeArchived: true }
  );

  const projectsByStatus = {
    Planning: 0,
    Active: 0,
    'On Hold': 0,
    Completed: 0,
    Archived: 0,
  };
  for (const p of allAccessibleProjects) {
    if (projectsByStatus[p.status] !== undefined) {
      projectsByStatus[p.status] += 1;
    }
  }

  const activeProjects = allAccessibleProjects.filter((p) => p.status !== 'Archived');
  const activeProjectIds = activeProjects.map((p) => p._id);

  const taskMatch = {
    workspaceId,
    projectId: { $in: activeProjectIds },
  };

  const [statusCounts, priorityCounts, overdueCount, workloadAgg, projectAgg] =
    await Promise.all([
      Task.aggregate([
        { $match: taskMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: taskMatch },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),
      Task.countDocuments({
        ...taskMatch,
        status: { $ne: 'Done' },
        dueDate: { $ne: null, $lt: now },
      }),
      Task.aggregate([
        { $match: taskMatch },
        {
          $group: {
            _id: '$assigneeId',
            totalTasks: { $sum: 1 },
            completedTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
            },
            overdueTasks: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ['$status', 'Done'] },
                      { $ne: ['$dueDate', null] },
                      { $lt: ['$dueDate', now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      Task.aggregate([
        { $match: taskMatch },
        {
          $group: {
            _id: '$projectId',
            totalTasks: { $sum: 1 },
            completedTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

  const tasksByStatus = toCountMap(statusCounts, TASK_STATUSES);
  const tasksByPriority = toCountMap(priorityCounts, TASK_PRIORITIES);
  const totalActiveTasks = Object.values(tasksByStatus).reduce((s, n) => s + n, 0);
  const completedTasks = tasksByStatus.Done;

  const assigneeIds = workloadAgg.map((w) => w._id).filter(Boolean);
  const users = await User.find({ _id: { $in: assigneeIds } })
    .select('name email avatarUrl')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const memberWorkload = workloadAgg.map((w) => {
    const uid = w._id ? w._id.toString() : null;
    const u = uid ? userMap.get(uid) : null;
    return {
      userId: uid,
      name: u ? u.name : 'Unassigned',
      email: u ? u.email : '',
      totalTasks: w.totalTasks,
      completedTasks: w.completedTasks,
      overdueTasks: w.overdueTasks,
    };
  });

  const projCountMap = new Map(projectAgg.map((r) => [r._id.toString(), r]));
  const projectComparison = activeProjects.map((p) => {
    const counts = projCountMap.get(p._id.toString()) || {
      totalTasks: 0,
      completedTasks: 0,
    };
    return {
      projectId: p._id.toString(),
      key: p.key,
      name: p.name,
      status: p.status,
      totalTasks: counts.totalTasks,
      completedTasks: counts.completedTasks,
      progress: calcPercent(counts.completedTasks, counts.totalTasks),
    };
  });

  return {
    scope:
      workspaceRole === 'Owner' || workspaceRole === 'Admin'
        ? 'workspace'
        : 'accessible_projects',
    totalProjects: allAccessibleProjects.length,
    projectsByStatus,
    totalActiveTasks,
    completedTasks,
    completionPercentage: calcPercent(completedTasks, totalActiveTasks),
    overdueTasks: overdueCount,
    overduePercentage: calcPercent(overdueCount, totalActiveTasks),
    tasksByStatus,
    tasksByPriority,
    memberWorkload,
    projectComparison,
  };
}

export async function getProjectAnalytics(project) {
  const now = new Date();
  const isArchived = project.status === 'Archived';
  const taskMatch = {
    workspaceId: project.workspaceId,
    projectId: project._id,
  };

  const [statusCounts, priorityCounts, overdueCount, workloadAgg, upcomingDocs] =
    await Promise.all([
      Task.aggregate([
        { $match: taskMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: taskMatch },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),
      Task.countDocuments({
        ...taskMatch,
        status: { $ne: 'Done' },
        dueDate: { $ne: null, $lt: now },
      }),
      Task.aggregate([
        { $match: taskMatch },
        {
          $group: {
            _id: '$assigneeId',
            totalTasks: { $sum: 1 },
            completedTasks: {
              $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
            },
            overdueTasks: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ['$status', 'Done'] },
                      { $ne: ['$dueDate', null] },
                      { $lt: ['$dueDate', now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      Task.find({
        ...taskMatch,
        status: { $ne: 'Done' },
        dueDate: { $ne: null, $gte: now },
      })
        .sort({ dueDate: 1 })
        .limit(8),
    ]);

  const tasksByStatus = toCountMap(statusCounts, TASK_STATUSES);
  const tasksByPriority = toCountMap(priorityCounts, TASK_PRIORITIES);
  const totalTasks = Object.values(tasksByStatus).reduce((s, n) => s + n, 0);
  const completedTasks = tasksByStatus.Done;

  const assigneeIds = workloadAgg.map((w) => w._id).filter(Boolean);
  const users = await User.find({ _id: { $in: assigneeIds } })
    .select('name email avatarUrl')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const memberWorkload = workloadAgg.map((w) => {
    const uid = w._id ? w._id.toString() : null;
    const u = uid ? userMap.get(uid) : null;
    return {
      userId: uid,
      name: u ? u.name : 'Unassigned',
      email: u ? u.email : '',
      totalTasks: w.totalTasks,
      completedTasks: w.completedTasks,
      overdueTasks: w.overdueTasks,
    };
  });

  return {
    projectId: project._id.toString(),
    projectKey: project.key,
    projectName: project.name,
    projectStatus: project.status,
    totalTasks,
    completedTasks,
    inProgressTasks: tasksByStatus['In Progress'],
    inReviewTasks: tasksByStatus['In Review'],
    overdueTasks: overdueCount,
    completionPercentage: isArchived
      ? 0
      : calcPercent(completedTasks, totalTasks),
    overduePercentage: isArchived
      ? 0
      : calcPercent(overdueCount, totalTasks),
    tasksByStatus,
    tasksByPriority,
    memberWorkload,
    upcomingDeadlines: upcomingDocs.map(toTaskDTO),
  };
}
