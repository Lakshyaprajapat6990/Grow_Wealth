const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { getRankStatus, RANK_PLAN } = require('../services/rankRewardService');
const { getSalaryStatus, SALARY_PLAN } = require('../services/salaryIncomeService');

/** Always use public .co.uk domain for member referral links (not Vercel preview URL) */
const PUBLIC_SITE_URL = (process.env.PUBLIC_SITE_URL || 'https://grow-wealth.co.uk').replace(/\/$/, '');

async function getProfile(req, res) {
  const { userId } = req.params;
  if (req.user.role !== 'admin' && req.user.userId !== userId) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  const user = await User.findOne({ userId });
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  const totalUsers = await User.countDocuments({ role: 'user', excludeFromGlobalStats: { $ne: true } });
  return res.json({ success: true, user: user.toSafeJSON(), totalRealUsers: totalUsers });
}

async function getDirectTeam(req, res) {
  const { userId } = req.params;
  if (req.user.role !== 'admin' && req.user.userId !== userId) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  const team = await User.find({ sponsorId: userId })
    .select('userId name email isJoined joiningAmount totalDeposited createdAt country')
    .sort({ createdAt: -1 });

  return res.json({ success: true, team, totalTeam: team.length });
}

async function getAllTeam(req, res) {
  const { userId } = req.params;
  if (req.user.role !== 'admin' && req.user.userId !== userId) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  const all = await User.find({ sponsorId: { $ne: null } })
    .select('userId name sponsorId isJoined joiningAmount totalDeposited createdAt country')
    .sort({ createdAt: -1 });

  const downline = [];
  const queue = [userId];
  const visited = new Set();

  while (queue.length) {
    const current = queue.shift();
    if (visited.has(current)) continue;
    visited.add(current);
    const directs = all.filter((u) => u.sponsorId === current && u.userId !== userId);
    directs.forEach((d) => {
      downline.push(d);
      queue.push(d.userId);
    });
  }

  const levelWiseCount = {};
  downline.forEach((_, i) => {
    const lvl = Math.min(Math.floor(i / 5) + 1, 12);
    levelWiseCount[lvl] = (levelWiseCount[lvl] || 0) + 1;
  });

  return res.json({
    success: true,
    team: downline,
    totalTeamCount: downline.length,
    directCount: all.filter((u) => u.sponsorId === userId).length,
    indirectCount: downline.length - all.filter((u) => u.sponsorId === userId).length,
    levelWiseCount,
  });
}

async function getDashboardSummary(req, res) {
  const u = req.user;
  const recent = await Transaction.find({ userId: u.userId }).sort({ createdAt: -1 }).limit(5);
  const rank = await getRankStatus(u.userId);
  const salary = await getSalaryStatus(u.userId);

  const principal = Number(u.fundBalance || 0);
  const gift = Number(u.leaderIncentiveAmount || 0);
  return res.json({
    success: true,
    summary: {
      fundBalance: Number((principal + gift).toFixed(8)),
      principalBalance: principal,
      leaderIncentiveAmount: gift,
      incomeBalance: u.incomeBalance,
      totalDeposited: u.totalDeposited,
      totalWithdrawn: u.totalWithdrawn,
      totalRoiIncome: u.totalRoiIncome,
      totalDirectIncome: u.totalDirectIncome,
      totalRankReward: u.totalRankReward || 0,
      currentRank: u.currentRank || 0,
      totalSalaryIncome: u.totalSalaryIncome || 0,
      salaryTier: salary?.salaryTier || u.salaryTier || 0,
      dailyWithdrawUnlocked: !!salary?.dailyWithdrawUnlocked,
      totalEarnings: u.totalEarnings,
      isJoined: u.isJoined,
      directCount: u.directCount,
      teamCount: u.teamCount,
      teamBusiness: rank?.teamVolume || 0,
      teamSize: rank?.teamSize || 0,
      directBusiness: salary?.directVolume || 0,
      directSalaryRequired: salary?.directRequired || 500,
      directSalaryQualified: !!salary?.directQualified,
      directSalaryRemaining: salary?.directRemaining || 0,
      salaryUnlocked: !!salary?.unlocked,
      salaryStartsTomorrow: !!salary?.startsTomorrow,
      salaryPopupEligible: !!salary?.salaryPopupEligible,
      salaryPopupDismissed: !!u.salaryPopupDismissed,
      salaryTier2PopupEligible: !!salary?.salaryTier2PopupEligible,
      salaryTier2PopupDismissed: !!u.salaryTier2PopupDismissed,
      rankPopupEligible: Number(rank?.currentRank || 0) >= 1,
      rankPopupDismissed: !!u.rankPopupDismissed,
      customPopupTitle: u.customPopupTitle || '',
      customPopupMessage: u.customPopupMessage || '',
      weeklyDirectNoticeEligible: !u.weeklyDirectNoticeDismissed,
      remainingToNextRank: rank?.remainingToNext || 0,
      nextRank: rank?.nextRank || null,
      ranks: rank?.ranks || [],
      referralLink: `${PUBLIC_SITE_URL}/register?ref=${u.userId}`,
    },
    recentTransactions: recent,
    rankPlan: RANK_PLAN,
    salaryPlan: SALARY_PLAN,
  });
}

async function getMyRankStatus(req, res) {
  const status = await getRankStatus(req.user.userId);
  if (!status) return res.status(404).json({ success: false, message: 'User not found' });
  return res.json({ success: true, ...status, plan: RANK_PLAN });
}

async function getMySalaryStatus(req, res) {
  const status = await getSalaryStatus(req.user.userId);
  if (!status) return res.status(404).json({ success: false, message: 'User not found' });
  return res.json({ success: true, ...status, plan: SALARY_PLAN });
}

async function dismissSalaryPopup(req, res) {
  await User.updateOne({ userId: req.user.userId }, { $set: { salaryPopupDismissed: true } });
  return res.json({ success: true, message: 'Salary popup dismissed' });
}

async function dismissSalaryTier2Popup(req, res) {
  await User.updateOne({ userId: req.user.userId }, { $set: { salaryTier2PopupDismissed: true } });
  return res.json({ success: true, message: 'Tier 2 salary popup dismissed' });
}

async function dismissRankPopup(req, res) {
  await User.updateOne({ userId: req.user.userId }, { $set: { rankPopupDismissed: true } });
  return res.json({ success: true, message: 'Rank popup dismissed' });
}

async function dismissCustomPopup(req, res) {
  await User.updateOne(
    { userId: req.user.userId },
    { $set: { customPopupTitle: '', customPopupMessage: '' } }
  );
  return res.json({ success: true, message: 'Popup dismissed' });
}

async function dismissWeeklyDirectNotice(req, res) {
  await User.updateOne({ userId: req.user.userId }, { $set: { weeklyDirectNoticeDismissed: true } });
  return res.json({ success: true, message: 'Weekly direct notice dismissed' });
}

module.exports = {
  getProfile,
  getDirectTeam,
  getAllTeam,
  getDashboardSummary,
  getMyRankStatus,
  getMySalaryStatus,
  dismissSalaryPopup,
  dismissSalaryTier2Popup,
  dismissRankPopup,
  dismissCustomPopup,
  dismissWeeklyDirectNotice,
};
