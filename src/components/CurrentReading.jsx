import { Waves, Info } from 'lucide-react';
import { config } from '../config';
import { formatTime } from '../utils/format';
import { displayStatus, LEVEL_STATUS } from '../utils/status';
import { deviceWaterLevel, formatLevelCm, MISSING_HEIGHT_HINT } from '../utils/waterLevel';
import { AccentChip, StatusBadge } from './ui';

// Gauge geometry (matches Figma: 466×206 frame, 290 px dial, 14 px arc)
const W = 466;
const H = 206;
const CX = W / 2;
const CY = 174;
const R = 138;
const STROKE = 14;

const point = (a, r = R) => [CX + r * Math.cos(a), CY - r * Math.sin(a)];

/** "800" / "212.5": threshold bounds in cm without trailing zeros. */
const fmtCm = (cm) => String(+cm.toFixed(1));

/**
 * The gauge shows the WATER LEVEL (sensor height − distance), the same value as the map popup and
 * the Average Water Level card. Scale: 0 … sensor height. The backend still decides the status from
 * the distance thresholds; they are shown here converted to water level:
 *   distance ≥ warning  ⇔ level ≤ height − warning   (normal)
 *   distance < critical ⇔ level > height − critical  (critical)
 */
export default function CurrentReading({ device }) {
  // Per-device thresholds from the backend; the config values are the fallback (mock).
  const critical = device?.thresholdCriticalCm ?? config.thresholds.critical;
  const warning = device?.thresholdWarningCm ?? config.thresholds.warning;
  const intervalSec = device?.reportingIntervalSec ?? config.sampleIntervalSec;
  const reading = device?.lastReading;
  const status = displayStatus(device);

  const height = device?.sensorHeightCm ?? null;
  const level = deviceWaterLevel(device);
  const max = height ?? 0;
  const warnLevel = Math.max(0, max - warning);
  const critLevel = Math.max(0, max - critical);

  const angleFor = (cm) => Math.PI * (1 - Math.min(Math.max(cm, 0), max) / max);
  const arc = (fromCm, toCm) => {
    if (!(toCm > fromCm)) return null;
    const [x1, y1] = point(angleFor(fromCm));
    const [x2, y2] = point(angleFor(toCm));
    return `M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`;
  };
  const gap = max * 0.004; // visual gap between zones (≈ 2 cm on a 500 cm scale)
  const [mx, my] = level && max ? point(angleFor(level.cm)) : [null, null];

  return (
    <div className="card gauge-card">
      <div className="gauge-card__head">
        <h2 className="section-title">Last reading</h2>
        {config.useMock ? (
          <AccentChip>Simulated live</AccentChip>
        ) : config.realtime ? (
          <AccentChip pulse>Live</AccentChip>
        ) : (
          <AccentChip>Auto-refresh {Math.round(config.pollIntervalMs / 1000)} s</AccentChip>
        )}
      </div>

      {device && (
        <div className="gauge-card__device">
          <StatusBadge status={status} />
        </div>
      )}

      <div className="gauge">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={level ? `Water level ${formatLevelCm(level.cm)} centimeters` : 'No water level'}>
          {max > 0 ? (
            <>
              {/* Left → right = rising water: normal, warning, critical. */}
              <path d={arc(0, warnLevel - gap)} stroke="var(--color-teal-600)" strokeWidth={STROKE} fill="none" />
              <path d={arc(warnLevel + gap, critLevel - gap)} stroke="var(--warning-500)" strokeWidth={STROKE} fill="none" />
              <path d={arc(critLevel + gap, max)} stroke="var(--error-500)" strokeWidth={STROKE} fill="none" />
            </>
          ) : (
            <path d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`} stroke="#e2e8f0" strokeWidth={STROKE} fill="none" />
          )}
          {mx != null && device?.online && (
            <circle cx={mx} cy={my} r={STROKE / 2 + 3} fill="#fff" stroke="var(--color-navy-900)" strokeWidth="3" />
          )}
          <text x={CX - R + 4} y={H - 4} className="gauge__tick" textAnchor="middle">0 cm</text>
          {max > 0 && <text x={CX + R - 2} y={H - 4} className="gauge__tick" textAnchor="middle">{fmtCm(max)} cm</text>}
        </svg>
        <div className="gauge__value">
          <div>
            <strong
              className={level?.invalid ? 'gauge__value--warn' : undefined}
              title={level?.invalid ? 'Distance is greater than the sensor height. Check the sensor height in Edit Device.' : undefined}
            >
              {level ? formatLevelCm(level.cm) : '—'}
            </strong>
            <span>cm</span>
          </div>
          <em>{level ? `${(level.cm / 100).toFixed(2)} m` : '—'}</em>
          <Waves size={26} strokeWidth={1.5} />
        </div>
      </div>

      <div className="thresholds">
        {[
          ['normal', max ? `≤ ${fmtCm(warnLevel)} cm` : '—'],
          ['warning', max ? `${fmtCm(warnLevel)}–${fmtCm(critLevel)} cm` : '—'],
          ['critical', max ? `> ${fmtCm(critLevel)} cm` : '—'],
        ].map(([k, range]) => (
          <div key={k} className="threshold">
            <span className="threshold__label">
              <span className="dot" style={{ background: k === 'normal' ? 'var(--success-500)' : LEVEL_STATUS[k].color }} />
              {LEVEL_STATUS[k].label}
            </span>
            <span className="muted">{range}</span>
          </div>
        ))}
      </div>

      <p className="note">
        <Info size={14} strokeWidth={1.75} />
        <span>
          {device && height == null
            ? `${MISSING_HEIGHT_HINT} to show the water level.`
            : `${device?.thresholdWarningCm != null ? 'Device thresholds' : 'Illustrative thresholds'}: a higher water level is closer to critical.`}
          {reading && ` Last reading ${formatTime(reading.timestamp, { seconds: true })} WIB · every ${intervalSec} sec.`}
          {device && !reading && ' No readings received yet.'}
          {device && !device.online && ' Device is currently offline.'}
        </span>
      </p>
    </div>
  );
}
