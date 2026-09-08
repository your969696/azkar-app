import { DRUG_DB, INTERACTION_MAP } from '../data/drug-database';
const KEYS = {
  meds: 'med_meds',
  doses: 'med_doses',
  config: 'med_config',
  patients: 'med_patients',
  health: 'med_health',
  appointments: 'med_appointments',
  emergency: 'med_emergency',
};

function load(key, fallback = []) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function save(key, data) { localStorage.setItem(key, JSON.stringify(data)); }

export function getMeds() {
  const meds = load(KEYS.meds);
  const seen = new Map();
  const clean = [];
  for (const m of meds) {
    const key = m.name.toLowerCase();
    if (seen.has(key)) {
      const old = seen.get(key);
      if (m.pillsLeft > old.pillsLeft) { seen.set(key, m); }
    } else { seen.set(key, m); }
  }
  for (const m of meds) {
    if (seen.get(m.name.toLowerCase()) === m) clean.push(m);
  }
  if (clean.length !== meds.length) save(KEYS.meds, clean);
  return clean;
}
export function saveMeds(meds) { save(KEYS.meds, meds); }
export function getDoses() {
  const doses = load(KEYS.doses);
  const meds = load(KEYS.meds);
  const medIds = new Set(meds.map(m => m.id));
  const seen = new Set();
  const clean = [];
  for (const d of doses) {
    if (!seen.has(d.id) && medIds.has(d.medId)) {
      seen.add(d.id);
      clean.push(d);
    }
  }
  if (clean.length !== doses.length) save(KEYS.doses, clean);
  return clean;
}
export function saveDoses(doses) { save(KEYS.doses, doses); }
export function getConfig() { return load(KEYS.config, { patient: '', pEmail: '', caregiver: '', cEmail: '', thresholdLow: 10, thresholdCrit: 5, lateMin: 30, remindBefore: 5 }); }
export function saveConfig(cfg) { save(KEYS.config, cfg); }
export function getPatients() { return load(KEYS.patients); }
export function savePatients(p) { save(KEYS.patients, p); }
export function getHealthMetrics() { return load(KEYS.health); }
export function saveHealthMetrics(h) { save(KEYS.health, h); }
export function getAppointments() { return load(KEYS.appointments); }
export function saveAppointments(a) { save(KEYS.appointments, a); }
export function getEmergency() { return load(KEYS.emergency, {}); }
export function saveEmergency(e) { save(KEYS.emergency, e); }

export function getMedById(id) { return getMeds().find(m => m.id === id); }
export function getMedByName(name) { return DRUG_DB.find(d => d.name.toLowerCase() === name.toLowerCase() || d.nameAr === name); }

export function generateDoses(med) {
  if (med.schedule === 'asNeeded') return [];
  const existing = getDoses();
  const newDoses = [];
  const now = new Date();
  for (let d = 0; d < 8; d++) {
    const date = new Date(now); date.setDate(date.getDate() + d);
    const dateStr = date.toISOString().split('T')[0];
    const dayOfWeek = date.getDay();
    if (med.schedule === 'weekly' && dayOfWeek !== 1) continue;
    if (med.schedule === 'every2' && d % 2 !== 0) continue;
    if (med.schedule === 'cycle') {
      const cycleDay = d % ((med.cycleOn || 14) + (med.cycleOff || 7));
      if (cycleDay >= (med.cycleOn || 14)) continue;
    }
    med.doseTimes.forEach(time => {
      const doseId = med.id + '_' + dateStr + '_' + time;
      if (!existing.find(x => x.id === doseId)) {
        newDoses.push({ id: doseId, medId: med.id, date: dateStr, time, pills: med.pillsPerDose, status: 'pending', createdAt: new Date().toISOString() });
      }
    });
  }
  saveDoses([...existing, ...newDoses]);
  return newDoses;
}

export function checkInteractions(medName1, medName2) {
  const key1 = medName1 + '+' + medName2;
  const key2 = medName2 + '+' + medName1;
  return INTERACTION_MAP[key1] || INTERACTION_MAP[key2] || null;
}

