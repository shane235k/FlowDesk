import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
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
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    body: {
      type: String,
      required: [true, 'Comment body is required'],
      trim: true,
      minlength: [1, 'Comment cannot be empty'],
      maxlength: [3000, 'Comment must be at most 3000 characters'],
    },
    mentions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    editedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

commentSchema.index({ taskId: 1, createdAt: 1 });

export function toCommentDTO(comment) {
  const author =
    comment.authorId && comment.authorId.email ? comment.authorId : null;
  return {
    id: comment._id.toString(),
    workspaceId: comment.workspaceId.toString(),
    projectId: comment.projectId.toString(),
    taskId: comment.taskId.toString(),
    authorId: author ? author._id.toString() : comment.authorId.toString(),
    author: author
      ? {
          id: author._id.toString(),
          name: author.name,
          email: author.email,
          avatarUrl: author.avatarUrl || '',
        }
      : null,
    body: comment.body,
    mentions: (comment.mentions || []).map((m) =>
      m._id ? m._id.toString() : m.toString()
    ),
    editedAt: comment.editedAt,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

const Comment = mongoose.model('Comment', commentSchema);
export default Comment;
