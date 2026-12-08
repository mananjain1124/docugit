const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      maxlength: 200,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    defaultBranch: {
      type: String,
      default: 'main',
      trim: true,
    },
    currentVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version',
      default: null,
    },
    versions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Version',
      },
    ],
    accessControl: {
      owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
      editors: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      viewers: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      approvers: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
    },
    fileType: {
      type: String,
      enum: ['text', 'pdf'],
      default: 'text',
    },
    visibility: {
      type: String,
      enum: ['private', 'public'],
      default: 'private',
    },
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    workflowStatus: {
      type: String,
      enum: ['Draft', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Revision Required', 'Published'],
      default: 'Draft',
    },
    publishedVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version',
      default: null,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    workflowHistory: [
      {
        status: {
          type: String,
          enum: ['Draft', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Revision Required', 'Published'],
          required: true,
        },
        changedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        comment: {
          type: String,
          trim: true,
          default: '',
        },
        versionId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Version',
          default: null,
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

// Index for listing user's documents
documentSchema.index({ 'accessControl.owner': 1 });
documentSchema.index({ 'accessControl.editors': 1 });
documentSchema.index({ 'accessControl.viewers': 1 });
documentSchema.index({ 'accessControl.approvers': 1 });
documentSchema.index({ createdBy: 1 });
documentSchema.index({ visibility: 1 });
documentSchema.index({ workflowStatus: 1 });
documentSchema.index({ tags: 1 });

module.exports = mongoose.model('Document', documentSchema);
