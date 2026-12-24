import mongoose from 'mongoose';

export const TASK_STATUSES = ['To Do', 'In Progress', 'In Review', 'Done'];
export const TASK_PRIORITIES = ['Lowest', 'Low', 'Medium', 'High', 'Highest'];
export const TASK_TYPES = ['Task', 'Story', 'Epic', 'Bug'];

const checklistItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    completed: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    taskNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [2, 'Task title must be at least 2 characters'],
      maxlength: [200, 'Task title must be at most 200 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [5000, 'Description must be at most 5000 characters'],
    },
    type: {
      type: String,
      enum: TASK_TYPES,
      default: 'Task',
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'To Do',
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'Medium',
    },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    startDate: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    labels: {
      type: [String],
      default: [],
    },
    checklist: {
      type: [checklistItemSchema],
      default: [],
    },
    version: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

taskSchema.index({ projectId: 1, taskNumber: 1 }, { unique: true });
taskSchema.index({ workspaceId: 1, key: 1 }, { unique: true });
taskSchema.index({ workspaceId: 1, projectId: 1, status: 1 });
taskSchema.index({ workspaceId: 1, assigneeId: 1, status: 1 });
taskSchema.index({ projectId: 1, priority: 1, dueDate: 1 });

export function toTaskDTO(task) {
  return {
    id: task._id.toString(),
    workspaceId: task.workspaceId.toString(),
    projectId: task.projectId.toString(),
    taskNumber: task.taskNumber,
    key: task.key,
    title: task.title,
    description: task.description || '',
    type: task.type,
    status: task.status,
    priority: task.priority,
    assigneeId: task.assigneeId
      ? task.assigneeId._id
        ? task.assigneeId._id.toString()
        : task.assigneeId.toString()
      : null,
    reporterId: task.reporterId._id
      ? task.reporterId._id.toString()
      : task.reporterId.toString(),
    startDate: task.startDate,
    dueDate: task.dueDate,
    labels: task.labels || [],
    checklist: (task.checklist || []).map((item) => ({
      id: item._id.toString(),
      title: item.title,
      completed: item.completed,
    })),
    version: task.version,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

const Task = mongoose.model('Task', taskSchema);
export default Task;
