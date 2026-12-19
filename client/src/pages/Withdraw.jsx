import { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { mustContactForWithdraw, WITHDRAW_CONTACT } from '../constants/withdrawContactGate';

export default function Withdraw() {
  const { user, refreshUser } = useAuth();
  const [info, setInfo] = useState(null);
  const [amount, setAmount] = useState('');
  const [trx, setTrx] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const gated = mustContactForWithdraw(user?.userId);

  async function load() {
    const { data } = await api.get('/wallet/info');
    setInfo(data);
  }

  useEffect(() => {
    load().catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (gated) {
      setErr(WITHDRAW_CONTACT.message);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/wallet/withdraw', {
        amount: Number(amount),
        transactionPassword: trx,
      });
      refreshUser(data.user);
      setMsg(data.message);
      setAmount('');
      setTrx('');
      await load();
    } catch (error) {
      setErr(error.response?.data?.message || 'Withdraw failed');
    } finally {
      setLoading(false);
    }
  }

  const feePct = Number(info?.withdrawFeePercent ?? 10);
  const minWd = info?.withdrawMin ?? 10;
  const processHrs = info?.withdrawProcessingHours || '24-48';
  const incomeAvail = Number(info?.incomeBalance ?? user?.incomeBalance ?? 0);
  const amt = Number(amount) || 0;
  const feePreview = Number(((amt * feePct) / 100).toFixed(2));
  const netPreview = Number(Math.max(0, amt - feePreview).toFixed(2));
  const weeklyTarget = info?.weeklyDirectTarget;

  return (
    <div>
      <h1 className="page-title">Withdraw Income</h1>
      <p className="page-sub">
        Income balance only · Min ${minWd} · Fee {feePct}% · Process {processHrs}h
      </p>

      <form className="card" style={{ padding: '1.25rem', maxWidth: 520 }} onSubmit={submit}>
        {err && <div className="alert alert-error">{err}</div>}
        {msg && <div className="alert alert-success">{msg}</div>}

        {weeklyTarget && weeklyTarget.active && (
          <div
            className="alert"
            style={{
              marginBottom: '1rem',
              background: weeklyTarget.qualified ? 'rgba(74, 222, 128, 0.1)' : 'rgba(245, 158, 11, 0.12)',
              borderColor: weeklyTarget.qualified ? 'rgba(74, 222, 128, 0.4)' : 'rgba(245, 158, 11, 0.45)',
              color: weeklyTarget.qualified ? '#4ade80' : '#fbbf24',
              fontSize: '0.88rem',
            }}
          >
            {!weeklyTarget.active ? (
              <>
                ℹ️ <strong>Starts Sunday (2026-12-20):</strong> Weekly <strong>${weeklyTarget.required.toFixed(2)}</strong>{' '}
                new Direct Referral Business target required for withdrawals (this week:{' '}
                <strong>${weeklyTarget.achieved.toFixed(2)}</strong> / ${weeklyTarget.required.toFixed(2)}).
              </>
            ) : weeklyTarget.qualified ? (
              <>
                ✓ Weekly Direct Target Met: <strong>${weeklyTarget.achieved.toFixed(2)}</strong> / $
                {weeklyTarget.required.toFixed(2)} (this week since Monday)
              </>
            ) : (
              <>
                ⚠️ <strong>Weekly Direct Target Required:</strong> ${weeklyTarget.achieved.toFixed(2)} / $
                {weeklyTarget.required.toFixed(2)} — Complete{' '}
                <strong>${weeklyTarget.remaining.toFixed(2)}</strong> more in new Direct Referral Business this
                week (resets every Monday) to withdraw.
              </>
            )}
          </div>
        )}

        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          For Fund Balance principal use <strong>Refund Fund</strong> (20% fee). Max 2 withdraws/refunds per day (UTC).
        </p>

        <p>
          Income available: <strong>${incomeAvail.toFixed(2)}</strong>
        </p>
        <p style={{ color: 'var(--text-muted)', wordBreak: 'break-all' }}>
          Payout wallet: {user?.walletAddress}
        </p>
        <p style={{ color: 'var(--warning)', fontSize: '0.85rem' }}>
          Requests are processed in {processHrs} hours.
        </p>

        <div className="field">
          <label className="label">Amount (before fee)</label>
          <input
            className="input"
            type="number"
            min={minWd}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        {amt >= minWd && (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Fee {feePct}% = ${feePreview.toFixed(2)} · You receive ≈ ${netPreview.toFixed(2)}
          </p>
        )}
        <div className="field">
          <label className="label">Transaction Password</label>
          <input className="input" type="password" value={trx} onChange={(e) => setTrx(e.target.value)} required />
        </div>
        {gated && (
          <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
            {WITHDRAW_CONTACT.message}
            <div style={{ marginTop: '0.5rem' }}>
              <a href={`tel:${WITHDRAW_CONTACT.phoneTel}`}>
                Call {WITHDRAW_CONTACT.name}: {WITHDRAW_CONTACT.phone}
              </a>
            </div>
          </div>
        )}
        <button className="btn btn-primary" disabled={loading || !user?.isJoined || gated}>
          {loading ? 'Submitting…' : 'CONFIRM WITHDRAWAL'}
        </button>
        {!user?.isJoined && (
          <p style={{ color: 'var(--warning)' }}>Activate joining before withdrawing.</p>
        )}
      </form>
    </div>
  );
}
