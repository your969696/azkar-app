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

export function getMeds() { return load(KEYS.meds); }
export function saveMeds(meds) { save(KEYS.meds, meds); }
export function getDoses() { return load(KEYS.doses); }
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
  const doses = getDoses();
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
      if (!doses.find(x => x.id === doseId)) {
        doses.push({ id: doseId, medId: med.id, date: dateStr, time, pills: med.pillsPerDose, status: 'pending', createdAt: new Date().toISOString() });
      }
    });
  }
  saveDoses(doses);
  return doses;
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