export function checkAllInteractions(newMedName) {
  const meds = getMeds();
  const results = [];
  meds.forEach(m => {
    if (m.name === newMedName) return;
    const interaction = checkInteractions(newMedName, m.name);
    if (interaction) results.push({ with: m.name, withAr: m.nameAr || m.name, ...interaction });
  });
  return results;
}

export function calcDaysLeft(med) {
  if (!med.pillsPerDose || !med.dosesPerDay) return '--';
  return Math.floor((med.pillsLeft || 0) / (med.pillsPerDose * med.dosesPerDay));
}

export function calcAdherence(medId) {
  const doses = getDoses().filter(d => d.medId === medId && d.status !== 'pending');
  if (!doses.length) return 0;
  return Math.round(doses.filter(d => d.status === 'taken').length / doses.length * 100);
}

export function calcOverallAdherence() {
  const doses = getDoses().filter(d => d.status !== 'pending');
  if (!doses.length) return 0;
  return Math.round(doses.filter(d => d.status === 'taken').length / doses.length * 100);
}

export function timeToMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
export function formatRemaining(min) {
  if (min <= 0) return 'الآن!';
  if (min > 60) return Math.floor(min / 60) + ' ساعة و ' + (min % 60) + ' دقيقة';
  return min + ' دقيقة';
}

export function exportMedData() {
  const data = { meds: getMeds(), doses: getDoses(), config: getConfig(), patients: getPatients(), health: getHealthMetrics(), appointments: getAppointments(), emergency: getEmergency(), exportDate: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'med_backup_' + new Date().toISOString().split('T')[0] + '.json'; a.click();
}

export function importMedData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.meds) saveMeds(data.meds);
        if (data.doses) saveDoses(data.doses);
        if (data.config) saveConfig(data.config);
        if (data.patients) savePatients(data.patients);
        if (data.health) saveHealthMetrics(data.health);
        if (data.appointments) saveAppointments(data.appointments);
        if (data.emergency) saveEmergency(data.emergency);
        resolve(true);
      } catch { reject(new Error('Invalid file')); }
    };
    reader.readAsText(file);
  });
}

export function getReminderText(dose, med) {
  return (med?.name || 'دواء') + ' - الجرعة في ' + dose.time + ' - ' + dose.pills + ' حبة - ' + (med?.instructions || '');
}

// === REFILL REMINDERS ===
export function getRefillAlerts() {
  const meds = getMeds().filter(m => m.active && (m.pillsLeft || 0) > 0);
  const cfg = getConfig();
  return meds.map(m => {
    const daysLeft = calcDaysLeft(m);
    const thresholdDays = 3;
    const needsRefill = typeof daysLeft === 'number' && daysLeft <= thresholdDays;
    return { ...m, daysLeft, needsRefill, pillStatus: (m.pillsLeft || 0) <= cfg.thresholdCrit ? 'critical' : (m.pillsLeft || 0) <= cfg.thresholdLow ? 'low' : 'ok' };
  }).filter(m => m.needsRefill);
}

export function getRefillText(med) {
  const daysLeft = calcDaysLeft(med);
  if (typeof daysLeft !== 'number') return '';
  if (daysLeft <= 0) return 'انتهى الدواء! يجب تجديد الوصفة فوراً';
  if (daysLeft <= 1) return 'الدواء سينتهي غداً! جدد الوصفة';
  return 'الدواء سينتهي خلال ' + daysLeft + ' أيام — جدد الوصفة';
}

