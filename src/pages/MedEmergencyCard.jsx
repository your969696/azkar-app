import { useState } from 'react';
import { motion } from 'framer-motion';
import { getEmergency, saveEmergency, getMeds, getConfig } from '../utils/medications';

export default function MedEmergencyCard() {
  const [card, setCard] = useState(() => {
    const saved = getEmergency();
    return {
      name: saved.name || '',
      bloodType: saved.bloodType || '',
      allergies: saved.allergies || '',
      conditions: saved.conditions || '',
      medications: saved.medications || '',
      doctorName: saved.doctorName || '',
      doctorPhone: saved.doctorPhone || '',
      emergencyContact1: saved.emergencyContact1 || '',
      emergencyPhone1: saved.emergencyPhone1 || '',
      emergencyContact2: saved.emergencyContact2 || '',
      emergencyPhone2: saved.emergencyPhone2 || '',
      insurance: saved.insurance || '',
      notes: saved.notes || '',
    };
  });

  const [editing, setEditing] = useState(!card.name);
  const [showActions, setShowActions] = useState(false);

  const upd = (key, val) => setCard(prev => ({ ...prev, [key]: val }));

  const save = () => {
    saveEmergency(card);
    setEditing(false);
    setShowActions(false);
  };

  const autoFillMeds = () => {
    const meds = getMeds().filter(m => m.active);
    const medList = meds.map(m => m.name + (m.nameAr ? ' (' + m.nameAr + ')' : '') + ' - ' + m.dosesPerDay + ' جرعات/يوم').join('\n');
    upd('medications', medList);
  };

  const printCard = () => {
    const w = window.open('', '_blank');
    const meds = card.medications.split('\n').map(m => '<li>' + m + '</li>').join('');
    w.document.write('<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>بطاقة طوارئ</title><style>');
    w.document.write('body{font-family:sans-serif;padding:40px;color:#333;line-height:1.8}');
    w.document.write('.card{border:3px solid #ef4444;border-radius:16px;padding:30px;max-width:600px;margin:0 auto}');
    w.document.write('.title{font-size:24px;font-weight:bold;text-align:center;color:#ef4444;margin-bottom:20px;border-bottom:2px solid #ef4444;padding-bottom:10px}');
    w.document.write('.section{margin-bottom:15px}');
    w.document.write('.label{font-weight:bold;color:#666;font-size:14px}');
    w.document.write('.value{font-size:16px;font-weight:600}');
    w.document.write('.blood{font-size:28px;font-weight:900;color:#ef4444;text-align:center;padding:10px;border:2px solid #ef4444;border-radius:10px;margin:10px 0}');
    w.document.write('li{margin:4px 0}');
    w.document.write('@media print{body{padding:10px}}');
    w.document.write('</style></head><body><div class="card">');
    w.document.write('<div class="title">🆘 بطاقة طوارئ طبية</div>');
    if (card.name) w.document.write('<div class="section"><div class="label">الاسم</div><div class="value">' + card.name + '</div></div>');
    if (card.bloodType) w.document.write('<div class="blood">فصيلة الدم: ' + card.bloodType + '</div>');
    if (card.allergies) w.document.write('<div class="section"><div class="label">⚠️ الحساسيات</div><div class="value">' + card.allergies + '</div></div>');
    if (card.conditions) w.document.write('<div class="section"><div class="label">الأمراض المزمنة</div><div class="value">' + card.conditions + '</div></div>');
    if (meds) w.document.write('<div class="section"><div class="label">💊 الأدوية الحالية</div><ul>' + meds + '</ul></div>');
    if (card.doctorName) w.document.write('<div class="section"><div class="label">الطبيب المعالج</div><div class="value">' + card.doctorName + (card.doctorPhone ? ' — ' + card.doctorPhone : '') + '</div></div>');
    if (card.emergencyContact1) w.document.write('<div class="section"><div class="label">جهة اتصال طوارئ 1</div><div class="value">' + card.emergencyContact1 + (card.emergencyPhone1 ? ' — ' + card.emergencyPhone1 : '') + '</div></div>');
    if (card.emergencyContact2) w.document.write('<div class="section"><div class="label">جهة اتصال طوارئ 2</div><div class="value">' + card.emergencyContact2 + (card.emergencyPhone2 ? ' — ' + card.emergencyPhone2 : '') + '</div></div>');
    if (card.insurance) w.document.write('<div class="section"><div class="label">التأمين</div><div class="value">' + card.insurance + '</div></div>');
    if (card.notes) w.document.write('<div class="section"><div class="label">ملاحظات</div><div class="value">' + card.notes + '</div></div>');
    w.document.write('</div><script>window.print();<\/script></body></html>');
    w.document.close();
  };

  const shareCard = async () => {
    const text = '🆘 بطاقة طوارئ طبية\n' + '═══════════════\n' +
      (card.name ? 'الاسم: ' + card.name + '\n' : '') +
      (card.bloodType ? 'فصيلة الدم: ' + card.bloodType + '\n' : '') +
      (card.allergies ? 'الحساسيات: ' + card.allergies + '\n' : '') +
      (card.conditions ? 'الأمراض: ' + card.conditions + '\n' : '') +
      (card.medications ? 'الأدوية:\n' + card.medications + '\n' : '') +
      (card.doctorName ? 'الطبيب: ' + card.doctorName + (card.doctorPhone ? ' — ' + card.doctorPhone : '') + '\n' : '') +
      (card.emergencyContact1 ? 'طوارئ 1: ' + card.emergencyContact1 + (card.emergencyPhone1 ? ' — ' + card.emergencyPhone1 : '') + '\n' : '') +
      (card.emergencyContact2 ? 'طوارئ 2: ' + card.emergencyContact2 + (card.emergencyPhone2 ? ' — ' + card.emergencyPhone2 : '') + '\n' : '') +
      (card.insurance ? 'التأمين: ' + card.insurance + '\n' : '') +
      (card.notes ? 'ملاحظات: ' + card.notes + '\n' : '');
    if (navigator.share) {
      try { await navigator.share({ title: 'بطاقة طوارئ', text }); } catch {}
    } else {
      navigator.clipboard?.writeText(text);
      alert('تم نسخ البطاقة!');
    }
  };

  const fieldStyle = { width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' };
  const labelStyle = { fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 3, display: 'block' };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', padding: '0 0 100px' }}>
      <div style={{ padding: '16px 16px 8px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>🆘</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 18, fontWeight: 900, color: 'var(--text-primary)' }}>بطاقة الطوارئ</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>معلومات طبية للطوارئ</div>
        </div>
        {!editing && (
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => setShowActions(!showActions)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>⚙️</button>
            <button onClick={() => setEditing(true)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid rgba(0,200,150,0.2)', background: 'rgba(0,200,150,0.08)', color: '#00c896', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>✎ تعديل</button>
          </div>
        )}
      </div>

      {showActions && !editing && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} style={{ padding: '0 16px 12px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={printCard} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid rgba(0,180,216,0.2)', background: 'rgba(0,180,216,0.08)', color: '#00b4d8', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>🖨️ طباعة</button>
          <button onClick={shareCard} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid rgba(0,200,150,0.2)', background: 'rgba(0,200,150,0.08)', color: '#00c896', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>📤 مشاركة</button>
        </motion.div>
      )}

      <div style={{ padding: '0 16px' }}>
        {editing ? (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 10 }}>👤 البيانات الشخصية</div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>الاسم الكامل</span><input value={card.name} onChange={e => upd('name', e.target.value)} style={fieldStyle} /></div>
              <div style={{ marginBottom: 8 }}>
                <span style={labelStyle}>فصيلة الدم</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bt => (
                    <button key={bt} onClick={() => upd('bloodType', bt)} style={{ padding: '8px 14px', borderRadius: 8, border: `1px solid ${card.bloodType === bt ? '#ef4444' : 'var(--border-color)'}`, background: card.bloodType === bt ? 'rgba(239,68,68,0.12)' : 'var(--bg-card)', color: card.bloodType === bt ? '#ef4444' : 'var(--text-muted)', cursor: 'pointer', fontSize: 13, fontWeight: 800, fontFamily: 'inherit' }}>{bt}</button>
                  ))}
                </div>
              </div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>⚠️ الحساسيات</span><textarea value={card.allergies} onChange={e => upd('allergies', e.target.value)} placeholder="حساسية من البنسلين، الأسبرين..." rows={2} style={{ ...fieldStyle, resize: 'vertical', minHeight: 50 }} /></div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>الأمراض المزمنة</span><textarea value={card.conditions} onChange={e => upd('conditions', e.target.value)} placeholder="السكري، ضغط الدم..." rows={2} style={{ ...fieldStyle, resize: 'vertical', minHeight: 50 }} /></div>
            </div>

            <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)' }}>💊 الأدوية الحالية</div>
                <button onClick={autoFillMeds} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid rgba(0,180,216,0.2)', background: 'rgba(0,180,216,0.08)', color: '#00b4d8', cursor: 'pointer', fontSize: 10, fontWeight: 700 }}>🔄 تلقائي من القائمة</button>
              </div>
              <textarea value={card.medications} onChange={e => upd('medications', e.target.value)} placeholder="ميتفورمين 500mg - 3 جرعات/يوم&#10;أملوديبين 5mg - جرعة واحدة" rows={4} style={{ ...fieldStyle, resize: 'vertical', minHeight: 80, fontFamily: 'monospace', fontSize: 12 }} />
            </div>

            <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 8 }}>📞 جهات الاتصال</div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>الطبيب المعالج</span><input value={card.doctorName} onChange={e => upd('doctorName', e.target.value)} placeholder="د. أحمد" style={fieldStyle} /></div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>هاتف الطبيب</span><input value={card.doctorPhone} onChange={e => upd('doctorPhone', e.target.value)} placeholder="01012345678" style={fieldStyle} /></div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>جهة اتصال طوارئ 1</span><input value={card.emergencyContact1} onChange={e => upd('emergencyContact1', e.target.value)} placeholder="الاسم" style={fieldStyle} /></div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>هاتف طوارئ 1</span><input value={card.emergencyPhone1} onChange={e => upd('emergencyPhone1', e.target.value)} placeholder="01012345678" style={fieldStyle} /></div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>جهة اتصال طوارئ 2</span><input value={card.emergencyContact2} onChange={e => upd('emergencyContact2', e.target.value)} placeholder="الاسم" style={fieldStyle} /></div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>هاتف طوارئ 2</span><input value={card.emergencyPhone2} onChange={e => upd('emergencyPhone2', e.target.value)} placeholder="01012345678" style={fieldStyle} /></div>
            </div>

            <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 8 }}>📋 معلومات إضافية</div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>رقم التأمين</span><input value={card.insurance} onChange={e => upd('insurance', e.target.value)} style={fieldStyle} /></div>
              <div style={{ marginBottom: 8 }}><span style={labelStyle}>ملاحظات</span><textarea value={card.notes} onChange={e => upd('notes', e.target.value)} placeholder="معلومات إضافية..." rows={2} style={{ ...fieldStyle, resize: 'vertical', minHeight: 50 }} /></div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={save} style={{ flex: 1, padding: 12, borderRadius: 12, border: 'none', background: 'linear-gradient(135deg, #00c896, #00a07a)', color: '#fff', fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>💾 حفظ البطاقة</button>
              <button onClick={() => setEditing(false)} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-muted)', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>إلغاء</button>
            </div>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {card.name ? (
              <div style={{ padding: 16, borderRadius: 16, background: 'var(--bg-card)', border: '2px solid rgba(239,68,68,0.2)', marginBottom: 10 }}>
                <div style={{ textAlign: 'center', fontSize: 20, fontWeight: 900, color: '#ef4444', marginBottom: 12, paddingBottom: 12, borderBottom: '2px solid rgba(239,68,68,0.15)' }}>🆘 بطاقة طوارئ طبية</div>
                <div style={{ marginBottom: 8 }}><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>الاسم</span><div style={{ fontWeight: 800, color: 'var(--text-primary)' }}>{card.name}</div></div>
                {card.bloodType && <div style={{ textAlign: 'center', padding: 10, borderRadius: 10, border: '2px solid #ef4444', marginBottom: 12, fontSize: 22, fontWeight: 900, color: '#ef4444' }}>فصيلة الدم: {card.bloodType}</div>}
                {card.allergies && <div style={{ marginBottom: 8 }}><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>⚠️ الحساسيات</span><div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{card.allergies}</div></div>}
                {card.conditions && <div style={{ marginBottom: 8 }}><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>الأمراض المزمنة</span><div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{card.conditions}</div></div>}
                {card.medications && <div style={{ marginBottom: 8 }}><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>💊 الأدوية</span><pre style={{ fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: 0 }}>{card.medications}</pre></div>}
                {card.doctorName && <div style={{ marginBottom: 8 }}><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>الطبيب</span><div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{card.doctorName}{card.doctorPhone && ' — ' + card.doctorPhone}</div></div>}
                {card.emergencyContact1 && <div style={{ marginBottom: 8 }}><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>طوارئ 1</span><div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{card.emergencyContact1}{card.emergencyPhone1 && ' — ' + card.emergencyPhone1}</div></div>}
                {card.emergencyContact2 && <div style={{ marginBottom: 8 }}><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>طوارئ 2</span><div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{card.emergencyContact2}{card.emergencyPhone2 && ' — ' + card.emergencyPhone2}</div></div>}
                {card.insurance && <div style={{ marginBottom: 8 }}><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>التأمين</span><div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{card.insurance}</div></div>}
                {card.notes && <div style={{ marginBottom: 8 }}><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>ملاحظات</span><div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{card.notes}</div></div>}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                <div style={{ fontSize: 60, marginBottom: 12 }}>🆘</div>
                <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>لم تُنشأ بطاقة طوارئ بعد</div>
                <div style={{ fontSize: 12, marginBottom: 16 }}>أنشئ بطاقتك لتسهيل الوصول لمعلوماتك الطبية في حالات الطوارئ</div>
                <button onClick={() => setEditing(true)} style={{ padding: '12px 24px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg, #ef4444, #dc2626)', color: '#fff', fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>🆘 إنشاء بطاقة طوارئ</button>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
