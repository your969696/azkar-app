import React, {
  createContext, useContext, useState, useEffect,
  useRef, useCallback, useMemo,
} from 'react';
import { getPrayerTimesSync, parseTime } from '../utils/prayer-times';

/* ═══ حالات سير العمل ═══ */
export const STATE = {
  IDLE: 'idle',
  QURAN: 'quran',
  COUNTDOWN: 'countdown',
  ADHAN: 'adhan',
  DUA: 'dua',
};

const PRAYERS = [
  { key: 'Fajr',    label: 'الفجر' },
  { key: 'Sunrise', label: 'الشروق' },
  { key: 'Dhuhr',   label: 'الظهر' },
  { key: 'Asr',     label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' },
  { key: 'Isha',    label: 'العشاء' },
];

const Ctx = createContext(null);

/* ═══════════════════════════════════════════════════════════
   الموفّر (Provider)
   ═══════════════════════════════════════════════════════════ */
export function PrayerWorkflowProvider({ children, config = {} }) {

  const cfg = useMemo(() => ({
    quranBefore: 15,
    countdownBefore: 5,
    enableQuran: true,
    enableAdhan: true,
    enableDua: true,
    quranSrc: '',
    adhanSrc: '',
    duaSrc: '',
    defaultVolume: 0.7,
    ...config,
  }), [config]);

  /* ── الحالة ── */
  const [wfState, setWfState] = useState(STATE.IDLE);
  const [now, setNow] = useState(new Date());
  const [info, setInfo] = useState(null);
  const [vol, setVol] = useState(cfg.defaultVolume);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(null);

  /* ── المراجع ── */
  const sRef = useRef(wfState);
  const qRef = useRef(null);
  const aRef = useRef(null);
  const dRef = useRef(null);
  const flags = useRef({ adhan: false, dua: false, key: '' });

  useEffect(() => { sRef.current = wfState; }, [wfState]);

  /* ── الساعة ── */
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  /* ── فتح الصوت بأول تفاعل ── */
  useEffect(() => {
    const fn = () => {
      setReady(true);
      ['click', 'touchstart', 'keydown'].forEach(e => window.removeEventListener(e, fn));
    };
    ['click', 'touchstart', 'keydown'].forEach(e => window.addEventListener(e, fn));
    return () => ['click', 'touchstart', 'keydown'].forEach(e => window.removeEventListener(e, fn));
  }, []);

  /* ── إنشاء عناصر الصوت ── */
  useEffect(() => {
    qRef.current = new Audio();
    aRef.current = new Audio();
    dRef.current = new Audio();
    [qRef, aRef, dRef].forEach(r => {
      if (r.current) { r.current.volume = cfg.defaultVolume; r.current.preload = 'auto'; }
    });
    if (cfg.quranSrc) qRef.current.src = cfg.quranSrc;
    if (cfg.adhanSrc) aRef.current.src = cfg.adhanSrc;
    if (cfg.duaSrc)   dRef.current.src = cfg.duaSrc;
    return () => [qRef, aRef, dRef].forEach(r => {
      if (r.current) { r.current.pause(); r.current.src = ''; r.current = null; }
    });
    // eslint-disable-next-line
  }, []);

  /* ── مزامنة الصوت ── */
  useEffect(() => {
    const v = muted ? 0 : vol;
    [qRef, aRef, dRef].forEach(r => { if (r.current) r.current.volume = v; });
  }, [vol, muted]);

  useEffect(() => { if (qRef.current && cfg.quranSrc) qRef.current.src = cfg.quranSrc; }, [cfg.quranSrc]);
  useEffect(() => { if (aRef.current && cfg.adhanSrc) aRef.current.src = cfg.adhanSrc; }, [cfg.adhanSrc]);
  useEffect(() => { if (dRef.current && cfg.duaSrc)   dRef.current.src = cfg.duaSrc;   }, [cfg.duaSrc]);

  /* ── أدوات مساعدة ── */
  const stopAll = useCallback(() => {
    [qRef, aRef, dRef].forEach(r => {
      if (r.current && !r.current.paused) { r.current.pause(); r.current.currentTime = 0; }
    });
  }, []);

  const safePlay = useCallback(async (r) => {
    if (!r.current || !ready) return false;
    try { r.current.currentTime = 0; await r.current.play(); return true; }
    catch (e) { console.warn('[Workflow] play failed:', e.message); return false; }
  }, [ready]);

  /* ── انتهاء الصوت → انتقال تلقائي ── */
  useEffect(() => {
    const onAEnd = () => { if (sRef.current === STATE.ADHAN) setWfState(cfg.enableDua ? STATE.DUA : STATE.IDLE); };
    const onDEnd = () => { if (sRef.current === STATE.DUA) setWfState(STATE.IDLE); };
    aRef.current?.addEventListener('ended', onAEnd);
    dRef.current?.addEventListener('ended', onDEnd);
    return () => {
      aRef.current?.removeEventListener('ended', onAEnd);
      dRef.current?.removeEventListener('ended', onDEnd);
    };
  }, [cfg.enableDua]);

  /* ═══════════════════════════════════════════════════════════
     المنطق الرئيسي — يعمل كل ثانية
     ═══════════════════════════════════════════════════════════ */
  useEffect(() => {
    const pt = getPrayerTimesSync();
    if (!pt) { setErr('أوقات الصلاة غير متاحة'); return; }

    const cm = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

    const ps = PRAYERS.map(p => {
      const raw = pt[p.key] || '';
      const t = parseTime(raw);
      return { ...p, raw, m: t?.totalMinutes ?? 0 };
    }).filter(p => p.m > 0);
    if (!ps.length) return;

    /* الصلاة القادمة */
    let next = null, ni = -1;
    for (let i = 0; i < ps.length; i++) {
      if (ps[i].m > cm) { next = ps[i]; ni = i; break; }
    }
    if (!next) { next = ps[0]; ni = 0; }

    /* الصلاة السابقة */
    let prev = null;
    for (let i = ps.length - 1; i >= 0; i--) {
      if (ps[i].m <= cm) { prev = ps[i]; break; }
    }
    if (!prev) prev = ps[ps.length - 1];

    let until = next.m - cm; if (until < 0) until += 1440;
    let since = cm - prev.m; if (since < 0) since += 1440;

    setInfo({ next, ni, prev, until, since, all: ps });
    setErr(null);

    /* إعادة ضبط الأعلام عند صلاة جديدة */
    const f = flags.current;
    if (f.key !== next.key) { f.adhan = false; f.dua = false; f.key = next.key; }

    const cur = sRef.current;

    /* ⑤ الدعاء: بعد الأذان مباشرة */
    if (f.adhan && !f.dua && since < 3 && cfg.enableDua) {
      if (cur !== STATE.DUA) { f.dua = true; setWfState(STATE.DUA); }
      return;
    }

    /* ④ الأذان: في وقت الصلاة */
    if (!f.adhan && until <= 0.5 && until >= -1 && cfg.enableAdhan) {
      if (cur !== STATE.ADHAN) { f.adhan = true; setWfState(STATE.ADHAN); }
      return;
    }

    /* ③ العد التنازلي */
    if (until <= cfg.countdownBefore && until > 0) {
      if (cur !== STATE.COUNTDOWN && cur !== STATE.ADHAN && cur !== STATE.DUA)
        setWfState(STATE.COUNTDOWN);
      return;
    }

    /* ② القرآن */
    if (until <= cfg.quranBefore && until > cfg.countdownBefore && cfg.enableQuran) {
      if (cur !== STATE.QURAN && cur !== STATE.COUNTDOWN && cur !== STATE.ADHAN && cur !== STATE.DUA)
        setWfState(STATE.QURAN);
      return;
    }

    /* ① الانتظار */
    if (cur !== STATE.IDLE) setWfState(STATE.IDLE);
  }, [now, cfg]);

  /* ═══════════════════════════════════════════════════════════
     تغيير الحالة → إدارة الصوت
     ═══════════════════════════════════════════════════════════ */
  useEffect(() => {
    if (!ready) return;
    let t;
    switch (wfState) {
      case STATE.QURAN:
        stopAll();
        if (cfg.enableQuran && cfg.quranSrc) safePlay(qRef);
        break;
      case STATE.COUNTDOWN:
        if (qRef.current && !qRef.current.paused) { qRef.current.pause(); qRef.current.currentTime = 0; }
        break;
      case STATE.ADHAN:
        stopAll();
        if (cfg.enableAdhan && cfg.adhanSrc) safePlay(aRef);
        else { t = setTimeout(() => setWfState(cfg.enableDua ? STATE.DUA : STATE.IDLE), 5000); }
        break;
      case STATE.DUA:
        stopAll();
        if (cfg.enableDua && cfg.duaSrc) safePlay(dRef);
        else { t = setTimeout(() => setWfState(STATE.IDLE), 5000); }
        break;
      default:
        stopAll();
        break;
    }
    return () => { if (t) clearTimeout(t); };
  }, [wfState, ready, cfg, stopAll, safePlay]);

  /* ── الإجراءات ── */
  const actions = useMemo(() => ({
    skip: () => {
      stopAll();
      const c = sRef.current;
      if (c === STATE.QURAN) setWfState(STATE.COUNTDOWN);
      else if (c === STATE.COUNTDOWN) setWfState(STATE.IDLE);
      else if (c === STATE.ADHAN) { flags.current.dua = true; setWfState(cfg.enableDua ? STATE.DUA : STATE.IDLE); }
      else setWfState(STATE.IDLE);
    },
    setVolume: (v) => setVol(Math.max(0, Math.min(1, v))),
    toggleMute: () => setMuted(m => !m),
    reset: () => { stopAll(); flags.current = { adhan: false, dua: false, key: '' }; setWfState(STATE.IDLE); },
  }), [stopAll, cfg.enableDua]);

  const value = useMemo(() => ({
    state: wfState, info, vol, muted, ready, err, actions, cfg,
  }), [wfState, info, vol, muted, ready, err, actions, cfg]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ═══ الهوك ═══ */
export function useWorkflow() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useWorkflow must be inside PrayerWorkflowProvider');
  return c;
}

