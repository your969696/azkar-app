import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DRUG_DB, INTERACTION_MAP } from '../data/drug-database';
import { getMeds, saveMeds, getDoses, saveDoses, getConfig, saveConfig, getHealthMetrics, saveHealthMetrics, getAppointments, saveAppointments, getEmergency, saveEmergency, getMedById, generateDoses, checkAllInteractions, calcAdherence, calcOverallAdherence, calcDaysLeft, timeToMin, formatRemaining, exportMedData, importMedData, getRefillAlerts, getRefillText, getPatients, savePatients, addPatient, deletePatient, getActivePatient, setActivePatient, generateReportData, exportReportAsText, exportReportAsCSV, cloudBackup, cloudRestore, findMedBySearch, checkMedReminders, requestMedNotificationPermission, getPendingBatches, markBatchTaken, sendCombinedReminderEmail } from '../utils/medications';
import DrugInfoCard from '../components/DrugInfoCard';

const TABS = [
  { id: 'dash', label: 'لوحة التحكم', icon: '📊' },
  { id: 'meds', label: 'الأدوية', icon: '💊' },
  { id: 'doses', label: 'الجرعات', icon: '⏰' },
  { id: 'health', label: 'المؤشرات', icon: '🩺' },
  { id: 'set', label: 'الإعدادات', icon: '⚙️' },
];

const SCHEDULE_OPTIONS = [
  { id: 'daily', label: 'يومي' },
  { id: 'every2', label: 'كل يومين' },
  { id: 'weekly', label: 'أسبوعي' },
  { id: 'asNeeded', label: 'عند الحاجة' },
  { id: 'cycle', label: 'دورة علاجية' },
];

const HEALTH_TYPES = [
  { id: 'bp', label: 'ضغط الدم', unit: 'mmHg', icon: '🫀', color: '#ef4444', placeholder: '120/80' },
  { id: 'sugar', label: 'سكر الصائم', unit: 'mg/dL', icon: '🩸', color: '#f59e0b', placeholder: '95' },
  { id: 'weight', label: 'الوزن', unit: 'kg', icon: '⚖️', color: '#00c896', placeholder: '70' },
  { id: 'pulse', label: 'النبض', unit: 'bpm', icon: '💓', color: '#ec4899', placeholder: '72' },
  { id: 'temp', label: 'درجة الحرارة', unit: '°C', icon: '🌡️', color: '#8b5cf6', placeholder: '37.0' },
];

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function today() { return new Date().toISOString().split('T')[0]; }

