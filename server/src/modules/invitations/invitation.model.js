import mongoose from 'mongoose';

export const INVITATION_ROLES = ['Admin', 'Member'];
export const INVITATION_STATUSES = ['pending', 'accepted', 'declined', 'expired', 'revoked'];

const invitationSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      enum: INVITATION_ROLES,
      required: true,
      default: 'Member',
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    status: {
      type: String,
      enum: INVITATION_STATUSES,
      default: 'pending',
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

invitationSchema.index(
  { workspaceId: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
  }
);
invitationSchema.index({ workspaceId: 1, status: 1, createdAt: -1 });

export function toInvitationDTO(invitation) {
  const inviter =
    invitation.invitedBy && invitation.invitedBy.email ? invitation.invitedBy : null;
  const populatedWorkspace =
    invitation.workspaceId && invitation.workspaceId.name ? invitation.workspaceId : null;
  return {
    id: invitation._id.toString(),
    workspaceId: populatedWorkspace
      ? populatedWorkspace._id.toString()
      : invitation.workspaceId.toString(),
    ...(populatedWorkspace
      ? {
          workspace: {
            id: populatedWorkspace._id.toString(),
            name: populatedWorkspace.name,
            description: populatedWorkspace.description || '',
          },
        }
      : {}),
    email: invitation.email,
    role: invitation.role,
    status: invitation.status,
    expiresAt: invitation.expiresAt,
    createdAt: invitation.createdAt,
    invitedBy: inviter
      ? {
          id: inviter._id.toString(),
          name: inviter.name,
          email: inviter.email,
          avatarUrl: inviter.avatarUrl || '',
        }
      : invitation.invitedBy.toString(),
  };
}

const Invitation = mongoose.model('Invitation', invitationSchema);
export default Invitation;
