import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchDrugInfo } from '../utils/drugInfoApi';

const sectionColors = {
  uses: { bg: 'rgba(0,200,150,0.06)', border: 'rgba(0,200,150,0.15)', text: '#00c896', icon: '🎯' },
  sideEffects: { bg: 'rgba(255,168,50,0.06)', border: 'rgba(255,168,50,0.15)', text: '#ffa832', icon: '⚠️' },
  dosage: { bg: 'rgba(0,180,216,0.06)', border: 'rgba(0,180,216,0.15)', text: '#00b4d8', icon: '💉' },
  doNotUse: { bg: 'rgba(239,68,68,0.06)', border: 'rgba(239,68,68,0.15)', text: '#ef4444', icon: '🚫' },
  askDoctor: { bg: 'rgba(139,92,246,0.06)', border: 'rgba(139,92,246,0.15)', text: '#8b5cf6', icon: '👨‍⚕️' },
  pregnancy: { bg: 'rgba(236,72,153,0.06)', border: 'rgba(236,72,153,0.15)', text: '#ec4899', icon: '🤰' },
  purpose: { bg: 'rgba(0,180,216,0.06)', border: 'rgba(0,180,216,0.15)', text: '#00b4d8', icon: '💊' },
  activeIngredient: { bg: 'rgba(0,200,150,0.06)', border: 'rgba(0,200,150,0.15)', text: '#00c896', icon: '🧪' },
  storage: { bg: 'rgba(255,255,255,0.03)', border: 'var(--border-color)', text: 'var(--text-muted)', icon: '📦' },
};

function Section({ title, content, type, delay = 0 }) {
  const c = sectionColors[type] || sectionColors.purpose;
  if (!content || (Array.isArray(content) && content.length === 0)) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3 }}
      style={{ padding: '10px 12px', borderRadius: 12, background: c.bg, border: `1px solid ${c.border}`, marginBottom: 8 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <span style={{ fontSize: 14 }}>{c.icon}</span>
        <span style={{ fontSize: 11, fontWeight: 800, color: c.text }}>{title}</span>
      </div>
      {Array.isArray(content) ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {content.slice(0, 8).map((item, i) => (
            <div key={i} style={{ fontSize: 10, color: 'var(--text-secondary)', lineHeight: 1.6, paddingRight: 8, borderRight: `2px solid ${c.border}` }}>
              {item}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ fontSize: 10, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          {content}
        </div>
      )}
    </motion.div>
  );
}

export default function DrugInfoCard({ drugName, compact = false, onUseDrug = null }) {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(!compact);

  useEffect(() => {
    if (!drugName || drugName.length < 2) { setInfo(null); return; }
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const data = await fetchDrugInfo(drugName);
      if (!cancelled) {
        if (data) {
          setInfo(data);
        } else {
          setError('لم يتم العثور على معلومات لهذا الدواء');
        }
        setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [drugName]);

  if (loading) {
    return (
      <div style={{ padding: compact ? 10 : 16, textAlign: 'center' }}>
        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
          style={{ width: 28, height: 28, border: '3px solid var(--border-color)', borderTopColor: '#00c896', borderRadius: '50%', margin: '0 auto 8px' }} />
        <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>جاري تحميل معلومات الدواء...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: compact ? 10 : 16, textAlign: 'center' }}>
        <div style={{ fontSize: 24, marginBottom: 4 }}>🔍</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{error}</div>
      </div>
    );
  }

  if (!info) return null;

  if (compact) {
    return (
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        style={{ borderRadius: 12, border: '1px solid var(--border-color)', background: 'var(--bg-card)', overflow: 'hidden', marginBottom: 8 }}
      >
        <div onClick={() => setExpanded(!expanded)} style={{ padding: '8px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 16 }}>💊</span>
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)' }}>{info.brandName || info.name}</div>
              {info.drugClass && <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{info.drugClass}</div>}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {onUseDrug && (
              <button onClick={(e) => { e.stopPropagation(); onUseDrug(info); }}
                style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid rgba(0,200,150,0.2)', background: 'rgba(0,200,150,0.08)', color: '#00c896', fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                استخدام
              </button>
            )}
            <span style={{ fontSize: 10, color: 'var(--text-muted)', transition: 'transform 0.2s', transform: expanded ? 'rotate(180deg)' : 'rotate(0)' }}>▼</span>
          </div>
        </div>
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              style={{ overflow: 'hidden' }}
            >
              <div style={{ padding: '0 12px 12px' }}>
                <Section title="الاستخدامات" content={info.uses} type="uses" delay={0.05} />
                <Section title="الجرعة" content={info.dosage} type="dosage" delay={0.1} />
                <Section title="التحذيرات" content={info.sideEffects.slice(0, 5)} type="sideEffects" delay={0.15} />
                {info.pregnancy && <Section title="الحمل والرضاعة" content={info.pregnancy} type="pregnancy" delay={0.2} />}
                {info.manufacturer && <div style={{ fontSize: 9, color: 'var(--text-muted)', textAlign: 'center', marginTop: 4 }}>الشركة المصنعة: {info.manufacturer}</div>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      style={{ borderRadius: 16, border: '1px solid var(--border-color)', background: 'var(--bg-card)', overflow: 'hidden' }}
    >
      {/* Header */}
      <div style={{ padding: '14px 16px', background: 'linear-gradient(135deg, rgba(0,200,150,0.06), rgba(0,180,216,0.04))', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(0,200,150,0.1)', border: '1px solid rgba(0,200,150,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>💊</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: 'var(--text-primary)' }}>{info.brandName || info.name}</div>
            {info.genericName && info.genericName !== info.brandName && (
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontStyle: 'italic' }}>{info.genericName}</div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {info.drugClass && (
            <span style={{ padding: '3px 8px', borderRadius: 6, background: 'rgba(0,180,216,0.1)', color: '#00b4d8', fontSize: 9, fontWeight: 700 }}>
              {info.drugClass}
            </span>
          )}
          {info.route && (
            <span style={{ padding: '3px 8px', borderRadius: 6, background: 'rgba(139,92,246,0.1)', color: '#8b5cf6', fontSize: 9, fontWeight: 700 }}>
              {info.route}
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div style={{ padding: 12 }}>
        {info.purpose && <Section title="الغرض" content={info.purpose} type="purpose" delay={0.05} />}
        {info.activeIngredient && <Section title="المادة الفعالة" content={info.activeIngredient} type="activeIngredient" delay={0.1} />}
        <Section title="الاستخدامات" content={info.uses} type="uses" delay={0.15} />
        <Section title="الجرعة المعتادة" content={info.dosage} type="dosage" delay={0.2} />
        <Section title="التحذيرات والآثار الجانبية" content={info.sideEffects} type="sideEffects" delay={0.25} />
        {info.doNotUse.length > 0 && <Section title="موانع الاستعمال" content={info.doNotUse} type="doNotUse" delay={0.3} />}
        {info.askDoctor.length > 0 && <Section title="استشر الطبيب قبل الاستخدام" content={info.askDoctor} type="askDoctor" delay={0.35} />}
        {info.pregnancy && <Section title="الحمل والرضاعة" content={info.pregnancy} type="pregnancy" delay={0.4} />}
        {info.storage && <Section title="التخزين" content={info.storage} type="storage" delay={0.45} />}

        <div style={{ marginTop: 8, padding: '6px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)' }}>
          <div style={{ fontSize: 9, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.6 }}>
            {info.manufacturer && <div>الشركة المصنعة: {info.manufacturer}</div>}
            <div style={{ marginTop: 2 }}>المصدر: FDA — بيانات توضيحية فقط وليست نصيحة طبية</div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
