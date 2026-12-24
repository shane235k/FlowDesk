import mongoose from 'mongoose';

export const PROJECT_STATUSES = [
  'Planning',
  'Active',
  'On Hold',
  'Completed',
  'Archived',
];

const projectSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      minlength: 2,
      maxlength: 10,
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [2, 'Project name must be at least 2 characters'],
      maxlength: [100, 'Project name must be at most 100 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Description must be at most 1000 characters'],
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    memberIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'Active',
    },
    startDate: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    taskCounter: {
      type: Number,
      default: 0,
      min: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

projectSchema.index({ workspaceId: 1, key: 1 }, { unique: true });
projectSchema.index({ workspaceId: 1, status: 1 });
projectSchema.index({ workspaceId: 1, memberIds: 1 });
projectSchema.index({ workspaceId: 1, managerId: 1 });

export function toProjectDTO(project) {
  return {
    id: project._id.toString(),
    workspaceId: project.workspaceId.toString(),
    key: project.key,
    name: project.name,
    description: project.description || '',
    managerId: project.managerId._id
      ? project.managerId._id.toString()
      : project.managerId.toString(),
    memberIds: (project.memberIds || []).map((m) =>
      m._id ? m._id.toString() : m.toString()
    ),
    status: project.status,
    startDate: project.startDate,
    dueDate: project.dueDate,
    taskCounter: project.taskCounter,
    createdBy: project.createdBy.toString(),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

const Project = mongoose.model('Project', projectSchema);
export default Project;