export default function Medications() {
  const [tab, setTab] = useState('dash');
  const [meds, setMeds] = useState(getMeds);
  const [showPatientPicker, setShowPatientPicker] = useState(false);
  const [reminderBatches, setReminderBatches] = useState({});
  const [doses, setDoses] = useState(getDoses);
  const [cfg, setCfg] = useState(getConfig);
  const [patients, setPatients] = useState(getPatients);
  const [activePatient, setActivePatientState] = useState(getActivePatient);
  const [showPatientModal, setShowPatientModal] = useState(false);
  const [health, setHealth] = useState(getHealthMetrics);
  const [appointments, setAppointments] = useState(getAppointments);
  const [modal, setModal] = useState(null);
  const [editMed, setEditMed] = useState(null);
  const [searchDrug, setSearchDrug] = useState('');
  const [notifications, setNotifications] = useState([]);

  const persist = useCallback(() => {
    saveMeds(meds); saveDoses(doses); saveConfig(cfg); saveHealthMetrics(health); saveAppointments(appointments); savePatients(patients);
  }, [meds, doses, cfg, health, appointments]);
  useEffect(() => persist(), [persist]);

  useEffect(() => {
    requestMedNotificationPermission();
    const check = () => { try { checkMedReminders(); setReminderBatches(getPendingBatches()); } catch {} };
    check();
    const iv = setInterval(check, 30000);
    return () => clearInterval(iv);
  }, []);

  const todayDoses = useMemo(() => {
    const t = today();
    return doses.filter(d => d.date === t).sort((a, b) => timeToMin(a.time) - timeToMin(b.time));
  }, [doses]);

  const takenCount = todayDoses.filter(d => d.status === 'taken').length;
  const totalCount = todayDoses.length;
  const pct = totalCount ? Math.round(takenCount / totalCount * 100) : 0;
  const curMin = new Date().getHours() * 60 + new Date().getMinutes();
  const nextDose = todayDoses.find(d => d.status === 'pending' && timeToMin(d.time) > curMin);
  const overdue = todayDoses.filter(d => d.status === 'pending' && timeToMin(d.time) < curMin);
  const lowMeds = meds.filter(m => m.pillsLeft <= cfg.thresholdLow && m.pillsLeft > 0);
  const emptyMeds = meds.filter(m => m.pillsLeft <= 0);
  const refillAlerts = getRefillAlerts();
  const overallPct = calcOverallAdherence();

  function markDose(doseId, status) {
    setDoses(prev => {
      const next = prev.map(d => d.id === doseId ? { ...d, status, markedAt: new Date().toISOString() } : d);
      if (status === 'taken') {
        const dose = prev.find(d => d.id === doseId);
        if (dose) setMeds(m => m.map(med => med.id === dose.medId ? { ...med, pillsLeft: Math.max(0, (med.pillsLeft || 0) - dose.pills) } : med));
      }
      return next;
    });
  }

  function addMed(medData) {
    const existing = editMed ? meds.find(m => m.id === editMed) : null;
    const sameName = !existing ? meds.find(m => m.name.toLowerCase() === (medData.name || '').toLowerCase()) : null;
    const base = existing || sameName;
    const id = base ? base.id : uid();
    const newMed = { ...base, ...medData, id, active: true, createdAt: base?.createdAt || new Date().toISOString() };
    const dbDrug = DRUG_DB.find(d => d.name.toLowerCase() === newMed.name.toLowerCase());
    if (dbDrug) newMed.drugInfo = dbDrug;
    setMeds(prev => {
      if (base) return prev.map(m => m.id === base.id ? newMed : m);
      return [...prev, newMed];
    });
    setDoses(prev => {
      const filtered = base ? prev.filter(d => d.medId !== base.id) : prev;
      const freshMed = { ...newMed, id };
      const newDoses = generateDoses(freshMed);
      return [...filtered, ...newDoses];
    });
    setEditMed(null); setModal(null);
  }

  function deleteMed(id) {
    if (!confirm('هل تريد حذف هذا الدواء وكل جرعاته؟')) return;
    setMeds(prev => prev.filter(m => m.id !== id));
    setDoses(prev => prev.filter(d => d.medId !== id));
  }

  function addHealthMetric(type, value) {
    setHealth(prev => [...prev, { id: uid(), type, value, date: today(), time: new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }), createdAt: new Date().toISOString() }]);
  }

  function addAppointment(data) {
    setAppointments(prev => [...prev, { id: uid(), ...data, createdAt: new Date().toISOString() }]);
  }

  function deleteAppointment(id) {
    setAppointments(prev => prev.filter(a => a.id !== id));
  }

  function addToast(msg, color = 'cyan') {
    const n = { id: uid(), msg, color };
    setNotifications(prev => [...prev, n]);
    setTimeout(() => setNotifications(prev => prev.filter(x => x.id !== n.id)), 4000);
  }

  const drugSuggestions = useMemo(() => {
    if (!searchDrug || searchDrug.length < 2) return [];
    const q = searchDrug.toLowerCase();
    return DRUG_DB.filter(d => d.name.toLowerCase().includes(q) || d.nameAr.includes(q)).slice(0, 5);
  }, [searchDrug]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', padding: '0 0 100px' }}>
      {notifications.map(n => (
        <motion.div key={n.id} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
          style={{ position: 'fixed', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, background: n.color === 'red' ? '#ef4444' : n.color === 'gold' ? '#f59e0b' : '#00c896', color: '#fff', padding: '10px 20px', borderRadius: 12, fontWeight: 700, fontSize: 13, boxShadow: '0 4px 20px rgba(0,0,0,.3)' }}>
          {n.msg}
        </motion.div>
      ))}

      {/* Header */}
      <div style={{ padding: '16px 16px 8px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(0,200,150,0.08)', border: '1px solid rgba(0,200,150,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>💊</div>
        <div>
          <div style={{ fontSize: 18, fontWeight: 900, color: 'var(--text-primary)' }}>تنبيهات الأدوية</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{meds.filter(m => m.active).length} دواء نشط</div>
        </div>
      </div>

      {Object.keys(reminderBatches).length > 0 && (
        <div style={{ padding: '0 16px 12px' }}>
          {Object.entries(reminderBatches).map(([time, items]) => (
            <div key={time} style={{ padding: 12, borderRadius: 14, background: 'linear-gradient(135deg, rgba(239,68,68,0.08), rgba(239,68,68,0.03))', border: '1px solid rgba(239,68,68,0.15)', marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div>
                  <span style={{ fontSize: 13, fontWeight: 900, color: '#ef4444' }}>⏰ {time}</span>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', marginRight: 6 }}>{items.length} {items.length === 1 ? 'دواء' : 'أدوية'} معلقة</span>
                </div>
                <button onClick={() => { const count = markBatchTaken(time); if (count > 0) { setDoses(getDoses()); setMeds(getMeds()); setReminderBatches(getPendingBatches()); } }}
                  style={{ padding: '6px 12px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg, #00c896, #00a07a)', color: '#fff', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>
                  ✅ تناولت الكل ({items.length})
                </button>
              </div>
              {items.map(({ med, dose }) => (
                <div key={dose.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', fontSize: 11 }}>
                  <span style={{ color: 'var(--text-muted)' }}>💊</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{med.nameAr || med.name}</span>
                  <span style={{ color: 'var(--text-muted)' }}>— {dose.pills} حبة</span>
                  {med.instructions && <span style={{ color: 'var(--text-muted)', fontSize: 9 }}>({med.instructions})</span>}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, padding: '8px 12px', overflowX: 'auto', scrollbarWidth: 'none' }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{ padding: '8px 14px', borderRadius: 10, border: `1px solid ${tab === t.id ? 'rgba(0,200,150,0.2)' : 'var(--border-color)'}` }}>
            <span style={{ marginLeft: 4 }}>{t.icon}</span> {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding: '8px 16px' }}>
        {tab === 'dash' && (
          <DashboardTab meds={meds} doses={todayDoses} takenCount={takenCount} totalCount={totalCount} pct={pct} overallPct={overallPct} nextDose={nextDose} overdue={overdue} lowMeds={lowMeds} emptyMeds={emptyMeds} cfg={cfg} markDose={markDose} />
        )}
        {tab === 'meds' && (
          <MedsTab meds={meds} cfg={cfg} onAdd={() => { setEditMed(null); setModal('addMed'); }} onEdit={(id) => { setEditMed(id); setModal('addMed'); }} onDelete={deleteMed} />
        )}
        {tab === 'doses' && (
          <DosesTab doses={todayDoses} takenCount={takenCount} totalCount={totalCount} pct={pct} curMin={curMin} getMed={getMedById} markDose={markDose} />
        )}
        {tab === 'health' && (
          <HealthTab health={health} onAdd={addHealthMetric} appointments={appointments} onAddAppt={addAppointment} onDelAppt={deleteAppointment} />
        )}
        {tab === 'set' && (
          <SettingsTab cfg={cfg} onChange={setCfg} onExport={exportMedData} onImport={() => document.getElementById('med-import-file')?.click()} patients={patients} setPatients={setPatients} activePatient={activePatient} setActivePatient={setActivePatientState} />
        )}
      </div>

      {/* Modals */}
      {modal === 'addMed' && <AddMedModal med={editMed ? meds.find(m => m.id === editMed) : null} onSave={addMed} onClose={() => { setModal(null); setEditMed(null); }} />}


      <input type='file' id='med-import-file' accept='.json' style={{ display: 'none' }} onChange={(e) => { if (e.target.files[0]) importMedData(e.target.files[0]).then(() => { setMeds(getMeds()); setDoses(getDoses()); setCfg(getConfig()); addToast('تم استيراد البيانات بنجاح', 'cyan'); }); }} />
    </div>
  );
}

/* ===== Dashboard Tab ===== */
function tagStyle(color) {
  return { padding: '3px 8px', borderRadius: 6, background: color + '15', color, fontSize: 9, fontWeight: 700 };
}
function btnStyle(bg, color) {
  return { padding: '8px 14px', borderRadius: 8, border: '1px solid ' + bg, background: bg, color: color, cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit', transition: 'all .2s' };
}

function DashboardTab({ meds, doses, takenCount, totalCount, pct, overallPct, nextDose, overdue, lowMeds, emptyMeds, cfg, markDose }) {
  const now = new Date();
  const curMin = now.getHours() * 60 + now.getMinutes();
  return (
    <div>
      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
        {[
          { v: `${pct}%`, l: 'التزام اليوم', c: '#00b4d8' },
          { v: `${takenCount}/${totalCount}`, l: 'جرعات اليوم', c: '#ffa832' },
          { v: meds.filter(m => m.active).length, l: 'أدوية نشطة', c: '#00c896' },
        ].map((s, i) => (
          <div key={i} style={{ padding: '14px 8px', borderRadius: 14, textAlign: 'center', background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: 22, fontWeight: 900, color: s.c }}>{s.v}</div>
            <div style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-muted)' }}>{s.l}</div>
          </div>
        ))}
      </div>

      {/* Alerts */}
      {overdue.length > 0 && (
        <div style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(255,168,50,0.08)', border: '1px solid rgba(255,168,50,0.15)', marginBottom: 8 }}>
          <span style={{ marginRight: 6 }}>⚠️</span>
          <b>{overdue.length} جرعة متأخرة!</b> لم يتم تناولها في وقتها
        </div>
      )}
      {emptyMeds.length > 0 && (
        <div style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', marginBottom: 8 }}>
          <span style={{ marginRight: 6 }}>🚨</span>
          <b>{emptyMeds.map(m => m.name).join('، ')}</b> انتهت الحبات!
        </div>
      )}
      {lowMeds.length > 0 && (
        <div style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(255,168,50,0.08)', border: '1px solid rgba(255,168,50,0.15)', marginBottom: 8 }}>
          <span style={{ marginRight: 6 }}>📦</span>
          <b>{lowMeds.map(m => `${m.name} (${m.pillsLeft})`).join('، ')}</b> حبات قليلة — اطلب الوصفة
        </div>
      )}

      {/* Next Dose */}
      {nextDose && (
        <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 8 }}><span style={{ marginRight: 4 }}>⏰</span>الجرعة القادمة</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ fontSize: 28, fontWeight: 900, color: '#00b4d8', fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>{nextDose.time}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>{getMedById(nextDose.medId)?.name || '--'}</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{nextDose.pills} حبة — {getMedById(nextDose.medId)?.instructions || ''}</div>
            </div>
          </div>
          <div style={{ marginTop: 8, fontSize: 10, color: '#00b4d8' }}>
            متبقي {formatRemaining(timeToMin(nextDose.time) - curMin)}
          </div>
        </div>
      )}

      {/* Overall Adherence */}
      <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 8 }}><span style={{ marginRight: 4 }}>📈</span>نسبة الالتزام العامة</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 80, height: 80, position: 'relative' }}>
            <svg viewBox='0 0 100 100' style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
              <circle cx='50' cy='50' r='42' fill='none' stroke='rgba(255,255,255,0.03)' strokeWidth='5' />
              <circle cx='50' cy='50' r='42' fill='none' stroke='url(#rg)' strokeWidth='5' strokeLinecap='round' strokeDasharray={2*Math.PI*42} strokeDashoffset={2*Math.PI*42*(1-overallPct/100)} />
              <defs><linearGradient id='rg' x1='0%' y1='0%' x2='100%'><stop offset='0%' stopColor='#00b4d8' /><stop offset='100%' stopColor='#00c896' /></linearGradient></defs>
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 20, fontWeight: 900, color: '#00b4d8' }}>{overallPct}%</span>
              <span style={{ fontSize: 7, fontWeight: 600, color: 'var(--text-muted)' }}>إجمالي</span>
            </div>
          </div>
          <div style={{ flex: 1 }}>
            {meds.filter(m => m.active).slice(0, 4).map(m => {
              const mp = calcAdherence(m.id);
              return (
                <div key={m.id} style={{ marginBottom: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, marginBottom: 2 }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>{m.name}</span>
                    <span style={{ fontWeight: 800, color: mp >= 80 ? '#00c896' : mp >= 50 ? '#ffa832' : '#ef4444' }}>{mp}%</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.04)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 3, width: `${mp}%`, background: mp >= 80 ? 'linear-gradient(90deg,#00c896,#90e0ef)' : mp >= 50 ? 'linear-gradient(90deg,#ffa832,#ff6b35)' : 'linear-gradient(90deg,#ef4444,#ff6b35)' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Med Summary */}
      <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 8 }}><span style={{ marginRight: 4 }}>💊</span>ملخص الأدوية</div>
        {meds.length ? meds.slice(0, 4).map(m => {
          const daysLeft = calcDaysLeft(m);
          return (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(0,200,150,0.08)', border: '1px solid rgba(0,200,150,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>💊</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>{m.name}</div>
                <div style={{ fontSize: 8, color: 'var(--text-muted)' }}>{m.nameAr || ''}</div>
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: 13, fontWeight: 900, color: (m.pillsLeft || 0) <= 0 ? '#ef4444' : (m.pillsLeft || 0) <= cfg.thresholdLow ? '#ffa832' : '#00c896' }}>{m.pillsLeft || 0}</div>
                <div style={{ fontSize: 7, fontWeight: 600, color: 'var(--text-muted)' }}>حبة — {daysLeft} يوم</div>
              </div>
            </div>
          );
        }).join('') : <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>لا أدوية مسجلة</div>}
      </div>
    </div>
  );
}

/* ===== Meds Tab ===== */
function MedsTab({ meds, cfg, onAdd, onEdit, onDelete }) {
  const [expandedInfo, setExpandedInfo] = useState(null);
  const getSt = (m) => (m.pillsLeft || 0) <= 0 ? 'empty' : (m.pillsLeft || 0) <= cfg.thresholdLow ? 'low' : 'active';
  const schedLabel = { daily: 'يومي', every2: 'كل يومين', weekly: 'أسبوعي', asNeeded: 'عند الحاجة', cycle: 'دورة' };
  return (
    <div>
      <button onClick={onAdd} style={{ width: '100%', padding: 12, borderRadius: 14, border: '1px dashed rgba(0,200,150,0.2)', background: 'rgba(0,200,150,0.02)', color: '#00c896', fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 12 }}>
        ➕ إضافة دواء جديد
      </button>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {meds.length ? meds.map((m) => {
          const st = getSt(m);
          const daysLeft = calcDaysLeft(m);
          const isInfoExpanded = expandedInfo === m.id;
          return (
            <div key={m.id}>
              <div onClick={() => onEdit(m.id)} style={{ padding: 12, borderRadius: 14, border: '1px solid var(--border-color)', background: 'var(--bg-card)', display: 'flex', gap: 10, cursor: 'pointer', transition: 'all .2s' }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, border: '1px solid var(--border-color)', background: st === 'active' ? 'rgba(0,180,216,0.07)' : st === 'low' ? 'rgba(255,168,50,0.07)' : 'rgba(255,71,87,0.07)' }}>💊</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>{m.name}</div>
                  <div style={{ fontSize: 9, color: 'var(--text-muted)', fontStyle: 'italic' }}>{m.nameAr || m.scientificName || ''}</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                    <span style={tagStyle('#00b4d8')}>{schedLabel[m.schedule] || 'يومي'}</span>
                    <span style={tagStyle('#00c896')}>{m.dosesPerDay} جرعات/يوم</span>
                    <span style={tagStyle('#8b5cf6')}>{m.pillsPerDose} حبات/جرعة</span>
                    {(m.pillsLeft || 0) <= cfg.thresholdLow && <span style={tagStyle('#ef4444')}>⚠ منخفض</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, flexShrink: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: (m.pillsLeft || 0) <= 0 ? '#ef4444' : (m.pillsLeft || 0) <= cfg.thresholdLow ? '#ffa832' : '#00c896' }}>{m.pillsLeft || 0}</div>
                  <div style={{ fontSize: 7, fontWeight: 600, color: 'var(--text-muted)' }}>حبة ({daysLeft} يوم)</div>
                  <div style={{ display: 'flex', gap: 3 }}>
                    <button onClick={(e) => { e.stopPropagation(); setExpandedInfo(isInfoExpanded ? null : m.id); }}
                      style={{ width: 24, height: 24, borderRadius: 6, border: '1px solid ' + (isInfoExpanded ? 'rgba(0,180,216,0.3)' : 'var(--border-color)'), background: isInfoExpanded ? 'rgba(0,180,216,0.08)' : 'transparent', color: '#00b4d8', cursor: 'pointer', fontSize: 11 }}>ℹ</button>
                    <button onClick={(e) => { e.stopPropagation(); onDelete(m.id); }} style={{ width: 24, height: 24, borderRadius: 6, border: '1px solid var(--border-color)', background: 'transparent', color: '#ef4444', cursor: 'pointer', fontSize: 11 }}>✕</button>
                  </div>
                </div>
              </div>
              <AnimatePresence>
                {isInfoExpanded && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    style={{ overflow: 'hidden', marginTop: 4 }}>
                    <DrugInfoCard drugName={m.name} compact={true} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        }) : <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}><div style={{ fontSize: 40, marginBottom: 8 }}>💊</div>لا أدوية مسجلة<div style={{ fontSize: 11, marginTop: 4 }}>أضف أول دواء للبدء</div></div>}
      </div>
    </div>
  );
}

/* ===== Doses Tab ===== */
function DosesTab({ doses, takenCount, totalCount, pct, curMin, markDose }) {
  return (
    <div>
      <div style={{ ...cardStyle, padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)' }}>{takenCount}/{totalCount} جرعة</span>
          <span style={{ fontSize: 18, fontWeight: 900, color: '#00b4d8' }}>{pct}%</span>
        </div>
        <div style={{ height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.04)', overflow: 'hidden' }}>
          <div style={{ height: '100%', borderRadius: 5, width: `${pct}%`, background: 'linear-gradient(90deg,#00b4d8,#90e0ef)' }} />
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {doses.length ? doses.map((d) => {
          const h = parseInt(d.time.split(':')[0]);
          const isLate = d.status === 'pending' && timeToMin(d.time) < curMin;
          const st = isLate ? 'late' : d.status;
          return (
            <div key={d.id} style={{ padding: 12, borderRadius: 14, border: '1px solid var(--border-color)', background: 'var(--bg-card)', display: 'flex', alignItems: 'center', gap: 10, position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, right: 0, width: 3, height: '100%', borderRadius: '0 14px 14px 0', background: st === 'pending' || isLate ? '#00b4d8' : st === 'taken' ? '#00c896' : st === 'missed' ? '#ef4444' : st === 'late' ? '#ffa832' : '#00b4d8' }} />
              <div style={{ fontSize: 18, fontWeight: 900, fontVariantNumeric: 'tabular-nums', direction: 'ltr', width: 55, textAlign: 'center', flexShrink: 0, color: h < 12 ? '#00b4d8' : '#8b5cf6' }}>{d.time}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)' }}>{getMedById(d.medId)?.name || '--'}</div>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{d.pills} حبة — {getMedById(d.medId)?.instructions || 'بدون تعليمات'}</div>
              </div>
              <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                {(st === 'pending' || st === 'late') ? (
                  <>
                    <button onClick={() => markDose(d.id, 'taken')} style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border-color)', background: 'transparent', color: '#00c896', cursor: 'pointer', fontSize: 14 }}>✓</button>
                    <button onClick={() => markDose(d.id, 'missed')} style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border-color)', background: 'transparent', color: '#ef4444', cursor: 'pointer', fontSize: 14 }}>✕</button>
                  </>
                ) : st === 'taken' ? (
                  <button disabled style={{ padding: '6px 10px', borderRadius: 8, background: 'rgba(0,200,150,0.08)', border: '1px solid rgba(0,200,150,0.1)', color: '#00c896', fontSize: 10, fontWeight: 700 }}>✓ تم</button>
                ) : (
                  <button disabled style={{ padding: '6px 10px', borderRadius: 8, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.1)', color: '#ef4444', fontSize: 10, fontWeight: 700 }}>✕ فاتت</button>
                )}
              </div>
            </div>
          );
        }) : <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}><div style={{ fontSize: 40, marginBottom: 8 }}>⏰</div>لا جرعات اليوم<div style={{ fontSize: 11, marginTop: 4 }}>أضف أدوية لبدء تتبع الجرعات</div></div>}
      </div>
    </div>
  );
}

/* ===== Health Tab ===== */
function HealthTab({ health, onAdd, appointments, onAddAppt }) {
  const [newMetric, setNewMetric] = useState({ type: 'bp', value: '' });
  const [newAppt, setNewAppt] = useState({ title: '', date: '', time: '', doctor: '', notes: '' });
  const [showApptForm, setShowApptForm] = useState(false);
  const recentHealth = health.slice(-20).reverse();

  return (
    <div>
      <div style={{ ...cardStyle }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>📊 تسجيل مؤشر صحي</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {HEALTH_TYPES.map(ht => (
            <button key={ht.id} onClick={() => setNewMetric(prev => ({ ...prev, type: ht.id }))}
              style={{ padding: '6px 12px', borderRadius: 8, border: `1px solid ${newMetric.type === ht.id ? ht.color + '40' : 'var(--border-color)'}`, background: newMetric.type === ht.id ? ht.color + '15' : 'var(--bg-card)', color: newMetric.type === ht.id ? ht.color : 'var(--text-muted)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
              {ht.icon} {ht.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={newMetric.value} onChange={e => setNewMetric(prev => ({ ...prev, value: e.target.value }))}
            placeholder={HEALTH_TYPES.find(h => h.id === newMetric.type)?.placeholder || ''}
            style={{ flex: 1, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 14, fontWeight: 700, fontFamily: 'inherit', outline: 'none' }} />
          <button onClick={() => { if (newMetric.value.trim()) { onAdd(newMetric.type, newMetric.value.trim()); setNewMetric(prev => ({ ...prev, value: '' })); } }}
            style={{ ...btnStyle('rgba(0,200,150,0.15)', '#00c896'), padding: '10px 16px' }}>✓ تسجيل</button>
        </div>
      </div>

      {recentHealth.length > 0 && (
        <div style={{ ...cardStyle }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 8 }}>📈 آخر القراءات</div>
          {recentHealth.slice(0, 10).map(h => {
            const ht = HEALTH_TYPES.find(t => t.id === h.type);
            return (
              <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: 16 }}>{ht?.icon || '📊'}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>{ht?.label || h.type}</div>
                  <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{h.date} — {h.time}</div>
                </div>
                <div style={{ fontSize: 14, fontWeight: 900, color: ht?.color || '#00c896' }}>{h.value} <span style={{ fontSize: 9, fontWeight: 600 }}>{ht?.unit}</span></div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ ...cardStyle }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)' }}>📅 مواعيد الطبيب</div>
          <button onClick={() => setShowApptForm(!showApptForm)} style={{ ...btnStyle('rgba(0,200,150,0.15)', '#00c896'), fontSize: 11, padding: '6px 10px' }}>+ موعد جديد</button>
        </div>
        {showApptForm && (
          <div style={{ marginBottom: 10, padding: 12, borderRadius: 12, background: 'rgba(0,200,150,0.03)', border: '1px solid rgba(0,200,150,0.1)' }}>
            <input value={newAppt.title} onChange={e => setNewAppt(p => ({ ...p, title: e.target.value }))} placeholder="سبب الموعد" style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none', marginBottom: 6 }} />
            <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
              <input type="date" value={newAppt.date} onChange={e => setNewAppt(p => ({ ...p, date: e.target.value }))} style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
              <input type="time" value={newAppt.time} onChange={e => setNewAppt(p => ({ ...p, time: e.target.value }))} style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
            </div>
            <input value={newAppt.doctor} onChange={e => setNewAppt(p => ({ ...p, doctor: e.target.value }))} placeholder="اسم الطبيب" style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none', marginBottom: 6 }} />
            <button onClick={() => { if (newAppt.title && newAppt.date) { onAddAppt(newAppt); setNewAppt({ title: '', date: '', time: '', doctor: '', notes: '' }); setShowApptForm(false); } }} style={{ ...btnStyle('rgba(0,200,150,0.15)', '#00c896'), width: '100%', justifyContent: 'center' }}>✓ إضافة الموعد</button>
          </div>
        )}
        {appointments.length ? appointments.sort((a, b) => a.date > b.date ? -1 : 1).map(a => (
          <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--border-color)' }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(0,180,216,0.07)', border: '1px solid rgba(0,180,216,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>📅</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{a.title}</div>
              <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{a.date} {a.time && `— ${a.time}`} {a.doctor && `— ${a.doctor}`}</div>
            </div>
          </div>
        )) : <div style={{ textAlign: 'center', padding: 16, color: 'var(--text-muted)', fontSize: 11 }}>لا مواعيد مسجلة</div>}
      </div>
    </div>
  );
}

/* ===== Settings Tab ===== */
function SettingsTab({ cfg, onChange, onExport, onImport, patients, setPatients, activePatient, setActivePatient }) {
  const upd = (key, val) => onChange(prev => ({ ...prev, [key]: val }));
  return (
    <div>
      <div style={{ ...cardStyle }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>👤 بيانات المريض</div>
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>اسم المريض</div>
          <input value={cfg.patient || ''} onChange={e => upd('patient', e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
        </div>
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>بريد المريض</div>
          <input value={cfg.pEmail || ''} onChange={e => upd('pEmail', e.target.value)} type="email" style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
        </div>
      </div>
      <div style={{ ...cardStyle }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>🛡️ بيانات المراقب</div>
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>اسم المراقب</div>
          <input value={cfg.caregiver || ''} onChange={e => upd('caregiver', e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
        </div>
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>بريد المراقب</div>
          <input value={cfg.cEmail || ''} onChange={e => upd('cEmail', e.target.value)} type="email" style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
        </div>
      </div>
      <div style={{ ...cardStyle }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>⚙️ التنبيهات</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>تنبيه قبل (دقيقة)</div>
            <input type="number" value={cfg.remindBefore || 5} onChange={e => upd('remindBefore', parseInt(e.target.value) || 5)} style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>تأخر الجرعة (دقيقة)</div>
            <input type="number" value={cfg.lateMin || 30} onChange={e => upd('lateMin', parseInt(e.target.value) || 30)} style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>تنبيه مخزون منخفض</div>
            <input type="number" value={cfg.thresholdLow || 10} onChange={e => upd('thresholdLow', parseInt(e.target.value) || 10)} style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3 }}>تنبيه مخزون حرج</div>
            <input type="number" value={cfg.thresholdCrit || 5} onChange={e => upd('thresholdCrit', parseInt(e.target.value) || 5)} style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }} />
          </div>
        </div>
      </div>
      <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>👥 المرضى</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          <button onClick={() => setActivePatient(null)} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid ' + (!activePatient ? 'rgba(0,200,150,0.4)' : 'var(--border-color)'), background: !activePatient ? 'rgba(0,200,150,0.1)' : 'var(--bg-card)', color: !activePatient ? '#00c896' : 'var(--text-muted)', cursor: 'pointer', fontSize: 10, fontWeight: 700, fontFamily: 'inherit' }}>الكل</button>
          {patients.map(p => (
            <button key={p.id} onClick={() => setActivePatient(p.id)} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid ' + (activePatient === p.id ? 'rgba(0,200,150,0.4)' : 'var(--border-color)'), background: activePatient === p.id ? 'rgba(0,200,150,0.1)' : 'var(--bg-card)', color: activePatient === p.id ? '#00c896' : 'var(--text-muted)', cursor: 'pointer', fontSize: 10, fontWeight: 700, fontFamily: 'inherit' }}>
              {p.name} {p.age ? '(' + p.age + ')' : ''}
            </button>
          ))}
        </div>
        <button onClick={() => { const name = prompt('اسم المريض:'); if (name) { const age = prompt('العمر:'); const allergies = prompt('الحساسيات:'); const conditions = prompt('الأمراض المزمنة:'); const newPatients = [...patients, { id: Date.now().toString(36), name, age, allergies, conditions, createdAt: new Date().toISOString() }]; setPatients(newPatients); localStorage.setItem('med_patients', JSON.stringify(newPatients)); } }} style={{ padding: '8px 14px', borderRadius: 8, border: '1px dashed rgba(0,200,150,0.3)', background: 'transparent', color: '#00c896', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>+ إضافة مريض</button>
      </div>
      <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>🆘 الطوارئ</div>
        <a href="/medications/emergency" onClick={(e) => { e.preventDefault(); window.location.pathname = '/medications/emergency'; }} style={{ display: 'block', padding: '10px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.15)', color: '#ef4444', textDecoration: 'none', fontWeight: 700, fontSize: 12 }}>
          🆘 بطاقتي الطبية للطوارئ — معلومات طبية مهمة في حالات الإسعاف
        </a>
      </div>
      <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>📊 التقارير</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button onClick={onExport} style={{ ...btnStyle('rgba(0,180,216,0.15)', '#00b4d8'), flex: 1, justifyContent: 'center' }}>📤 نسخ احتياطي JSON</button>
          <button onClick={onImport} style={{ ...btnStyle('rgba(0,200,150,0.15)', '#00c896'), flex: 1, justifyContent: 'center' }}>📥 استيراد</button>
          <button onClick={exportReportAsText} style={{ ...btnStyle('rgba(251,191,36,0.15)', '#fbbf24'), flex: 1, justifyContent: 'center' }}>📄 تقرير نصي</button>
          <button onClick={exportReportAsCSV} style={{ ...btnStyle('rgba(139,92,246,0.15)', '#8b5cf6'), flex: 1, justifyContent: 'center' }}>📊 تصدير CSV</button>
        </div>
      </div>
      <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>☁️ النسخ الاحتياطي السحابي</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button onClick={async () => { try { await cloudBackup(); alert('تم النسخ الاحتياطي بنجاح!'); } catch (e) { alert('خطأ: ' + e.message); } }} style={{ ...btnStyle('rgba(99,102,241,0.15)', '#6366f1'), flex: 1, justifyContent: 'center' }}>☁️ رفع للسحابة</button>
          <button onClick={async () => { const id = prompt('رقم النسخة الاحتياطية:'); if (id) { try { await cloudRestore(id); alert('تمت الاستعادة! أعد التشغيل'); } catch (e) { alert('خطأ: ' + e.message); } } }} style={{ ...btnStyle('rgba(244,63,94,0.15)', '#f43f5e'), flex: 1, justifyContent: 'center' }}>📥 استعادة من السحابة</button>
        </div>
      </div>
      <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>📷 مسح باركود</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>أدخل كود الدواء يدوياً أو ابحث عن اسمه:</div>
        <BarcodeSearch />
      </div>
    </div>
  );
}


/* ===== Barcode Search ===== */
function BarcodeSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const handleSearch = (q) => {
    setQuery(q);
    if (q.length >= 2) {
      setResults(findMedBySearch(q));
    } else {
      setResults([]);
    }
  };
  const addToMeds = (item) => {
    const newMed = { id: Date.now().toString(36), name: item.name, nameAr: item.nameAr || '', scientificName: item.scientificName || '', pillsTotal: item.pillsTotal || 30, pillsPerDose: item.pillsPerDose || 1, pillsLeft: item.pillsLeft || 30, dosesPerDay: item.dosesPerDay || 3, schedule: 'daily', doseTimes: item.doseTimes || ['08:00', '14:00', '20:00'], instructions: item.instructions || '', active: true, patientId: null, createdAt: new Date().toISOString() };
    const meds = getMeds();
    meds.push(newMed);
    saveMeds(meds);
    alert('تمت إضافة ' + item.name + '!');
    setQuery(''); setResults([]);
  };
  return (
    <div>
      <input value={query} onChange={e => handleSearch(e.target.value)} placeholder="ابحث بالاسم أو كود الباركود..." style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', marginBottom: 8 }} />
      {results.length > 0 && (
        <div style={{ maxHeight: 150, overflowY: 'auto' }}>
          {results.map((r, i) => (
            <div key={i} onClick={() => addToMeds(r)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: 'rgba(0,200,150,0.04)', border: '1px solid rgba(0,200,150,0.1)', marginBottom: 4, cursor: 'pointer' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>{r.name} {r.nameAr ? '(' + r.nameAr + ')' : ''}</div>
              <div style={{ fontSize: 9, color: r.source === 'saved' ? '#00c896' : '#fbbf24', fontWeight: 600 }}>{r.source === 'saved' ? 'مسجل' : 'قاعدة بيانات'}</div>
            </div>
          ))}
        </div>
      )}
      {query.length >= 2 && results.length === 0 && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: 8, textAlign: 'center' }}>لا توجد نتائج — جرّب كوداً آخر أو اسم مختلف</div>
      )}
    </div>
  );
}

/* ===== Add/Edit Med Modal ===== */
function AddMedModal({ med, onSave, onClose }) {
  const [form, setForm] = useState({
    name: med?.name || '', nameAr: med?.nameAr || '', scientificName: med?.scientificName || '',
    pillsTotal: med?.pillsTotal || 120, pillsPerDose: med?.pillsPerDose || 2,
    pillsLeft: med?.pillsLeft || 120, dosesPerDay: med?.dosesPerDay || 3,
    schedule: med?.schedule || 'daily', doseTimes: med?.doseTimes || ['08:00', '14:00', '20:00'],
    instructions: med?.instructions || '', cycleOn: med?.cycleOn || 14, cycleOff: med?.cycleOff || 7,
    alertType: med?.alertType || 'sound', alertEmail: med?.alertEmail || '', alertPhone: med?.alertPhone || '',
    alertEnabled: med?.alertEnabled !== undefined ? med.alertEnabled : true,
  });
  const [searchQ, setSearchQ] = useState('');
  const [showDrugInfo, setShowDrugInfo] = useState(false);
  const [drugApiLoading, setDrugApiLoading] = useState(false);
  const suggestions = useMemo(() => {
    if (!searchQ || searchQ.length < 2) return [];
    const q = searchQ.toLowerCase();
    return DRUG_DB.filter(d => d.name.toLowerCase().includes(q) || d.nameAr.includes(q)).slice(0, 5);
  }, [searchQ]);

  const upd = (k, v) => setForm(prev => ({ ...prev, [k]: v }));
  const selectDrug = (d) => {
    upd('name', d.name); upd('nameAr', d.nameAr); setSearchQ('');
    setShowDrugInfo(true);
  };
  const handleSearchDrug = () => {
    if (searchQ.trim().length >= 2) {
      upd('name', searchQ.trim());
      setShowDrugInfo(true);
    }
  };

  const addTime = () => upd('doseTimes', [...form.doseTimes, '12:00']);
  const removeTime = (idx) => upd('doseTimes', form.doseTimes.filter((_, i) => i !== idx));
  const updateTime = (idx, val) => upd('doseTimes', form.doseTimes.map((t, i) => i === idx ? val : t));

  const handleSave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const finalName = form.name.trim() || searchQ.trim();
    if (!finalName) { alert('اكتب اسم الدواء أولاً'); return; }
    const finalForm = { ...form, name: finalName };
    onSave({
      ...finalForm,
      pillsTotal: parseInt(form.pillsTotal) || 120,
      pillsPerDose: parseInt(form.pillsPerDose) || 2,
      pillsLeft: parseInt(form.pillsLeft) || 120,
      dosesPerDay: parseInt(form.dosesPerDay) || 3,
    });
  };

  const inputStyle = { width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 12, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' };
  const labelStyle = { fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3, display: 'block' };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }} onClick={onClose}>
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 500, maxHeight: '90vh', overflow: 'auto', borderRadius: 20, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', boxShadow: '0 20px 60px rgba(0,0,0,.5)' }}>
        <div style={{ padding: '16px 16px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: 16, fontWeight: 900, color: 'var(--text-primary)' }}>{med ? 'تعديل الدواء' : '➕ إضافة دواء جديد'}</h3>
          <button onClick={onClose} style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 18 }}>✕</button>
        </div>
        <div style={{ padding: '0 16px 16px' }}>
          <div style={{ marginBottom: 10 }}>
            <span style={labelStyle}>🔍 البحث في قاعدة البيانات</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input value={searchQ} onChange={e => { setSearchQ(e.target.value); if (e.target.value.length < 2) setShowDrugInfo(false); }}
                placeholder="اكتب اسم الدواء بالإنجليزي أو العربي" style={{ ...inputStyle, flex: 1 }} />
              {searchQ.length >= 2 && (
                <button type="button" onClick={handleSearchDrug}
                  style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid rgba(0,180,216,0.2)', background: 'rgba(0,180,216,0.08)', color: '#00b4d8', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
                  🔎 بحث
                </button>
              )}
            </div>
            {suggestions.length > 0 && (
              <div style={{ marginTop: 4, borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-card)', overflow: 'hidden' }}>
                {suggestions.map(d => (
                  <div key={d.name} onClick={() => selectDrug(d)} style={{ padding: '8px 12px', cursor: 'pointer', borderBottom: '1px solid var(--border-color)', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <b>{d.name}</b> <span style={{ color: 'var(--text-muted)', fontSize: 10 }}>— {d.nameAr}</span>
                    </div>
                    <span style={{ fontSize: 9, color: '#00b4d8', fontWeight: 600 }}>عرض التفاصيل ↗</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {showDrugInfo && form.name && form.name.length >= 2 && (
            <div style={{ marginBottom: 10 }}>
              <DrugInfoCard drugName={form.name} compact={true} />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <div><span style={labelStyle}>💊 اسم الدواء (إنجليزي)</span><input value={form.name} onChange={e => upd('name', e.target.value)} style={inputStyle} /></div>
            <div><span style={labelStyle}>💊 اسم الدواء (عربي)</span><input value={form.nameAr} onChange={e => upd('nameAr', e.target.value)} style={inputStyle} /></div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
            <div><span style={labelStyle}>📦 العبوة (حبة)</span><input type="number" value={form.pillsTotal} onChange={e => upd('pillsTotal', e.target.value)} min="1" style={inputStyle} /></div>
            <div><span style={labelStyle}>💊 حبات/جرعة</span><input type="number" value={form.pillsPerDose} onChange={e => upd('pillsPerDose', e.target.value)} min="1" style={inputStyle} /></div>
            <div><span style={labelStyle}>🔁 جرعات/يوم</span><input type="number" value={form.dosesPerDay} onChange={e => upd('dosesPerDay', e.target.value)} min="1" max="10" style={inputStyle} /></div>
          </div>

          <div style={{ marginBottom: 10 }}>
            <span style={labelStyle}>📅 نوع الجدول</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
              {SCHEDULE_OPTIONS.map(s => (
                <button key={s.id} type="button" onClick={() => upd('schedule', s.id)}
                  style={{ padding: 8, borderRadius: 10, border: '1px solid ' + (form.schedule === s.id ? 'rgba(0,180,216,0.2)' : 'var(--border-color)'), background: form.schedule === s.id ? 'rgba(0,180,216,0.07)' : 'var(--bg-card)', textAlign: 'center', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: form.schedule === s.id ? '#00b4d8' : 'var(--text-muted)', fontFamily: 'inherit' }}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: 10 }}>
            <span style={labelStyle}>🕐 أوقات الجرعات</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {form.doseTimes.map((t, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <input type="time" value={t} onChange={e => updateTime(i, e.target.value)}
                    style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'rgba(0,180,216,0.07)', color: '#00b4d8', fontSize: 11, fontWeight: 700, fontFamily: 'inherit', outline: 'none', width: 100 }} />
                  {form.doseTimes.length > 1 && <button type="button" onClick={() => removeTime(i)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: 14 }}>✕</button>}
                </div>
              ))}
              <button type="button" onClick={addTime} style={{ padding: '6px 10px', borderRadius: 8, border: '1px dashed rgba(0,180,216,0.2)', background: 'transparent', color: '#00b4d8', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>+ وقت</button>
            </div>
          </div>

          <div style={{ marginBottom: 10 }}>
            <span style={labelStyle}>📝 تعليمات الاستخدام</span>
            <input value={form.instructions} onChange={e => upd('instructions', e.target.value)} placeholder="بعد الأكل مع كوب ماء كامل" style={inputStyle} />
          </div>

          {med && (
            <div style={{ marginBottom: 10 }}>
              <span style={labelStyle}>📦 الحبات المتبقية</span>
              <input type="number" value={form.pillsLeft} onChange={e => upd('pillsLeft', e.target.value)} min="0" style={inputStyle} />
            </div>
          )}

          {form.schedule === 'cycle' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
              <div><span style={labelStyle}>🔄 أيام العلاج</span><input type="number" value={form.cycleOn} onChange={e => upd('cycleOn', parseInt(e.target.value) || 14)} min="1" style={inputStyle} /></div>
              <div><span style={labelStyle}>🔄 أيام الراحة</span><input type="number" value={form.cycleOff} onChange={e => upd('cycleOff', parseInt(e.target.value) || 7)} min="0" style={inputStyle} /></div>
            </div>
          )}

          <div style={{ padding: 12, borderRadius: 12, background: 'rgba(239,68,68,0.04)', border: '1px solid rgba(239,68,68,0.12)', marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#ef4444', marginBottom: 8 }}>🔔 تنبيهات الدواء</div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, padding: '8px 10px', borderRadius: 8, background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', flex: 1 }}>
                <input type="checkbox" checked={form.alertEnabled} onChange={e => upd('alertEnabled', e.target.checked)} style={{ accentColor: '#00c896' }} />
                تفعيل التنبيهات
              </label>
            </div>

            {form.alertEnabled && (
              <>
                <div style={{ marginBottom: 8 }}>
                  <span style={labelStyle}>🔊 نوع التنبيه الصوتي</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                    {[{ id: 'sound', label: '🔊 صوت', desc: 'تنبيه صوتي' }, { id: 'vibrate', label: '📳 اهتزاز', desc: 'اهتزاز الجهاز' }, { id: 'silent', label: '🔇 هادئ', desc: 'إشعار فقط' }].map(a => (
                      <button key={a.id} type="button" onClick={() => upd('alertType', a.id)}
                        style={{ padding: '8px 6px', borderRadius: 8, border: '1px solid ' + (form.alertType === a.id ? 'rgba(239,68,68,0.3)' : 'var(--border-color)'), background: form.alertType === a.id ? 'rgba(239,68,68,0.08)' : 'var(--bg-card)', textAlign: 'center', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: form.alertType === a.id ? '#ef4444' : 'var(--text-muted)', fontFamily: 'inherit', lineHeight: 1.4 }}>
                        <div>{a.label}</div>
                        <div style={{ fontSize: 8, fontWeight: 500, marginTop: 2 }}>{a.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginBottom: 6 }}>
                  <span style={labelStyle}>📧 البريد الإلكتروني (مستقبلاً)</span>
                  <input type="email" value={form.alertEmail} onChange={e => upd('alertEmail', e.target.value)} placeholder="example@email.com" style={inputStyle} />
                  
                </div>

                <div style={{ marginBottom: 0 }}>
                  <span style={labelStyle}>📱 رقم الهاتف (مستقبلاً)</span>
                  <input type="tel" value={form.alertPhone} onChange={e => upd('alertPhone', e.target.value)} placeholder="+20 1XXXXXXXXX" style={inputStyle} />
                  
                </div>
              </>
            )}
          </div>

          <button type="button" onClick={handleSave} style={{ width: '100%', padding: 14, borderRadius: 12, border: 'none', background: 'linear-gradient(135deg, #00c896, #00a07a)', color: '#fff', fontSize: 15, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit', transition: 'all .2s', marginTop: 4, boxShadow: '0 4px 15px rgba(0,200,150,0.3)' }}>
            {med ? '💾 حفظ التعديلات' : '➕ إضافة الدواء'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
