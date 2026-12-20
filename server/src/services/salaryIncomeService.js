const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const { getTeamVolume } = require('./rankRewardService');

/** Minimum direct referral business required to unlock salary (Option 1). */
const DIRECT_SALARY_REQUIRED = 500;

/** Members permanently excluded from receiving daily salary distribution */
const SALARY_DISABLED_USER_IDS = new Set([]);

/** Members exempted from the Tier 2 $1,000 direct requirement (grandfathered at $500 direct for Tier 2). */
const SALARY_TIER2_DIRECT_EXEMPT_USER_IDS = new Set(['GW1724701']);

/** Members explicitly approved for Tier 1 ($6/day) at their current direct business. */
const SALARY_TIER1_APPROVED_DIRECT_FLOOR = new Map([
  ['GW9451068', 391],
  ['GW3213199', 360],
]);

function isSalaryDisabled(userId) {
  return SALARY_DISABLED_USER_IDS.has(String(userId || '').toUpperCase());
}

function effectiveDirectTarget(tierCfg, userId) {
  const uid = String(userId || '').toUpperCase();
  if (tierCfg?.tier === 1 && SALARY_TIER1_APPROVED_DIRECT_FLOOR.has(uid)) {
    return SALARY_TIER1_APPROVED_DIRECT_FLOOR.get(uid);
  }
  if (tierCfg?.tier === 2 && SALARY_TIER2_DIRECT_EXEMPT_USER_IDS.has(uid)) {
    return DIRECT_SALARY_REQUIRED;
  }
  return tierCfg?.directTarget || DIRECT_SALARY_REQUIRED;
}

/**
 * Direct Referral Business: strictly the sum of initial joining/activation package amounts
 * (joiningAmount) of directly sponsored members. Subsequent top-ups and extra deposits are excluded.
 */
async function getDirectVolume(userId) {
  const directs = await User.find({ sponsorId: userId, role: { $ne: 'admin' }, isJoined: true })
    .select('userId joiningAmount totalDeposited isJoined')
    .lean();
  const volume = directs.reduce((sum, u) => {
    const amt = Number(u.joiningAmount ?? (u.isJoined ? 10 : 0));
    return sum + (amt > 0 ? amt : 0);
  }, 0);
  return {
    volume: Number(volume.toFixed(8)),
    directCount: directs.length,
    activeDirectCount: directs.filter((u) => u.isJoined && (Number(u.joiningAmount || 0) > 0 || Number(u.totalDeposited || 0) > 0)).length,
  };
}

/**
 * Daily Salary (Divided Monthly Salary) — based on downline Team Business (sum of totalDeposited)
 * AND personal direct referral business (minimum $500 USDT).
 * Highest matching tier only (not stacked). The monthly salary is divided across 30 days and paid daily
 * (e.g. $180 / 30 = $6.00 USDT/day) while team volume still qualifies and direct volume >= $500.
 * Achieving any tier unlocks daily withdrawals.
 */
const SALARY_PLAN = [
  { tier: 1, target: 3000, directTarget: 500, monthly: 180, daily: 6.0 },
  { tier: 2, target: 5000, directTarget: 1000, monthly: 270, daily: 9.0 },
  { tier: 3, target: 7000, directTarget: 1500, monthly: 450, daily: 15.0 },
  { tier: 4, target: 10000, directTarget: 2000, monthly: 600, daily: 20.0 },
  { tier: 5, target: 15000, directTarget: 2500, monthly: 750, daily: 25.0 },
  { tier: 6, target: 20000, directTarget: 3000, monthly: 1000, daily: 33.33 },
];

