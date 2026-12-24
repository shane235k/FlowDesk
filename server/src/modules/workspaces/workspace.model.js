import mongoose from 'mongoose';

const workspaceSettingsSchema = new mongoose.Schema(
  {
    allowMemberInvites: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Workspace name is required'],
      trim: true,
      minlength: [2, 'Workspace name must be at least 2 characters'],
      maxlength: [80, 'Workspace name must be at most 80 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters'],
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Workspace owner is required'],
      index: true,
    },
    settings: {
      type: workspaceSettingsSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

export function toWorkspaceDTO(workspace, role = null) {
  return {
    id: workspace._id.toString(),
    name: workspace.name,
    slug: workspace.slug,
    description: workspace.description || '',
    ownerId: workspace.ownerId.toString(),
    settings: {
      allowMemberInvites: workspace.settings?.allowMemberInvites ?? false,
    },
    ...(role ? { role } : {}),
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
  };
}

const Workspace = mongoose.model('Workspace', workspaceSchema);
export default Workspace;
