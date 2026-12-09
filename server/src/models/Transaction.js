const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    type: {
      type: String,
      required: true,
      enum: [
        'deposit',
        'joining',
        'roi',
        'direct_income',
        'level_income',
        'salary_income',
        'fast_track_income',
        'rank_reward',
        'transfer_in',
        'transfer_out',
        'withdraw',
        'withdraw_reject',
        'admin_credit',
        'admin_debit',
        'compound',
        'company_income',
        'leader_incentive',
      ],
    },
    amount: { type: Number, required: true },
    balanceAfter: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'success', 'failed', 'rejected'],
      default: 'success',
    },
    description: { type: String, default: '' },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdBy: { type: String, default: 'system' },
    /** Exclude flagged account transactions from platform-wide live feeds and KPIs */
    excludeFromGlobalStats: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// One successful auto daily ROI per member per calendar day (blocks double pay)
transactionSchema.index(
  { userId: 1, type: 1, 'meta.roiDay': 1 },
  {
    unique: true,
    name: 'uniq_auto_daily_roi_per_day',
    partialFilterExpression: {
      type: 'roi',
      status: 'success',
      'meta.autoDaily': true,
    },
  }
);

// One successful auto daily salary installment per member per calendar day (blocks double pay)
transactionSchema.index(
  { userId: 1, type: 1, 'meta.salaryDay': 1 },
  {
    unique: true,
    name: 'uniq_auto_daily_salary_per_day',
    partialFilterExpression: {
      type: 'salary_income',
      status: 'success',
      'meta.autoDaily': true,
    },
  }
);

module.exports = mongoose.model('Transaction', transactionSchema);
