const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    mergeRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MergeRequest',
      default: null,
      index: true,
    },
    versionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version',
      default: null,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    body: {
      type: String,
      required: [true, 'Comment body is required'],
      trim: true,
      maxlength: 2000,
    },
    lineNumber: {
      type: Number,
      default: null,
    },
    commentType: {
      type: String,
      enum: ['general', 'review', 'inline', 'decision'],
      default: 'general',
    },
    resolved: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

commentSchema.index({ documentId: 1, createdAt: -1 });

module.exports = mongoose.model('Comment', commentSchema);
