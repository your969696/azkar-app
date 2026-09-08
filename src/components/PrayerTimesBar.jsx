import React, { useState, useEffect, useMemo } from 'react';
import { getPrayerTimesSync, parseTime } from '../utils/prayer-times';

const PRAYERS = [
  {
    k: 'Fajr', n: 'الفجر', a: '#7eb8da',
    ico: (c) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="13" r="4" fill={c} opacity=".12" stroke={c} strokeWidth="1.4"/><path d="M12 9V5m0-2v1" stroke={c} strokeWidth="1.4" strokeLinecap="round"/><path d="M5.64 8.64l1.06 1.06m10.6 10.6l1.06 1.06M3 13h2m14 0h2M5.64 17.36l1.06-1.06m10.6-10.6l1.06-1.06" stroke={c} strokeWidth="1.4" strokeLinecap="round" opacity=".6"/><path d="M2 20h20" stroke={c} strokeWidth="1.2" strokeLinecap="round" opacity=".25"/></svg>,
  },
  {
    k: 'Sunrise', n: 'الشروق', a: '#f0a850',
    ico: (c) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="14" r="3.5" fill={c} opacity=".12"/><path d="M12 10.5V5" stroke={c} strokeWidth="1.4" strokeLinecap="round"/><path d="M6.5 16.5l-2-2m15 0l-2 2M4 16.5h16" stroke={c} strokeWidth="1.4" strokeLinecap="round"/><path d="M3 20.5h18" stroke={c} strokeWidth="1.2" strokeLinecap="round" opacity=".3"/></svg>,
  },
  {
    k: 'Dhuhr', n: 'الظهر', a: '#e8c847',
    ico: (c) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4.5" fill={c} opacity=".15" stroke={c} strokeWidth="1.4"/><path d="M12 2.5v2m0 15v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M2.5 12h2m15 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" stroke={c} strokeWidth="1.4" strokeLinecap="round"/></svg>,
  },
  {
    k: 'Asr', n: 'العصر', a: '#d4915a',
    ico: (c) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.5" fill={c} opacity=".1"/><path d="M12 3v2m7.07 5.07l-1.42 1.42M21 12h-2" stroke={c} strokeWidth="1.4" strokeLinecap="round"/><path d="M12 8a4 4 0 014 4" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 2.5"/><path d="M3 20h18" stroke={c} strokeWidth="1.2" strokeLinecap="round" opacity=".25"/></svg>,
  },
  {
    k: 'Maghrib', n: 'المغرب', a: '#c76e6e',
    ico: (c) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="13" r="3.5" fill={c} opacity=".12"/><path d="M5 17h14" stroke={c} strokeWidth="1.4" strokeLinecap="round"/><path d="M7.5 17L5 14.5m14 0L16.5 17" stroke={c} strokeWidth="1.4" strokeLinecap="round"/><path d="M3 21h18" stroke={c} strokeWidth="1.2" strokeLinecap="round" opacity=".25"/></svg>,
  },
  {
    k: 'Isha', n: 'العشاء', a: '#8b7ec8',
    ico: (c) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z" fill={c} opacity=".15" stroke={c} strokeWidth="1.4"/><circle cx="18" cy="6" r=".8" fill={c} opacity=".5"/><circle cx="20" cy="9.5" r=".5" fill={c} opacity=".3"/><circle cx="15.5" cy="4.5" r=".4" fill={c} opacity=".2"/></svg>,
  },
];

