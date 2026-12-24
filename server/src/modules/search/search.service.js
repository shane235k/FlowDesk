import Project from '../projects/project.model.js';
import Task from '../tasks/task.model.js';
import WorkspaceMember from '../memberships/workspaceMember.model.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function globalSearch(
  workspaceId,
  workspaceRole,
  userId,
  { q, limit = 8, page = 1 }
) {
  const safeRegex = new RegExp(escapeRegex(q), 'i');
  const skip = (page - 1) * limit;
  const isAdminOrOwner = workspaceRole === 'Owner' || workspaceRole === 'Admin';

  const projectFilter = { workspaceId };
  if (!isAdminOrOwner) {
    projectFilter.$or = [{ managerId: userId }, { memberIds: userId }];
  }

  const accessibleProjects = await Project.find(projectFilter)
    .select('_id key name description status managerId memberIds')
    .lean();
  const accessibleProjectIds = accessibleProjects.map((p) => p._id);
  const projectMap = new Map(accessibleProjects.map((p) => [p._id.toString(), p]));

  const matchingProjects = accessibleProjects
    .filter(
      (p) =>
        safeRegex.test(p.name) ||
        safeRegex.test(p.key) ||
        (p.description && safeRegex.test(p.description))
    )
    .slice(skip, skip + limit)
    .map((p) => ({
      type: 'project',
      id: p._id.toString(),
      key: p.key,
      title: p.name,
      status: p.status,
      projectId: p._id.toString(),
    }));

  const sharedUserIds = new Set();
  if (!isAdminOrOwner) {
    for (const p of accessibleProjects) {
      sharedUserIds.add(p.managerId.toString());
      for (const mid of p.memberIds || []) {
        sharedUserIds.add(mid.toString());
      }
    }
  }

  const [matchingTasks, workspaceMembers] = await Promise.all([
    Task.find({
      workspaceId,
      projectId: { $in: accessibleProjectIds },
      $or: [
        { title: safeRegex },
        { description: safeRegex },
        { key: safeRegex },
        { labels: safeRegex },
      ],
    })
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('_id projectId key title status priority')
      .lean(),
    WorkspaceMember.find({
      workspaceId,
      status: 'active',
      ...(!isAdminOrOwner ? { userId: { $in: [...sharedUserIds] } } : {}),
    })
      .populate('userId', 'name email avatarUrl')
      .lean(),
  ]);

  const tasks = matchingTasks.map((t) => {
    const proj = projectMap.get(t.projectId.toString());
    return {
      type: 'task',
      id: t._id.toString(),
      key: t.key,
      title: t.title,
      status: t.status,
      priority: t.priority,
      projectId: t.projectId.toString(),
      projectKey: proj?.key || '',
    };
  });

  const members = workspaceMembers
    .filter((m) => {
      if (!m.userId) return false;
      if (isAdminOrOwner) {
        return safeRegex.test(m.userId.name) || safeRegex.test(m.userId.email);
      }
      return safeRegex.test(m.userId.name);
    })
    .slice(skip, skip + limit)
    .map((m) => ({
      type: 'member',
      id: m.userId._id.toString(),
      title: m.userId.name,
      ...(isAdminOrOwner ? { email: m.userId.email } : {}),
      role: m.role,
    }));

  return {
    query: q,
    results: {
      projects: matchingProjects,
      tasks,
      members,
    },
  };
}
