const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    ticketId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    isInternal: { type: Boolean, default: false }, // staff-only note
  },
  { timestamps: true }
);

module.exports = mongoose.model('Comment', commentSchema);