// === MULTI-PATIENT SUPPORT ===
export function getActivePatient() {
  return load('med_active_patient', null);
}
export function setActivePatient(id) {
  save('med_active_patient', id);
}
export function addPatient(patient) {
  const patients = getPatients();
  const newPatient = { id: Date.now().toString(36), ...patient, createdAt: new Date().toISOString() };
  patients.push(newPatient);
  savePatients(patients);
  return newPatient;
}
export function updatePatient(id, data) {
  const patients = getPatients().map(p => p.id === id ? { ...p, ...data } : p);
  savePatients(patients);
}
export function deletePatient(id) {
  const patients = getPatients().filter(p => p.id !== id);
  savePatients(patients);
  if (getActivePatient() === id) setActivePatient(null);
}
export function getPatientById(id) {
  return getPatients().find(p => p.id === id);
}

// === PDF EXPORT ===
export function generateReportData() {
  const meds = getMeds();
  const doses = getDoses();
  const cfg = getConfig();
  const now = new Date();
  const weekAgo = new Date(now); weekAgo.setDate(weekAgo.getDate() - 7);
  const weekDoses = doses.filter(d => new Date(d.date) >= weekAgo);
  const taken = weekDoses.filter(d => d.status === 'taken').length;
  const total = weekDoses.filter(d => d.status !== 'pending').length;
  const adherence = total > 0 ? Math.round(taken / total * 100) : 0;
  return { meds, doses: weekDoses, adherence, taken, total, weekStart: weekAgo.toISOString().split('T')[0], weekEnd: now.toISOString().split('T')[0] };
}

export function exportReportAsText() {
  const r = generateReportData();
  let txt = '═══════════════════════════════\n';
  txt += '  تقرير الأدوية الأسبوعي\n';
  txt += '  من: ' + r.weekStart + ' إلى: ' + r.weekEnd + '\n';
  txt += '═══════════════════════════════\n\n';
  txt += '📊 نسبة الالتزام: ' + r.adherence + '% (' + r.taken + '/' + r.total + ')\n\n';
  txt += '💊 الأدوية (' + r.meds.length + '):\n';
  r.meds.forEach(m => { txt += '  • ' + m.name + (m.nameAr ? ' (' + m.nameAr + ')' : '') + ' — ' + m.dosesPerDay + ' جرعات/يوم — ' + (m.pillsLeft || 0) + ' حبة متبقية\n'; });
  txt += '\n⏰ الجرعات اليومية:\n';
  const today = now.toISOString().split('T')[0];
  const todayDoses = r.doses.filter(d => d.date === today);
  todayDoses.forEach(d => {
    const med = r.meds.find(m => m.id === d.medId);
    const status = d.status === 'taken' ? '✅' : d.status === 'missed' ? '❌' : '⏳';
    txt += '  ' + status + ' ' + d.time + ' — ' + (med?.name || '?') + ' — ' + d.pills + ' حبة\n';
  });
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'تقرير_الأدوية_' + r.weekEnd + '.txt'; a.click();
}

export function exportReportAsCSV() {
  const r = generateReportData();
  let csv = 'الدواء,الجرعة,التاريخ,الوقت,الحالة,الحبات\n';
  r.doses.forEach(d => {
    const med = r.meds.find(m => m.id === d.medId);
    const status = d.status === 'taken' ? 'مأخوذ' : d.status === 'missed' ? 'فوات' : 'قيد الانتظار';
    csv += (med?.name || '') + ',' + d.pills + ',' + d.date + ',' + d.time + ',' + status + ',' + d.pills + '\n';
  });
  const bom = '\uFEFF';
  const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'تقرير_الأدوية_' + r.weekEnd + '.csv'; a.click();
}

// === CLOUD BACKUP (Firebase) ===
export async function cloudBackup() {
  const { db } = await import('../firebase').catch(() => ({ db: null }));
  if (!db) throw new Error('Firebase غير متصل');
  const { collection, addDoc, serverTimestamp } = await import('firebase/firestore');
  const data = { meds: getMeds(), doses: getDoses(), config: getConfig(), patients: getPatients(), health: getHealthMetrics(), appointments: getAppointments(), emergency: getEmergency(), backupDate: new Date().toISOString(), device: 'electron' };
  const docRef = await addDoc(collection(db, 'med_backups'), { ...data, createdAt: serverTimestamp() });
  return docRef.id;
}

