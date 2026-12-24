import mongoose from 'mongoose';

export const WORKSPACE_ROLES = ['Owner', 'Admin', 'Member'];

const workspaceMemberSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: WORKSPACE_ROLES,
      required: true,
      default: 'Member',
    },
    status: {
      type: String,
      enum: ['active'],
      default: 'active',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

workspaceMemberSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });
workspaceMemberSchema.index({ userId: 1 });

export function toMemberDTO(member) {
  const user = member.userId && member.userId.email ? member.userId : null;
  return {
    id: member._id.toString(),
    workspaceId: member.workspaceId.toString(),
    userId: user ? user._id.toString() : member.userId.toString(),
    role: member.role,
    status: member.status,
    joinedAt: member.joinedAt,
    ...(user
      ? {
          user: {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            avatarUrl: user.avatarUrl || '',
          },
        }
      : {}),
  };
}

const WorkspaceMember = mongoose.model('WorkspaceMember', workspaceMemberSchema);
export default WorkspaceMember;
