const mongoose = require('mongoose');
const { PRIORITIES, STATUSES } = require('../utils/constants');

const { ObjectId } = mongoose.Schema.Types;

const attachmentSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    fileName: { type: String, required: true }, // name in storage
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedBy: { type: ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: 'uploadedAt', updatedAt: false } }
);

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: ObjectId, ref: 'Category', required: true },
    priority: { type: String, enum: PRIORITIES, default: 'Medium' },
    priorityLevel: { type: Number, default: 3 }, // 1 = Critical ... 4 = Low, used for sorting
    status: { type: String, enum: STATUSES, default: 'Open' },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    assignedTo: { type: ObjectId, ref: 'User', default: null },
    resolution: { type: String, trim: true, maxlength: 5000, default: null },
    attachments: [attachmentSchema],
    feedback: {
      rating: { type: Number, min: 1, max: 5 },
      comment: { type: String, trim: true, maxlength: 1000 },
      submittedAt: Date,
    },
    firstResponseAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ticketSchema.index({ createdBy: 1, createdAt: -1 });
ticketSchema.index({ assignedTo: 1, status: 1 });
ticketSchema.index({ status: 1, priorityLevel: 1 });

ticketSchema.pre('validate', function setPriorityLevel(next) {
  const idx = PRIORITIES.indexOf(this.priority);
  if (idx >= 0) this.priorityLevel = idx + 1;
  next();
});

ticketSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    if (ret.attachments) ret.attachments.forEach((a) => delete a.fileName); // storage name is internal
    if (ret.feedback && ret.feedback.rating === undefined) ret.feedback = null;
    return ret;
  },
});

module.exports = mongoose.model('Ticket', ticketSchema);