export async function cloudRestore(backupId) {
  const { db } = await import('../firebase').catch(() => ({ db: null }));
  if (!db) throw new Error('Firebase غير متصل');
  const { doc, getDoc } = await import('firebase/firestore');
  const docRef = doc(db, 'med_backups', backupId);
  const snapshot = await getDoc(docRef);
  if (!snapshot.exists()) throw new Error('النسخة الاحتياطية غير موجودة');
  const data = snapshot.data();
  if (data.meds) saveMeds(data.meds);
  if (data.doses) saveDoses(data.doses);
  if (data.config) saveConfig(data.config);
  if (data.patients) savePatients(data.patients);
  if (data.health) saveHealthMetrics(data.health);
  if (data.appointments) saveAppointments(data.appointments);
  if (data.emergency) saveEmergency(data.emergency);
  return true;
}

// === BARCODE SCANNING ===
export function lookupBarcode(code) {
  
  return DRUG_DB.find(d => d.barcode === code || d.ean === code || d.code === code) || null;
}

// Manual barcode entry - no external library needed
export function findMedBySearch(q) {
  if (!q || q.length < 2) return [];
  const lower = q.toLowerCase();
  const meds = getMeds();
  
  const fromDb = DRUG_DB.filter(d => d.name.toLowerCase().includes(lower) || (d.nameAr && d.nameAr.includes(q))).map(d => ({ source: 'db', ...d }));
  const fromSaved = meds.filter(m => m.name.toLowerCase().includes(lower) || (m.nameAr && m.nameAr.includes(q))).map(m => ({ source: 'saved', ...m }));
  return [...fromSaved, ...fromDb];
}



// === MEDICATION REMINDERS ENGINE ===
const WEB3FORMS_KEY = 'd40b86cf-076a-4f00-bcfa-a7e86e876d6d';
const MED_REMINDER_KEY = 'med_notified_batches';
const MED_DAILY_COUNT_KEY = 'med_daily_email_count';

function getNotifiedBatches() {
  try { return JSON.parse(localStorage.getItem(MED_REMINDER_KEY) || '{}'); } catch { return {}; }
}
function markBatchNotified(timeKey) {
  const batches = getNotifiedBatches();
  batches[timeKey] = Date.now();
  const dayAgo = Date.now() - 86400000;
  Object.keys(batches).forEach(k => { if (batches[k] < dayAgo) delete batches[k]; });
  localStorage.setItem(MED_REMINDER_KEY, JSON.stringify(batches));
}
function wasBatchNotified(timeKey) {
  const batches = getNotifiedBatches();
  return batches[timeKey] && (Date.now() - batches[timeKey]) < 25 * 60 * 1000;
}
function getDailyEmailCount() {
  try {
    const data = JSON.parse(localStorage.getItem(MED_DAILY_COUNT_KEY) || '{"date":"","count":0}');
    const today = new Date().toISOString().split('T')[0];
    return data.date !== today ? 0 : data.count;
  } catch { return 0; }
}
function incrementDailyEmailCount() {
  const today = new Date().toISOString().split('T')[0];
  const count = getDailyEmailCount() + 1;
  localStorage.setItem(MED_DAILY_COUNT_KEY, JSON.stringify({ date: today, count }));
}

export function getPendingBatches() {
  const todayStr = new Date().toISOString().split('T')[0];
  const doses = getDoses().filter(d => d.status === 'pending' && d.date === todayStr);
  const meds = getMeds();
  const groups = {};
  doses.forEach(d => {
    if (!groups[d.time]) groups[d.time] = [];
    const med = meds.find(m => m.id === d.medId);
    if (med) groups[d.time].push({ dose: d, med });
  });
  return groups;
}