const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const fmt12 = (t) => {
  if (!t) return '--:--';
  const [hh, mm] = t.split(':').map(Number);
  if (isNaN(hh) || isNaN(mm)) return '--:--';
  const h12 = hh === 0 ? 12 : hh > 12 ? hh - 12 : hh;
  return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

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

    const items = PRAYERS.map((p) => {
      const raw = pt?.[p.k] || '';
      const parsed = parseTime(raw);
      const mins = parsed?.totalMinutes ?? 0;
      return { ...p, raw, time: fmt12(raw), mins };
    });

    let ai = -1;
    for (let i = items.length - 1; i >= 0; i--) {
      if (cm >= items[i].mins && items[i].mins > 0) { ai = i; break; }
    }
    if (ai === -1) ai = 0;
    const ni = (ai + 1) % items.length;
    const acc = items[ni].a;

    let nm = items[ni].mins;
    let cam = items[ai].mins;
    if (nm <= cam) nm += 1440;
    const gap = nm - cam;
    const el = cm - cam;
    const prog = gap > 0 ? Math.min(100, Math.max(0, (el / gap) * 100)) : 0;

    let rem = nm - cm;
    if (rem < 0) rem += 1440;
    const rH = Math.floor(rem / 60);
    const rM = Math.floor(rem % 60);
    const rS = Math.floor((rem * 60) % 60);

    return { items, ai, ni, acc, prog, rH, rM, rS };
  }, [now]);

  if (!data) return null;

  const { items, ai, ni, acc, prog, rH, rM, rS } = data;

  return (
    <div className="ptb">
      <div className="ptb-card">
        <div className="ptb-line" />

        <div className="ptb-head">
          <div className="ptb-date">
            <span className="ptb-day">{DAYS[now.getDay()]}</span>
            <span className="ptb-dt">{now.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long' })}</span>
          </div>
          <div className="ptb-countdown">
            <span className="ptb-cd-label">
              <span className="ptb-cd-dot" style={{ background: acc, boxShadow: `0 0 6px ${acc}66` }} />
              الصلاة القادمة
            </span>
            <div className="ptb-cd-row">
              <span className="ptb-cd-name" style={{ color: acc }}>{items[ni]?.n}</span>
              <span className="ptb-cd-time" style={{ color: acc }}>
                {rH > 0 && <>{rH}<small>سا</small> </>}
                {String(rM).padStart(2, '0')}<small>د</small>{' '}
                {String(rS).padStart(2, '0')}<small>ث</small>
              </span>
            </div>
          </div>
        </div>

        <div className="ptb-grid">
          {items.map((p, i) => {
            const isActive = i === ai;
            const isNext = i === ni;
            const isPassed = !isActive && !isNext && i < ni;
            const isFuture = !isActive && !isNext && !isPassed;

            let cls = 'ptb-i';
            if (isActive) cls += ' active';
            else if (isNext) cls += ' next';
            else if (isPassed) cls += ' passed';
            else cls += ' future';

            const ic = isActive ? '#e8d5a0' : isNext ? p.a : isPassed ? 'rgba(255,255,255,.15)' : 'rgba(255,255,255,.4)';
            const sz = isActive ? 22 : isNext ? 20 : 16;

            return (
              <div key={p.k} className={cls} style={{ '--accent': p.a, animationDelay: `${i * 0.04}s` }}>
                {isNext && <span className="ptb-ring" />}
                <div className="ptb-ico">
                  <div style={{ width: sz, height: sz }}>{p.ico(ic)}</div>
                </div>
                <span className="ptb-nm" style={isActive ? { color: '#e8d5a0' } : undefined}>{p.n}</span>
                <div className="ptb-tc">
                  <span className="ptb-tm" style={isActive ? { color: '#f0deb5' } : undefined}>{p.time}</span>
                  <span className="ptb-ap">{parseInt(p.time.split(':')[0]) >= 12 ? 'م' : 'ص'}</span>
                </div>
                {isActive && <span className="ptb-tag" style={{ background: 'rgba(232,213,160,.08)', color: '#e8d5a0', border: '1px solid rgba(232,213,160,.1)' }}>الحالية</span>}
                {isNext && <span className="ptb-tag" style={{ background: `${p.a}0d`, color: p.a, border: `1px solid ${p.a}15` }}>القادمة</span>}
              </div>
            );
          })}
        </div>

        <div className="ptb-prog">
          <div className="ptb-prog-fill" style={{ width: `${prog}%`, background: `linear-gradient(90deg,${acc}33,${acc})` }} />
          <div className="ptb-prog-dot" style={{ left: `${prog}%`, background: acc, '--prog-accent': acc }} />
        </div>
      </div>
    </div>
  );
}
