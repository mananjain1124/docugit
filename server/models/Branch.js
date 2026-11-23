const mongoose = require('mongoose');

const branchSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Branch name is required'],
      trim: true,
      minlength: 1,
      maxlength: 50,
      match: [/^[a-zA-Z0-9_\-\/]+$/, 'Branch name can only contain alphanumeric characters, hyphens, underscores, and forward slashes'],
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    baseVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version',
      required: true,
    },
    headVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Prevent duplicate branch names for the same document
branchSchema.index({ documentId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Branch', branchSchema);
