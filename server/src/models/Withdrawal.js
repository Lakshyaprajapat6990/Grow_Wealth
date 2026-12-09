const mongoose = require('mongoose');

const withdrawalSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    amount: { type: Number, required: true },
    walletAddress: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'paid', 'rejected'],
      default: 'pending',
    },
    isFirstWithdrawal: { type: Boolean, default: false },
    fee: { type: Number, default: 0 },
    roiDeducted: { type: Number, default: 0 },
    requestedAmount: { type: Number, default: null },
    /** income = income withdraw (10%); fund_refund = Fund Balance refund (20%) */
    kind: { type: String, enum: ['income', 'fund_refund'], default: 'income' },
    adminNote: { type: String, default: '' },
    processedAt: { type: Date, default: null },
    processedBy: { type: String, default: null },
    /** Exclude flagged account withdrawals from platform-wide KPIs */
    excludeFromGlobalStats: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Withdrawal', withdrawalSchema);
