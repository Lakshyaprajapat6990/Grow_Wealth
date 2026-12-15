const mongoose = require('mongoose');

const walletAddressHistorySchema = new mongoose.Schema(
  {
    address: String,
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    password: { type: String, required: true },
    transactionPassword: { type: String, required: true },
    country: { type: String, default: 'INDIA' },
    role: { type: String, enum: ['user', 'admin', 'leader'], default: 'user' },
    sponsorId: { type: String, default: null, index: true },

    walletAddress: { type: String, default: '' },
    walletAddressHistory: [walletAddressHistorySchema],

    // Balances
    fundBalance: { type: Number, default: 0 },
    incomeBalance: { type: Number, default: 0 },
    usdtBep20Balance: { type: Number, default: 0 },

    // Income buckets
    directIncome: { type: Number, default: 0 },
    totalDirectIncome: { type: Number, default: 0 },
    levelIncome: { type: Number, default: 0 },
    totalLevelIncome: { type: Number, default: 0 },
    roiIncome: { type: Number, default: 0 },
    totalRoiIncome: { type: Number, default: 0 },
    fastTrackIncome: { type: Number, default: 0 },
    totalFastTrackIncome: { type: Number, default: 0 },
    salaryIncome: { type: Number, default: 0 },
    totalSalaryIncome: { type: Number, default: 0 },
    salaryTier: { type: Number, default: 0 },
    salaryMonthsPaid: { type: Number, default: 0 },
    lastSalaryPeriod: { type: String, default: null },
    lastSalaryDay: { type: String, default: null },
    salaryUnlockedDay: { type: String, default: null },
    salaryTierUpgradedDay: { type: String, default: null },
    salaryPreviousTier: { type: Number, default: 0 },
    lastSalaryPaidAt: { type: Date, default: null },
    salaryPopupDismissed: { type: Boolean, default: false },
    forceSalaryPopup: { type: Boolean, default: false },
    customPopupTitle: { type: String, default: '' },
    customPopupMessage: { type: String, default: '' },
    weeklyDirectNoticeDismissed: { type: Boolean, default: false },
    salaryTier2PopupDismissed: { type: Boolean, default: false },
    rankPopupDismissed: { type: Boolean, default: false },
    rankReward: { type: Number, default: 0 },
    totalRankReward: { type: Number, default: 0 },
    currentRank: { type: Number, default: 0 },
    ranksClaimed: { type: [Number], default: [] },
    totalEarnings: { type: Number, default: 0 },
    totalWithdrawn: { type: Number, default: 0 },
    pendingWithdrawals: { type: Number, default: 0 },

    // Joining / activation
    isJoined: { type: Boolean, default: false },
    joiningAmount: { type: Number, default: 0 },
    joinedAt: { type: Date, default: null },
    totalDeposited: { type: Number, default: 0 },
    registrationPaid: { type: Boolean, default: true },

    // Withdraw rules
    hasCompletedFirstWithdrawal: { type: Boolean, default: false },
    withdrawalCount: { type: Number, default: 0 },
    /** Unlocked when Monthly Salary tier is achieved (team business ≥ $3,000). */
    dailyWithdrawUnlocked: { type: Boolean, default: false },

    // Network
    directCount: { type: Number, default: 0 },
    teamCount: { type: Number, default: 0 },

    // Leader starter incentive (locked; trading unlocks at team volume)
    leaderIncentiveAmount: { type: Number, default: 0 },
    leaderIncentiveCompanyPart: { type: Number, default: 0 },
    leaderIncentiveLeaderPart: { type: Number, default: 0 },
    leaderIncentiveActive: { type: Boolean, default: false },
    leaderIncentiveUnlockVolume: { type: Number, default: 500 },
    leaderIncentiveUnlockedAt: { type: Date, default: null },

    isBlocked: { type: Boolean, default: false },
    /** Exclude internal showcase accounts from platform-wide KPIs and public feeds */
    excludeFromGlobalStats: { type: Boolean, default: false, index: true },
    lastLoginAt: { type: Date, default: null },
    /** Brute-force protection: lock account after repeated failed logins */
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    /** Bumped to invalidate all existing JWT sessions for this user */
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const principal = Number(this.fundBalance || 0);
  const gift = Number(this.leaderIncentiveAmount || 0);
  return {
    userId: this.userId,
    name: this.name,
    email: this.email,
    mobile: this.mobile,
    country: this.country,
    role: this.role,
    sponsorId: this.sponsorId,
    walletAddress: this.walletAddress,
    /** Display Fund Balance = principal deposits + locked gift (gift is non-withdrawable). */
    fundBalance: Number((principal + gift).toFixed(8)),
    /** Spendable principal only (excludes locked gift). */
    principalBalance: Number(principal.toFixed(8)),
    incomeBalance: this.incomeBalance,
    usdtBep20Balance: this.usdtBep20Balance,
    directIncome: this.directIncome,
    totalDirectIncome: this.totalDirectIncome,
    levelIncome: this.levelIncome,
    totalLevelIncome: this.totalLevelIncome,
    roiIncome: this.roiIncome,
    totalRoiIncome: this.totalRoiIncome,
    fastTrackIncome: this.fastTrackIncome || 0,
    totalFastTrackIncome: this.totalFastTrackIncome || 0,
    salaryIncome: this.salaryIncome || 0,
    totalSalaryIncome: this.totalSalaryIncome || 0,
    salaryTier: this.salaryTier || 0,
    salaryMonthsPaid: this.salaryMonthsPaid || 0,
    lastSalaryPeriod: this.lastSalaryPeriod || null,
    lastSalaryDay: this.lastSalaryDay || null,
    lastSalaryPaidAt: this.lastSalaryPaidAt || null,
    dailyWithdrawUnlocked: !!this.dailyWithdrawUnlocked,
    rankReward: this.rankReward || 0,
    totalRankReward: this.totalRankReward || 0,
    currentRank: this.currentRank || 0,
    ranksClaimed: this.ranksClaimed || [],
    totalEarnings: this.totalEarnings,
    totalWithdrawn: this.totalWithdrawn,
    pendingWithdrawals: this.pendingWithdrawals,
    isJoined: this.isJoined,
    joiningAmount: this.joiningAmount,
    joinedAt: this.joinedAt,
    totalDeposited: this.totalDeposited,
    registrationPaid: this.registrationPaid !== false,
    hasCompletedFirstWithdrawal: this.hasCompletedFirstWithdrawal,
    withdrawalCount: this.withdrawalCount,
    directCount: this.directCount,
    teamCount: this.teamCount,
    leaderIncentiveAmount: this.leaderIncentiveAmount || 0,
    leaderIncentiveActive: !!this.leaderIncentiveActive,
    leaderIncentiveUnlockVolume: this.leaderIncentiveUnlockVolume || 500,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