export async function sendCombinedReminderEmail(medList, alertEmail) {
  if (!alertEmail || !alertEmail.includes('@')) return false;
  if (getDailyEmailCount() >= 5) return false;
  const medLines = medList.map(({ med, dose }) =>
    '• ' + (med.nameAr || med.name) + ' (' + med.name + ')' + ' — ' + dose.pills + ' حبة — ' + (med.instructions || '')
  ).join('\n');
  const time = medList[0]?.dose.time || '--:--';
  try {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        name: 'تنبيه أدوية — ' + medList.length + ' أدوية',
        email: alertEmail,
        subject: '💊 تنبيه جرعة ' + medList.length + ' أدوية — الساعة ' + time,
        message: [
          '💊 تنبيه جرعة أدوية',
          'الوقت: ' + time,
          'عدد الأدوية: ' + medList.length + ' أدوية',
          '',
          medLines,
          '',
          'الحبات المتبقية:',
          ...medList.map(({ med }) => '  ' + (med.nameAr || med.name) + ': ' + (med.pillsLeft || 0) + ' حبة'),
          '',
          '———',
          'أرسلت من تطبيق مرشد الأذكار',
        ].join('\n'),
        from_name: 'مرشد الأذكار — تنبيه أدوية',
        _captcha: 'false',
      }),
    });
    const data = await res.json();
    if (data.success) { incrementDailyEmailCount(); return true; }
    return false;
  } catch { return false; }
}

export function playReminderSound(type) {
  if (type === 'vibrate') {
    try { navigator.vibrate([200, 100, 200, 100, 200]); } catch {}
    return;
  }
  if (type === 'silent') return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [523, 659, 784, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = freq; osc.type = 'sine';
      gain.gain.setValueAtTime(0.3, ctx.currentTime + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.3);
      osc.start(ctx.currentTime + i * 0.15);
      osc.stop(ctx.currentTime + i * 0.15 + 0.3);
    });
  } catch {}
}

export function checkMedReminders() {
  const todayStr = new Date().toISOString().split('T')[0];
  const doses = getDoses().filter(d => d.status === 'pending' && d.date === todayStr);
  const meds = getMeds();
  const now = new Date();
  const curMin = now.getHours() * 60 + now.getMinutes();

  const batches = {};
  doses.forEach(d => {
    const [h, m] = d.time.split(':').map(Number);
    const doseMin = h * 60 + m;
    const diff = doseMin - curMin;
    if (diff <= 15 && diff >= -60 && !wasBatchNotified(d.time)) {
      const med = meds.find(x => x.id === d.medId);
      if (med && med.alertEnabled !== false) {
        if (!batches[d.time]) batches[d.time] = [];
        batches[d.time].push({ dose: d, med, diff });
      }
    }
  });

  Object.entries(batches).forEach(([time, items]) => {
    markBatchNotified(time);
    const count = items.length;
    const names = items.map(x => x.med.nameAr || x.med.name).join(' + ');
    const isLate = items.some(x => x.diff <= 0);

    const title = isLate ? '⏰ فاتت الجرعة!' : '💊 حان وقت الأدوية';
    const body = count === 1
      ? names + ' — ' + items[0].dose.pills + ' حبة — ' + time
      : count + ' أدوية: ' + names + ' — ' + time;

    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification(title, { body, tag: 'med-batch-' + time, icon: '/favicon.ico' }); } catch {}
    }

    const primaryAlertType = items[0].med.alertType || 'sound';
    playReminderSound(primaryAlertType);

    const allEmails = [...new Set(items.map(x => x.med.alertEmail).filter(e => e && e.includes('@')))];
    if (allEmails.length > 0) {
      allEmails.forEach(email => sendCombinedReminderEmail(items, email));
    }
  });

  return batches;
}

export function markBatchTaken(time) {
  const doses = getDoses();
  const toUpdate = doses.filter(d => d.time === time && d.status === 'pending');
  if (toUpdate.length === 0) return 0;
  const now = new Date().toISOString();
  const updated = doses.map(d => {
    if (d.time === time && d.status === 'pending') {
      return { ...d, status: 'taken', markedAt: now };
    }
    return d;
  });
  saveDoses(updated);
  return toUpdate.length;
}

export function requestMedNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}
