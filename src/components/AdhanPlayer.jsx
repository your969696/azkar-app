import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { playAzan, stopAzan, toggleAzan, isAzanPlaying, getAdhanAudio } from '../utils/sound';

function formatTime(s) {
  if (!s || isNaN(s)) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function AdhanPlayer() {
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const progressRef = useRef(null);

  useEffect(() => {
    const iv = setInterval(() => {
      const a = getAdhanAudio();
      if (a) {
        setCurrentTime(a.currentTime || 0);
        setDuration(a.duration || 0);
        setPlaying(isAzanPlaying());
        if (a.volume !== volume) a.volume = volume;
      }
    }, 250);
    return () => clearInterval(iv);
  }, [volume]);

  const handleToggle = () => {
    toggleAzan();
    setPlaying(!playing);
  };

  const handleStop = () => {
    stopAzan();
    setPlaying(false);
    setCurrentTime(0);
  };

  const handleVolume = (dir) => {
    const v = Math.max(0, Math.min(1, volume + dir * 0.1));
    setVolume(Math.round(v * 10) / 10);
  };

  const handleSeek = (e) => {
    const a = getAdhanAudio();
    if (!a || !a.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    a.currentTime = (x / rect.width) * a.duration;
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className={`adhan-container ${playing ? 'adhan-playing' : ''}`}
    >
      {/* Icon */}
      <div className="adhan-icon">
        <span style={{ display: 'inline-block' }}>🕌</span>
      </div>

      {/* Title */}
      <div className="adhan-title">الأذان</div>
      <div className="adhan-status">
        {playing
          ? `${formatTime(currentTime)} / ${formatTime(duration)}`
          : 'اضغط للاستماع'}
      </div>

      {/* Progress Bar */}
      <div
        className="adhan-progress"
        ref={progressRef}
        onClick={handleSeek}
        role="slider"
        aria-label="تقدم الأذان"
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="adhan-progress-fill"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Time Display */}
      <div className="adhan-time-display">
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(duration)}</span>
      </div>

      {/* Controls */}
      <div className="adhan-controls">
        <button
          className="adhan-btn adhan-btn-secondary"
          onClick={() => handleVolume(-1)}
          title="خفض الصوت"
          aria-label="خفض الصوت"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M11 5L6 9H2v6h4l5 4V5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
          </svg>
        </button>

        <button
          className="adhan-btn adhan-btn-main"
          onClick={handleToggle}
          title={playing ? 'إيقاف مؤقت' : 'تشغيل'}
          aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل الأذان'}
        >
          {playing ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" rx="1"/>
              <rect x="14" y="4" width="4" height="16" rx="1"/>
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6,4 20,12 6,20"/>
            </svg>
          )}
        </button>

        <button
          className="adhan-btn adhan-btn-secondary"
          onClick={() => handleVolume(1)}
          title="رفع الصوت"
          aria-label="رفع الصوت"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M11 5L6 9H2v6h4l5 4V5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
          </svg>
        </button>

        {playing && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="adhan-btn adhan-btn-secondary"
            onClick={handleStop}
            title="إيقاف"
            aria-label="إيقاف الأذان"
            style={{ color: 'var(--accent-red)' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <rect x="4" y="4" width="16" height="16" rx="2"/>
            </svg>
          </motion.button>
        )}
      </div>

      {/* Volume Indicator */}
      <div style={{
        marginTop: '12px',
        fontSize: '11px',
        color: 'var(--text-muted)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '4px',
      }}>
        <span>الصوت</span>
        <span style={{
          color: 'var(--accent-purple-light)',
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
        }}>
          {Math.round(volume * 100)}%
        </span>
      </div>
    </motion.div>
  );
}