function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function currentPeriodKey(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function resolveSalaryTier(volume, directVolume = 0, userId = null) {
  const vol = Number(volume || 0);
  const dVol = Number(directVolume || 0);
  let current = null;
  for (const cfg of SALARY_PLAN) {
    if (vol >= cfg.target && dVol >= effectiveDirectTarget(cfg, userId)) {
      current = cfg;
    }
  }
  const next =
    SALARY_PLAN.find((c) => vol < c.target || dVol < effectiveDirectTarget(c, userId)) || null;
  const tier1DirectReq = effectiveDirectTarget(SALARY_PLAN[0], userId);
  const directQualified = dVol >= tier1DirectReq;
  // Both team volume >= tier target AND direct referral volume >= tier directTarget required
  const unlocked = !!current && directQualified;
  return {
    current,
    next,
    unlocked,
    teamQualified: vol >= SALARY_PLAN[0].target,
    directQualified,
    directVolume: dVol,
    directRequired: tier1DirectReq,
    directRemaining: Math.max(0, Number((tier1DirectReq - dVol).toFixed(2))),
  };
}

/**
 * Credit one daily installment of salary (e.g. $6.00/day for Tier 1).
 * Idempotent: exactly once per calendar day per member.
 */
async function creditDailySalary(user, tierCfg, teamVolume, day = todayKey()) {
  if (!user || isSalaryDisabled(user.userId)) return null;
  const amt = Number(tierCfg.daily || Number((tierCfg.monthly / 30).toFixed(8)));
  if (amt <= 0) return null;

  // Idempotent: never pay same day twice
  const already = await Transaction.findOne({
    userId: user.userId,
    type: 'salary_income',
    'meta.salaryDay': day,
    status: 'success',
  }).lean();
  if (already) return null;

  user.salaryIncome = Number(((user.salaryIncome || 0) + amt).toFixed(8));
  user.totalSalaryIncome = Number(((user.totalSalaryIncome || 0) + amt).toFixed(8));
  user.incomeBalance = Number((user.incomeBalance + amt).toFixed(8));
  user.totalEarnings = Number((user.totalEarnings + amt).toFixed(8));
  user.salaryTier = Math.max(Number(user.salaryTier || 0), tierCfg.tier);
  user.lastSalaryDay = day;
  user.lastSalaryPeriod = currentPeriodKey();
  user.lastSalaryPaidAt = new Date();
  user.dailyWithdrawUnlocked = true;
  await user.save();

  await Transaction.create({
    userId: user.userId,
    type: 'salary_income',
    amount: amt,
    balanceAfter: user.incomeBalance,
    status: 'success',
    description: `Daily Salary tier ${tierCfg.tier}: ${amt} USDT/day ($${tierCfg.monthly}/mo) · team business $${teamVolume} (day ${day})`,
    meta: {
      salaryTier: tierCfg.tier,
      target: tierCfg.target,
      monthly: tierCfg.monthly,
      daily: amt,
      teamVolume,
      salaryDay: day,
      salaryPeriod: currentPeriodKey(),
      autoDaily: true,
    },
    createdBy: 'system',
  });

  return { tier: tierCfg.tier, amount: amt, monthly: tierCfg.monthly, teamVolume, day };
}

/** Backwards-compatible alias */
async function creditMonthlySalary(user, tierCfg, teamVolume, period) {
  return creditDailySalary(user, tierCfg, teamVolume);
}

/** Sync unlock / upgrade / relock state on a user document and return whether it changed. */
function syncUserSalaryState(user, { current, unlocked, directQualified, day }) {
  let dirty = false;

  if (unlocked && current) {
    const prevTier = Number(user.salaryTier || 0);
    const wasUnlocked = !!user.dailyWithdrawUnlocked && prevTier > 0;

    if (!wasUnlocked) {
      user.dailyWithdrawUnlocked = true;
      user.salaryTier = current.tier;
      user.salaryUnlockedDay = day;
      user.salaryTierUpgradedDay = null;
      user.salaryPreviousTier = 0;
      user.salaryPopupDismissed = false;
      if (current.tier >= 2) {
        user.salaryTier2PopupDismissed = false;
      }
      dirty = true;
    } else if (prevTier !== current.tier) {
      if (prevTier < current.tier && user.salaryTierUpgradedDay !== day) {
        user.salaryPreviousTier = prevTier;
        user.salaryTierUpgradedDay = day;
      }
      if (prevTier < 2 && current.tier >= 2) {
        user.salaryTier2PopupDismissed = false;
      }
      user.salaryTier = current.tier;
      dirty = true;
    } else if (!user.dailyWithdrawUnlocked) {
      user.dailyWithdrawUnlocked = true;
      dirty = true;
    }
  } else if (!directQualified && (user.dailyWithdrawUnlocked || Number(user.salaryTier || 0) > 0)) {
    user.dailyWithdrawUnlocked = false;
    user.salaryTier = 0;
    user.salaryUnlockedDay = null;
    user.salaryTierUpgradedDay = null;
    user.salaryPreviousTier = 0;
    dirty = true;
  }

  return dirty;
}

/** Send in-app notification when a member unlocks Tier 1 Salary for the first time. */
async function notifyTier1Unlock(user, current) {
  if (!user?.userId || !current || current.tier < 1) return;
  try {
    await Notification.create({
      userId: user.userId,
      title: '🏆 Certificate of Achievement — Salary Achiever (Tier 1)!',
      message: `Congratulations ${user.name} (${user.userId})! You achieved Salary Tier ${current.tier} ($${Number(current.daily).toFixed(2)} USDT/day · $${current.monthly}/month) and 24/7 Daily Withdrawals are now unlocked. Daily salary payouts start tomorrow.`,
      isRead: false,
      isGlobal: false,
      createdBy: 'system',
    });
  } catch (err) {
    console.error('[salary tier1 notification]', err.message);
  }
}

/** Send in-app notification when a member unlocks Tier 2 (2nd Salary) for the first time in a climb. */
async function notifyTier2Unlock(user, current) {
  if (!user?.userId || !current || current.tier < 2) return;
  try {
    await Notification.create({
      userId: user.userId,
      title: '🏆 Certificate of Achievement — 2nd Salary Unlocked (Tier 2)!',
      message: `Congratulations ${user.name} (${user.userId})! You achieved your 2nd Salary (Tier ${current.tier}: $${Number(current.daily).toFixed(2)} USDT/day · $${current.monthly}/month). Distribution at this rate starts tomorrow.`,
      isRead: false,
      isGlobal: false,
      createdBy: 'system',
    });
  } catch (err) {
    console.error('[salary tier2 notification]', err.message);
  }
}

/** Resolve which tier (if any) can be paid on `day`: new unlocks or tier upgrades start the next day. */
function selectPayableTierForDay(user, current, day) {
  if (!current) return null;
  if (user.lastSalaryDay === day) return null;
  if (user.salaryUnlockedDay === day) return null;

  if (user.salaryTierUpgradedDay === day && Number(user.salaryPreviousTier || 0) > 0) {
    return SALARY_PLAN.find((t) => t.tier === Number(user.salaryPreviousTier)) || null;
  }

  return current;
}

/**
 * Unlock daily WD if both team business and direct referral business qualify;
 * credit today's daily salary installment if due (new unlocks/upgrades start the next day).
 */
async function evaluateSalaryForUser(userId, { paySalary = true, day = todayKey() } = {}) {
  if (!userId || userId === 'GW0000001' || userId === 'ADMIN' || isSalaryDisabled(userId)) {
    return { paid: null, volume: 0, directVolume: 0, unlocked: false };
  }

  const user = await User.findOne({ userId, isBlocked: false });
  if (!user || user.role === 'admin') {
    return { paid: null, volume: 0, directVolume: 0, unlocked: false };
  }

  const { volume, teamSize } = await getTeamVolume(userId);
  const { volume: directVolume, directCount } = await getDirectVolume(userId);
  const { current, next, unlocked, directQualified, directRemaining } = resolveSalaryTier(volume, directVolume, userId);

  const prevTierBeforeSync = Number(user.salaryTier || 0);
  if (syncUserSalaryState(user, { current, unlocked, directQualified, day })) {
    await user.save();
    if (unlocked && prevTierBeforeSync === 0 && current?.tier >= 1) {
      await notifyTier1Unlock(user, current);
    }
    if (unlocked && prevTierBeforeSync < 2 && current?.tier >= 2) {
      await notifyTier2Unlock(user, current);
    }
  }

  let paid = null;
  if (paySalary && unlocked && current) {
    const payableTier = selectPayableTierForDay(user, current, day);
    if (payableTier) {
      paid = await creditDailySalary(user, payableTier, volume, day);
    }
  }

  const salaryPopupEligible = Number(volume || 0) >= 3000 && Number(directVolume || 0) >= DIRECT_SALARY_REQUIRED;
  const salaryTier2PopupEligible = Number(volume || 0) >= 5000 && Number(directVolume || 0) >= 1000;

  return {
    paid,
    volume,
    teamSize,
    directVolume,
    directCount,
    directRequired: DIRECT_SALARY_REQUIRED,
    directQualified,
    directRemaining,
    salaryTier: unlocked ? (user.salaryTier || current?.tier || 0) : 0,
    dailyWithdrawUnlocked: !!user.dailyWithdrawUnlocked,
    unlocked,
    startsTomorrow:
      unlocked && (user.salaryUnlockedDay === day || user.salaryTierUpgradedDay === day),
    salaryPopupEligible,
    salaryPopupDismissed: !!user.salaryPopupDismissed,
    salaryTier2PopupEligible,
    salaryTier2PopupDismissed: !!user.salaryTier2PopupDismissed,
    current,
    next,
  };
}

/** After a deposit/join, re-check all uplines for salary unlock (daily payouts start the next day). */
async function evaluateSalaryUpChain(memberUserId, { day = todayKey() } = {}) {
  const member = await User.findOne({ userId: memberUserId }).select('sponsorId');
  if (!member?.sponsorId) return { chain: [] };

  const chain = [];
  let sid = member.sponsorId;
  const seen = new Set();

  while (sid && sid !== 'GW0000001' && sid !== 'ADMIN' && !seen.has(sid)) {
    seen.add(sid);
    const result = await evaluateSalaryForUser(sid, { paySalary: false, day });
    chain.push({ userId: sid, ...result });
    const up = await User.findOne({ userId: sid }).select('sponsorId');
    sid = up?.sponsorId || null;
  }

  return { chain };
}

/** Compute team & direct volume in memory from a preloaded sponsor adjacency map. */
function computeVolumesFromMap(userId, bySponsor) {
  const queue = [userId];
  const seen = new Set([userId]);
  let volume = 0;

  for (let i = 0; i < queue.length; i += 1) {
    const current = queue[i];
    const kids = bySponsor.get(current) || [];
    for (const kid of kids) {
      if (seen.has(kid.userId)) continue;
      seen.add(kid.userId);
      volume += Number(kid.totalDeposited || 0);
      queue.push(kid.userId);
    }
  }

  const directs = (bySponsor.get(userId) || []).filter((u) => u.isJoined);
  let directVolume = 0;
  for (const d of directs) {
    const amt = Number(d.joiningAmount ?? (d.isJoined ? 10 : 0));
    if (amt > 0) directVolume += amt;
  }

  return {
    volume: Number(volume.toFixed(8)),
    directVolume: Number(directVolume.toFixed(8)),
  };
}

/** Daily cron pass: pay daily salary installment for all qualified members (once per calendar day). */
async function runDailySalaryPass({ createdBy = 'cron', day = todayKey() } = {}) {
  const [allUsers, paidTodayDocs] = await Promise.all([
    User.find({ role: { $ne: 'admin' } })
      .select(
        'userId sponsorId totalDeposited joiningAmount isJoined isBlocked dailyWithdrawUnlocked salaryTier lastSalaryDay salaryUnlockedDay salaryTierUpgradedDay salaryPreviousTier'
      )
      .lean(),
    Transaction.find({
      type: 'salary_income',
      'meta.salaryDay': day,
      status: 'success',
    })
      .select('userId')
      .lean(),
  ]);

  const bySponsor = new Map();
  for (const u of allUsers) {
    if (!u.sponsorId) continue;
    if (!bySponsor.has(u.sponsorId)) bySponsor.set(u.sponsorId, []);
    bySponsor.get(u.sponsorId).push(u);
  }

  const paidTodaySet = new Set(paidTodayDocs.map((d) => d.userId));
  const activeUsers = allUsers.filter(
    (u) => !u.isBlocked && u.isJoined && u.userId !== 'GW0000001' && u.userId !== 'ADMIN' && !isSalaryDisabled(u.userId)
  );

  const results = { day, checked: 0, paid: 0, unlocked: 0, errors: [] };

  for (const u of activeUsers) {
    try {
      results.checked += 1;
      const { volume, directVolume } = computeVolumesFromMap(u.userId, bySponsor);
      const { current, unlocked, directQualified } = resolveSalaryTier(volume, directVolume, u.userId);

      if (unlocked) results.unlocked += 1;

      const needsUnlockSync =
        unlocked && (!u.dailyWithdrawUnlocked || Number(u.salaryTier || 0) !== current.tier);
      const needsRelockSync =
        !unlocked && !directQualified && (u.dailyWithdrawUnlocked || Number(u.salaryTier || 0) > 0);
      const preSimulatedUser = { ...u };
      if (needsUnlockSync || needsRelockSync) {
        syncUserSalaryState(preSimulatedUser, { current, unlocked, directQualified, day });
      }
      const payableTier = unlocked && !paidTodaySet.has(u.userId)
        ? selectPayableTierForDay(preSimulatedUser, current, day)
        : null;

      if (!needsUnlockSync && !needsRelockSync && !payableTier) {
        continue;
      }

      const userDoc = await User.findOne({ userId: u.userId, isBlocked: false });
      if (!userDoc || userDoc.role === 'admin') continue;

      const prevTierBeforeSync = Number(userDoc.salaryTier || 0);
      if (syncUserSalaryState(userDoc, { current, unlocked, directQualified, day })) {
        await userDoc.save();
        if (unlocked && prevTierBeforeSync === 0 && current?.tier >= 1) {
          await notifyTier1Unlock(userDoc, current);
        }
        if (unlocked && prevTierBeforeSync < 2 && current?.tier >= 2) {
          await notifyTier2Unlock(userDoc, current);
        }
      }

      if (unlocked && !paidTodaySet.has(u.userId)) {
        const finalTier = selectPayableTierForDay(userDoc, current, day);
        if (finalTier) {
          const paid = await creditDailySalary(userDoc, finalTier, volume, day);
          if (paid) results.paid += 1;
        }
      }
    } catch (err) {
      results.errors.push({ userId: u.userId, message: err.message });
    }
  }

  results.createdBy = createdBy;
  return { success: true, ...results };
}

/** Backwards-compatible alias for existing cron callers */
const runMonthlySalaryPass = runDailySalaryPass;

async function getSalaryStatus(userId) {
  const user = await User.findOne({ userId });
  if (!user) return null;

  const { volume, teamSize } = await getTeamVolume(userId);
  const { volume: directVolume, directCount } = await getDirectVolume(userId);
  const { current, next, unlocked, directQualified, directRemaining } = resolveSalaryTier(volume, directVolume, userId);
  const day = todayKey();
  const period = currentPeriodKey();
  const paidToday = user.lastSalaryDay === day;

  const tiers = SALARY_PLAN.map((t) => {
    const reqDirect = effectiveDirectTarget(t, userId);
    const hitTeam = volume >= t.target;
    const hitDirect = directVolume >= reqDirect;
    const hitBoth = hitTeam && hitDirect;
    return {
      ...t,
      directTarget: reqDirect,
      unlocked: hitBoth,
      teamQualified: hitTeam,
      directQualified: hitDirect,
      directRemaining: Math.max(0, Number((reqDirect - directVolume).toFixed(2))),
      isCurrent: unlocked && current?.tier === t.tier,
      progressPercent: Math.min(100, Number(((volume / t.target) * 100).toFixed(2))),
    };
  });

  const disabled = isSalaryDisabled(userId);
  const salaryPopupEligible =
    !disabled &&
    (!!user.forceSalaryPopup ||
      (Number(volume || 0) >= 3000 && Number(directVolume || 0) >= effectiveDirectTarget(SALARY_PLAN[0], userId)));
  const tier2DirectReq = effectiveDirectTarget(SALARY_PLAN[1], userId);
  const salaryTier2PopupEligible =
    !disabled && Number(volume || 0) >= 5000 && Number(directVolume || 0) >= tier2DirectReq;

  return {
    salaryTier: !disabled && unlocked ? (current?.tier || user.salaryTier || 0) : 0,
    teamVolume: volume,
    teamSize,
    directVolume,
    directCount,
    directRequired: DIRECT_SALARY_REQUIRED,
    directQualified,
    directRemaining,
    unlocked: !disabled && unlocked,
    salaryPopupEligible,
    salaryPopupDismissed: disabled ? true : !!user.salaryPopupDismissed,
    salaryTier2PopupEligible,
    salaryTier2PopupDismissed: disabled ? true : !!user.salaryTier2PopupDismissed,
    totalSalaryIncome: user.totalSalaryIncome || 0,
    salaryMonthsPaid: user.salaryMonthsPaid || 0,
    lastSalaryDay: user.lastSalaryDay || null,
    lastSalaryPaidAt: user.lastSalaryPaidAt || null,
    currentDay: day,
    currentPeriod: period,
    paidToday,
    paidThisMonth: paidToday, // compatibility
    startsTomorrow: !disabled && unlocked && (user.salaryUnlockedDay === day || user.salaryTierUpgradedDay === day),
    salaryUnlockedDay: disabled ? null : (user.salaryUnlockedDay || null),
    salaryTierUpgradedDay: disabled ? null : (user.salaryTierUpgradedDay || null),
    dailyWithdrawUnlocked: !disabled && !!user.dailyWithdrawUnlocked,
    currentTier: disabled ? null : current,
    nextTier: disabled ? null : next,
    remainingToNext: disabled ? 0 : (next ? Math.max(0, Number((next.target - volume).toFixed(2))) : 0),
    remainingDirectToNext: disabled
      ? 0
      : next
        ? Math.max(0, Number((effectiveDirectTarget(next, userId) - directVolume).toFixed(2)))
        : 0,
    dailyAmount: !disabled && unlocked && current ? current.daily : 0,
    monthlyAmount: !disabled && unlocked && current ? current.monthly : 0,
    tiers,
  };
}

module.exports = {
  SALARY_PLAN,
  DIRECT_SALARY_REQUIRED,
  todayKey,
  currentPeriodKey,
  getDirectVolume,
  resolveSalaryTier,
  syncUserSalaryState,
  selectPayableTierForDay,
  creditDailySalary,
  creditMonthlySalary,
  evaluateSalaryForUser,
  evaluateSalaryUpChain,
  runDailySalaryPass,
  runMonthlySalaryPass,
  getSalaryStatus,
};
