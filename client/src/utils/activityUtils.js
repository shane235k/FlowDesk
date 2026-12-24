const ACTION_LABELS = {
  'workspace.created': 'created the workspace',
  'workspace.updated': 'updated workspace settings',
  'workspace.ownership_transferred': 'transferred workspace ownership',
  'member.role_changed': 'updated a member role',
  'member.removed': 'removed a member from the workspace',
  'member.left': 'left the workspace',
  'invitation.created': 'sent a workspace invitation',
  'invitation.accepted': 'accepted a workspace invitation',
  'project.created': 'created the project',
  'project.updated': 'updated project details',
  'project.status_changed': 'changed project status',
  'project.archived': 'archived the project',
  'project.restored': 'restored the project',
  'project.deleted': 'deleted a project',
  'project.member_added': 'added a project member',
  'project.member_removed': 'removed a project member',
  'project.manager_changed': 'changed the project manager',
  'task.created': 'created task',
  'task.updated': 'updated task',
  'task.status_changed': 'changed task status',
  'task.reassigned': 'reassigned task',
  'task.priority_changed': 'changed task priority',
  'task.checklist_updated': 'updated checklist on',
  'task.deleted': 'deleted task',
  'comment.created': 'commented on',
  'comment.updated': 'edited a comment on',
  'comment.deleted': 'deleted a comment on',
};

export function formatActivityText(entry) {
  const actorName = entry.actor?.name || 'Someone';
  const verb = ACTION_LABELS[entry.action] || entry.action;
  const key = entry.metadata?.key ? ` ${entry.metadata.key}` : '';
  const transition =
    entry.metadata?.from && entry.metadata?.to
      ? ` (${entry.metadata.from} → ${entry.metadata.to})`
      : '';
  return `${actorName} ${verb}${key}${transition}`;
}

/**
 * Formats @[Name](userId) tokens into readable @Name segments for display.
 */
export function parseCommentSegments(body = '') {
  const regex = /@\[([^\]]+)\]\([a-fA-F0-9]{24}\)/g;
  const segments = [];
  let lastIndex = 0;

  for (const match of body.matchAll(regex)) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: body.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'mention', value: `@${match[1]}` });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < body.length) {
    segments.push({ type: 'text', value: body.slice(lastIndex) });
  }

  return segments;
}
