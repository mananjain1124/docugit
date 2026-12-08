const mongoose = require('mongoose');

const mergeRequestSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    mrNumber: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Merge request title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    sourceBranch: {
      type: String,
      required: [true, 'Source branch is required'],
      trim: true,
      lowercase: true,
    },
    targetBranch: {
      type: String,
      required: [true, 'Target branch is required'],
      trim: true,
      lowercase: true,
    },
    baseVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version',
      default: null,
    },
    sourceVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version',
      default: null,
    },
    targetVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reviewers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    status: {
      type: String,
      enum: ['open', 'approved', 'changes_requested', 'merged', 'closed'],
      default: 'open',
      index: true,
    },
    hasConflicts: {
      type: Boolean,
      default: false,
    },
    conflictCount: {
      type: Number,
      default: 0,
    },
    mergedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    mergedAt: {
      type: Date,
      default: null,
    },
    mergedVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version',
      default: null,
    },
    decisions: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        decision: {
          type: String,
          enum: ['approved', 'changes_requested', 'commented', 'merged', 'closed', 'reopened'],
          required: true,
        },
        comment: {
          type: String,
          trim: true,
          default: '',
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true }
);

mergeRequestSchema.index({ documentId: 1, mrNumber: -1 }, { unique: true });

module.exports = mongoose.model('MergeRequest', mergeRequestSchema);
