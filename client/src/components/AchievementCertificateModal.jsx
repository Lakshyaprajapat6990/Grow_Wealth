import { Link } from 'react-router-dom';

/**
 * Shared Certificate of Achievement Modal used for:
 * - variant="salary1" (1st Salary Tier 1 unlocked)
 * - variant="salary2" (2nd Salary Tier 2+ unlocked)
 * - variant="rank1"   (Rank 1+ Achiever instant reward & certificate)
 */
export default function AchievementCertificateModal({
  variant,
  user,
  teamBusiness = 0,
  directBusiness = 0,
  refLink = '',
  salaryCfg = null,
  rankCfg = null,
  startsTomorrow = false,
  onClose,
}) {
  if (!variant) return null;

  const isRank = variant === 'rank1';
  const isSalary2 = variant === 'salary2';

  const rankNum = Number(rankCfg?.rank || 1);
  const rankTarget = Number(rankCfg?.target || 5000);
  const rankDirectTarget = Number(rankCfg?.directTarget || 650);
  const rankReward = Number(rankCfg?.reward || 150);

  const salTier = Number(salaryCfg?.tier || (isSalary2 ? 2 : 1));
  const salDaily = Number(salaryCfg?.daily || (isSalary2 ? 9 : 6));
  const salMonthly = Number(salaryCfg?.monthly || (isSalary2 ? 270 : 180));
  const salTarget = Number(salaryCfg?.target || (isSalary2 ? 5000 : 3000));

  const borderGold = isRank ? '#fbbf24' : '#f7c02b';
  const bgGradient = isRank
    ? 'radial-gradient(ellipse at top, #231b3d 0%, #0d1224 70%, #050a14 100%)'
    : isSalary2
    ? 'radial-gradient(ellipse at top, #172b4d 0%, #0a1428 70%, #050a14 100%)'
    : 'radial-gradient(ellipse at top, #162544 0%, #0a1120 70%, #050a14 100%)';

  const topKicker = isRank
    ? `Rank ${rankNum} Achievement Award`
    : isSalary2
    ? '2nd Salary Milestone Achieved'
    : 'Official Recognition';

  const badgeText = isRank
    ? `🏆 Rank ${rankNum} Achiever · $${rankReward} USDT Instant Reward`
    : isSalary2
    ? `🌟 2nd Salary Achieved · Tier ${salTier} ($${salDaily.toFixed(2)}/day)`
    : `🌟 Tier ${salTier} Daily Salary ($${salDaily.toFixed(2)}/day)`;

  const descriptionText = isRank ? (
    <>
      In recognition of your extraordinary leadership and team milestone achievement as an official{' '}
      <strong>Rank {rankNum} Achiever</strong> at Grow Wealth. Your instant{' '}
      <strong>${rankReward} USDT Rank Reward</strong> has been credited directly to your Income Balance!
    </>
  ) : isSalary2 ? (
    <>
      In recognition of your outstanding growth and commitment in achieving your{' '}
      <strong>Second Salary (Tier {salTier})</strong> in the <strong>Grow Wealth Daily Salary Program</strong>{' '}
      with <strong>Daily Withdrawals</strong> active.
    </>
  ) : (
    <>
      In recognition of your outstanding leadership, dedication, and commitment in successfully completing
      both milestones to unlock the <strong>Grow Wealth Daily Salary Program</strong> and{' '}
      <strong>Daily Withdrawals</strong>.
    </>
  );

  const milestone1Subtitle = isRank
    ? `Downline Team Business (Min $${rankTarget.toLocaleString()})`
    : `Downline Team Business (Min $${salTarget.toLocaleString()})`;

  const milestone2Subtitle = isRank
    ? `Direct Referral Business (Min $${rankDirectTarget.toLocaleString()} · 13%)`
    : 'Direct Referral Business (Min $500)';

  const whatsappText = isRank
    ? `🏆 *RANK ${rankNum} ACHIEVER CERTIFICATE — GROW WEALTH* 🏆\n\nProud to share that I (${user?.name} · ID: ${user?.userId}) have officially achieved *Rank ${rankNum}* and received an instant *$${rankReward} USDT Reward* in Grow Wealth!\n\n👥 Downline Team: $${teamBusiness.toFixed(2)} USDT\n🎯 Direct Business: $${directBusiness.toFixed(2)} USDT\n\nJoin my growing team: ${refLink}`
    : isSalary2
    ? `🏆 *2ND SALARY ACHIEVEMENT CERTIFICATE — GROW WEALTH* 🏆\n\nI (${user?.name} · ID: ${user?.userId}) have officially achieved my *2nd Salary (Tier ${salTier}: $${salDaily.toFixed(2)} USDT/day = $${salMonthly}/Month)* at Grow Wealth!\n\n👥 Downline Team: $${teamBusiness.toFixed(2)} USDT\n🎯 Direct Business: $${directBusiness.toFixed(2)} USDT\n\nJoin my winning team: ${refLink}`
    : `🏆 *CERTIFICATE OF ACHIEVEMENT — GROW WEALTH* 🏆\n\nI have officially unlocked the *Daily Salary Program* ($${salDaily.toFixed(2)} USDT/day = $${salMonthly}/Month) and *Daily Withdrawals* at Grow Wealth!\n\n👥 Downline Team: $${teamBusiness.toFixed(2)} USDT\n🎯 Direct Business: $${directBusiness.toFixed(2)} USDT\n\nJoin my winning team: ${refLink}`;

  const targetRoute = isRank ? '/rank-rewards' : '/salary-income';
  const targetLabel = isRank ? 'View Rank Rewards →' : 'View Salary Income →';

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(5, 9, 18, 0.92)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        padding: '1rem',
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: '620px',
          width: '100%',
          background: bgGradient,
          border: `2px solid ${borderGold}`,
          borderRadius: '24px',
          boxShadow: '0 30px 80px -10px rgba(247, 192, 43, 0.45), inset 0 0 0 2px rgba(247, 192, 43, 0.3)',
          padding: '2.4rem 1.85rem',
          textAlign: 'center',
          position: 'relative',
          maxHeight: '94vh',
          overflowY: 'auto',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            background: 'rgba(255, 255, 255, 0.08)',
            border: 'none',
            color: '#aaa',
            borderRadius: '50%',
            width: 32,
            height: 32,
            cursor: 'pointer',
            fontSize: '1.1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          ✕
        </button>

        {/* Top Center: Official Grow Wealth Logo */}
        <div style={{ textAlign: 'center', marginBottom: '0.85rem' }}>
          <div
            style={{
              display: 'inline-block',
              padding: '6px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(247, 192, 43, 0.25) 0%, rgba(247, 192, 43, 0.02) 70%)',
              boxShadow: '0 0 25px rgba(247, 192, 43, 0.45)',
            }}
          >
            <img
              src="/logo.png"
              alt="Grow Wealth"
              style={{
                width: 76,
                height: 76,
                objectFit: 'contain',
                display: 'block',
                margin: '0 auto',
                filter: 'drop-shadow(0 0 10px rgba(247,192,43,0.65))',
              }}
            />
          </div>
          <div
            style={{
              fontSize: '0.74rem',
              color: '#f7c02b',
              letterSpacing: '0.22em',
              fontWeight: 800,
              marginTop: '0.5rem',
              textTransform: 'uppercase',
            }}
          >
            Grow Wealth Global
          </div>
        </div>

        {/* Certificate Header */}
        <div
          style={{
            fontSize: '0.82rem',
            color: '#e2e8f0',
            letterSpacing: '0.25em',
            fontWeight: 600,
            textTransform: 'uppercase',
            marginBottom: '0.2rem',
          }}
        >
          {topKicker}
        </div>
        <h2
          style={{
            color: '#f7c02b',
            margin: '0 0 0.5rem',
            fontSize: '1.9rem',
            fontFamily: "'Georgia', 'Times New Roman', serif",
            letterSpacing: '0.08em',
            fontWeight: 900,
            textTransform: 'uppercase',
            textShadow: '0 0 20px rgba(247, 192, 43, 0.5)',
          }}
        >
          Certificate of Achievement
        </h2>

        <div
          style={{
            display: 'inline-block',
            background: 'rgba(247, 192, 43, 0.16)',
            border: '1px solid rgba(247, 192, 43, 0.5)',
            color: '#fbbf24',
            borderRadius: 999,
            padding: '0.25rem 0.9rem',
            fontSize: '0.8rem',
            fontWeight: 800,
            marginBottom: '0.75rem',
          }}
        >
          {badgeText}
        </div>

        <div
          style={{
            fontSize: '0.92rem',
            fontStyle: 'italic',
            color: '#cbd5e1',
            marginBottom: '0.35rem',
            fontFamily: "'Georgia', serif",
          }}
        >
          Proudly Presented to :
        </div>

        <div
          style={{
            fontSize: '1.65rem',
            fontWeight: 800,
            color: '#ffffff',
            fontFamily: "'Georgia', serif",
            textShadow: '0 0 14px rgba(247, 192, 43, 0.45)',
            marginBottom: '0.2rem',
          }}
        >
          {user?.name || 'Valued Member'}
        </div>
        <div
          style={{
            fontSize: '0.85rem',
            color: '#f7c02b',
            fontWeight: 700,
            letterSpacing: '0.05em',
            marginBottom: '1rem',
          }}
        >
          User ID: {user?.userId}
        </div>

        <p
          style={{
            color: '#cbd5e1',
            fontSize: '0.88rem',
            lineHeight: 1.55,
            margin: '0 auto 1.35rem',
            maxWidth: 490,
          }}
        >
          {descriptionText}
        </p>

        {/* Milestone Verification Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.75rem',
            marginBottom: '1.25rem',
            textAlign: 'left',
          }}
        >
          <div
            style={{
              background: 'rgba(74, 222, 128, 0.08)',
              border: '1px solid rgba(74, 222, 128, 0.45)',
              borderRadius: '12px',
              padding: '0.85rem 1rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.74rem', color: '#4ade80', fontWeight: 800, textTransform: 'uppercase' }}>
                ✓ Milestone 1
              </span>
              <span
                style={{
                  fontSize: '0.7rem',
                  background: 'rgba(74, 222, 128, 0.2)',
                  color: '#4ade80',
                  padding: '0.1rem 0.45rem',
                  borderRadius: 999,
                  fontWeight: 700,
                }}
              >
                COMPLETED
              </span>
            </div>
            <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#fff', marginTop: '0.25rem' }}>
              ${teamBusiness.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT
            </div>
            <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.15rem' }}>{milestone1Subtitle}</div>
          </div>

          <div
            style={{
              background: 'rgba(74, 222, 128, 0.08)',
              border: '1px solid rgba(74, 222, 128, 0.45)',
              borderRadius: '12px',
              padding: '0.85rem 1rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.74rem', color: '#4ade80', fontWeight: 800, textTransform: 'uppercase' }}>
                ✓ Milestone 2
              </span>
              <span
                style={{
                  fontSize: '0.7rem',
                  background: 'rgba(74, 222, 128, 0.2)',
                  color: '#4ade80',
                  padding: '0.1rem 0.45rem',
                  borderRadius: 999,
                  fontWeight: 700,
                }}
              >
                COMPLETED
              </span>
            </div>
            <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#fff', marginTop: '0.25rem' }}>
              ${directBusiness.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT
            </div>
            <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.15rem' }}>{milestone2Subtitle}</div>
          </div>
        </div>

        {/* Reward / Benefit Box */}
        <div
          style={{
            background: 'linear-gradient(90deg, rgba(247,192,43,0.16), rgba(74,222,128,0.16))',
            border: '1px solid rgba(247,192,43,0.45)',
            borderRadius: '14px',
            padding: '0.95rem 1.1rem',
            marginBottom: '1.35rem',
            textAlign: 'left',
          }}
        >
          {isRank ? (
            <>
              <div
                style={{
                  color: '#f7c02b',
                  fontWeight: 800,
                  fontSize: '0.86rem',
                  textTransform: 'uppercase',
                  marginBottom: '0.35rem',
                }}
              >
                🎁 Rank {rankNum} Instant Reward Credited:
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  color: '#fff',
                  fontSize: '0.94rem',
                }}
              >
                <div>
                  💰 <strong>Rank {rankNum} Bonus:</strong>{' '}
                  <span style={{ color: '#4ade80', fontWeight: 800 }}>${rankReward.toFixed(2)} USDT</span> (Instant Payout)
                </div>
                <div>
                  🏅 <strong>Status:</strong> <span style={{ color: '#4ade80', fontWeight: 800 }}>Rank {rankNum} Achiever</span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div
                style={{
                  color: '#f7c02b',
                  fontWeight: 800,
                  fontSize: '0.86rem',
                  textTransform: 'uppercase',
                  marginBottom: '0.35rem',
                }}
              >
                🌟 {isSalary2 ? '2nd Salary' : 'Privileges & Salary'} Unlocked:
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  color: '#fff',
                  fontSize: '0.94rem',
                }}
              >
                <div>
                  💰 <strong>{isSalary2 ? `2nd Salary (Tier ${salTier})` : `Tier ${salTier} Daily Salary`}:</strong>{' '}
                  <span style={{ color: '#4ade80', fontWeight: 800 }}>${salDaily.toFixed(2)} USDT / day</span> ($
                  {salMonthly} / mo)
                </div>
                <div>
                  ⚡ <strong>Daily Withdrawals:</strong> <span style={{ color: '#4ade80', fontWeight: 800 }}>Active 24/7</span>
                </div>
              </div>
              {startsTomorrow && (
                <div style={{ marginTop: '0.4rem', fontSize: '0.82rem', color: '#fbbf24' }}>
                  📅 Daily distribution at this rate starts from tomorrow.
                </div>
              )}
            </>
          )}
        </div>

        {/* Certification Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(247, 192, 43, 0.25)',
            paddingTop: '0.85rem',
            marginBottom: '1.35rem',
            fontSize: '0.78rem',
            color: '#94a3b8',
            textAlign: 'left',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div>
            <span style={{ color: '#f7c02b', fontWeight: 700 }}>Certified By:</span> Grow Wealth Global Management
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ color: '#4ade80', fontWeight: 700 }}>BEP-20 Verified</span> &bull; Smart Contract Active
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <a
            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappText)}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary"
            style={{ padding: '0.65rem 1.35rem', fontWeight: 700 }}
          >
            Share on WhatsApp 🚀
          </a>
          <Link
            to={targetRoute}
            className="btn btn-success"
            style={{ padding: '0.65rem 1.35rem', fontWeight: 700 }}
            onClick={onClose}
          >
            {targetLabel}
          </Link>
          <button className="btn btn-ghost" type="button" style={{ padding: '0.65rem 1.15rem' }} onClick={onClose}>
            Continue to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
