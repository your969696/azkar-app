import React, { useState, useEffect, useMemo } from 'react';
import { getPrayerTimesSync, parseTime } from '../utils/prayer-times';

/* ── Prayer Icons (SVG) ──────────────────────────────────── */
const PrayerIcon = ({ type, size = 20, color = 'currentColor' }) => {
  const s = { width: size, height: size };
  const icons = {
    fajr: (
      <svg {...s} viewBox="0 0 24 24" fill="none">
        <path d="M12 3v2m0 14v2M5.64 7.64l1.42 1.42m9.88 9.88l1.42 1.42M3 12h2m14 0h2M5.64 18.36l1.42-1.42m9.88-9.88l1.42-1.42"
          stroke={color} strokeWidth="1.8" strokeLinecap="round"/>
        <circle cx="12" cy="12" r="4" fill={color} opacity="0.2" stroke={color} strokeWidth="1.5"/>
        <path d="M12 8V5" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
      </svg>
    ),
    sunrise: (
      <svg {...s} viewBox="0 0 24 24" fill="none">
        <path d="M12 10V4M4 16h16M7 16l-3-3m17 0l-3 3" stroke={color} strokeWidth="1.8" strokeLinecap="round"/>
        <path d="M3 20h18" stroke={color} strokeWidth="1.8" strokeLinecap="round" opacity="0.5"/>
        <circle cx="12" cy="13" r="3.5" fill={color} opacity="0.15"/>
      </svg>
    ),
    dhuhr: (
      <svg {...s} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="4.5" fill={color} opacity="0.2" stroke={color} strokeWidth="1.5"/>
        <path d="M12 2.5v2m0 15v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M2.5 12h2m15 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
          stroke={color} strokeWidth="1.8" strokeLinecap="round"/>
      </svg>
    ),
    asr: (
      <svg {...s} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="4" fill={color} opacity="0.15"/>
        <path d="M12 3v2m7.07 5.07l-1.42 1.42M21 12h-2" stroke={color} strokeWidth="1.8" strokeLinecap="round"/>
        <path d="M12 8a4 4 0 0 1 4 4" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeDasharray="2 3"/>
        <path d="M3 20h18" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
      </svg>
    ),
    maghrib: (
      <svg {...s} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="13" r="4" fill={color} opacity="0.15"/>
        <path d="M12 9v4M5 17h14M7.5 17l-2.5-2.5m14 0L16.5 17" stroke={color} strokeWidth="1.8" strokeLinecap="round"/>
        <path d="M3 21h18" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
        <path d="M12 5v2" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity="0.3"/>
      </svg>
    ),
    isha: (
      <svg {...s} viewBox="0 0 24 24" fill="none">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
          fill={color} opacity="0.2" stroke={color} strokeWidth="1.5"/>
        <circle cx="18" cy="6" r="1" fill={color} opacity="0.4"/>
        <circle cx="20" cy="9" r="0.6" fill={color} opacity="0.25"/>
        <circle cx="16" cy="4" r="0.5" fill={color} opacity="0.2"/>
      </svg>
    ),
  };
  return icons[type] || null;
};

/* ── Constants ────────────────────────────────────────────── */
const PRAYERS = [
  { key: 'Fajr',    label: 'الفجر',   icon: 'fajr' },
  { key: 'Sunrise', label: 'الشروق',  icon: 'sunrise' },
  { key: 'Dhuhr',   label: 'الظهر',   icon: 'dhuhr' },
  { key: 'Asr',     label: 'العصر',   icon: 'asr' },
  { key: 'Maghrib', label: 'المغرب',  icon: 'maghrib' },
  { key: 'Isha',    label: 'العشاء',  icon: 'isha' },
];

const DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/* ── Component ────────────────────────────────────────────── */
export default function PrayerTimesBar() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(iv);
  }, []);

  const data = useMemo(() => {
    const pt = getPrayerTimesSync();
    if (!pt) return null;

    const cm = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

    const fmt12 = (t) => {
      if (!t) return '--:--';
      const [hh, mm] = t.split(':').map(Number);
      if (isNaN(hh) || isNaN(mm)) return '--:--';
      const h12 = hh === 0 ? 12 : hh > 12 ? hh - 12 : hh;
      return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    };

    const fmtPeriod = (t) => {
      if (!t) return '';
      const [hh] = t.split(':').map(Number);
      return hh >= 12 ? 'م' : 'ص';
    };

    const items = PRAYERS.map((p) => {
      const raw = pt?.[p.key] || '';
      const parsed = parseTime(raw);
      const mins = parsed?.totalMinutes ?? 0;
      return { ...p, raw, time: fmt12(raw), period: fmtPeriod(raw), mins };
    });

    // Determine active prayer
    let activeIdx = 0;
    for (let i = items.length - 1; i >= 0; i--) {
      if (cm >= items[i].mins && items[i].mins > 0) {
        activeIdx = i;
        break;
      }
    }
    const nextIdx = (activeIdx + 1) % items.length;

    // Progress calculation
    const curMins = items[activeIdx].mins;
    let nextMins = items[nextIdx].mins;
    if (nextMins <= curMins) nextMins += 1440;
    const gap = nextMins - curMins;
    const elapsed = cm - curMins;
    const progress = gap > 0 ? Math.min(100, Math.max(0, (elapsed / gap) * 100)) : 0;

    // Remaining time
    let remaining = nextMins - cm;
    if (remaining < 0) remaining += 1440;
    const remH = Math.floor(remaining / 60);
    const remM = Math.floor(remaining % 60);

    return {
      items,
      activeIdx,
      nextIdx,
      progress,
      remH,
      remM,
      dayName: DAYS_AR[now.getDay()],
      dateStr: now.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long' }),
      nextPrayerName: items[nextIdx]?.label || '',
    };
  }, [now]);

  if (!data) return null;

  return (
    <div className="ptb-container">
      {/* Header: Date + Countdown */}
      <div className="ptb-header">
        <div className="ptb-date">
          <span className="ptb-day">{data.dayName}</span>
          <span className="ptb-date-text">{data.dateStr}</span>
        </div>
        <div className="ptb-countdown">
          <span className="ptb-countdown-label">
            {data.nextPrayerName} بعد
          </span>
          <span className="ptb-countdown-time">
            {data.remH > 0 && <>{data.remH} س و </>}
            {data.remM} د
          </span>
        </div>
      </div>

      {/* Prayer Times Grid */}
      <div className="ptb-grid">
        {data.items.map((prayer, i) => {
          const isActive = i === data.activeIdx;
          const isNext = i === data.nextIdx;
          const isPassed = i < data.activeIdx;

          return (
            <div
              key={prayer.key}
              className={[
                'ptb-item',
                isActive && 'ptb-item--active',
                isNext && 'ptb-item--next',
                isPassed && 'ptb-item--passed',
              ].filter(Boolean).join(' ')}
            >
              <div className="ptb-item-icon">
                <PrayerIcon
                  type={prayer.icon}
                  size={isActive ? 24 : 18}
                  color={
                    isActive
                      ? '#d4a853'
                      : isPassed
                        ? 'rgba(255,255,255,0.2)'
                        : 'rgba(255,255,255,0.55)'
                  }
                />
              </div>
              <span className="ptb-item-label">{prayer.label}</span>
              <span className="ptb-item-time">{prayer.time}</span>
              <span className="ptb-item-ampm">{prayer.period}</span>
              {isActive && <span className="ptb-item-dot" />}
            </div>
          );
        })}
      </div>

      {/* Progress Bar */}
      <div className="ptb-progress-track">
        <div
          className="ptb-progress-fill"
          style={{ width: `${data.progress}%` }}
        />
      </div>
    </div>
  );
}