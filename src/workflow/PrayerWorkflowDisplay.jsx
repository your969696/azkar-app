import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useWorkflow, STATE } from './PrayerWorkflowProvider';
import './workflow.css';

function fmt(sec) {
  if (!sec || sec <= 0) return '00:00';
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

function fmtMin(m) {
  if (m <= 0) return 'الآن';
  const h = Math.floor(m / 60), mn = Math.floor(m % 60);
  if (h > 0 && mn > 0) return `${h} س و ${mn} د`;
  if (h > 0) return `${h} ساعة`;
  return `${mn} دقيقة`;
}

export default function PrayerWorkflowDisplay() {
  const { state, info, vol, muted, ready, err, actions } = useWorkflow();
  const [cd, setCd] = useState(0);

  useEffect(() => {
    if (state !== STATE.COUNTDOWN || !info) return;
    const up = () => {
      const n = new Date();
      const cm = n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60;
      let u = info.next.m - cm; if (u < 0) u += 1440;
      setCd(Math.max(0, u * 60));
    };
    up();
    const id = setInterval(up, 1000);
    return () => clearInterval(id);
  }, [state, info]);

  if (err) return (
    <div className="wf-card wf-error">
      <span>⚠️</span> <span>{err}</span>
    </div>
  );
  if (!info) return null;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={state}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className={`wf-card wf-${state}`}
      >
        {/* ═══ الانتظار ═══ */}
        {state === STATE.IDLE && (
          <div className="wf-center">
            <div className="wf-big-icon">🕌</div>
            <div className="wf-label">الصلاة القادمة</div>
            <div className="wf-prayer-name">{info.next.label}</div>
            <div className="wf-sub">بعد {fmtMin(info.until)}</div>
            {!ready && <div className="wf-hint">اضغط في أي مكان لتفعيل الصوت</div>}
          </div>
        )}

        {/* ═══ القرآن ═══ */}
        {state === STATE.QURAN && (
          <div className="wf-center">
            <div className="wf-wave-wrap">
              <span className="wf-wave"><i/><i/><i/><i/><i/></span>
            </div>
            <div className="wf-title-green">القرآن الكريم</div>
            <div className="wf-sub">جاري التلاوة...</div>
            <div className="wf-next-badge">{info.next.label} بعد {fmtMin(info.until)}</div>
            <button className="wf-skip" onClick={actions.skip}>تخطي ←</button>
          </div>
        )}

        {/* ═══ العد التنازلي ═══ */}
        {state === STATE.COUNTDOWN && (
          <div className="wf-center">
            <div className="wf-label">العد التنازلي</div>
            <div className="wf-timer">{fmt(cd)}</div>
            <div className="wf-prayer-name">{info.next.label}</div>
            <button className="wf-skip" onClick={actions.skip}>تخطي ←</button>
          </div>
        )}

        {/* ═══ الأذان ═══ */}
        {state === STATE.ADHAN && (
          <div className="wf-center">
            <div className="wf-big-icon wf-pulse-icon">🕌</div>
            <div className="wf-title-purple">الأذان</div>
            <div className="wf-prayer-name">{info.next.label}</div>
            <div className="wf-sub">جاري التشغيل...</div>
            <button className="wf-skip" onClick={actions.skip}>تخطي ←</button>
          </div>
        )}

        {/* ═══ الدعاء ═══ */}
        {state === STATE.DUA && (
          <div className="wf-center">
            <div className="wf-big-icon">🤲</div>
            <div className="wf-title-gold">الدعاء بعد الصلاة</div>
            <div className="wf-dua-text">
              اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ
            </div>
            <button className="wf-skip" onClick={actions.skip}>تخطي ←</button>
          </div>
        )}

        {/* ═══ التحكم بالصوت ═══ */}
        {state !== STATE.IDLE && (
          <div className="wf-vol-bar">
            <button className="wf-vol-btn" onClick={actions.toggleMute}>
              {muted ? '🔇' : '🔊'}
            </button>
            <input
              type="range" min="0" max="1" step="0.1"
              value={muted ? 0 : vol}
              onChange={e => actions.setVolume(parseFloat(e.target.value))}
              className="wf-vol-slider"
            />
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

