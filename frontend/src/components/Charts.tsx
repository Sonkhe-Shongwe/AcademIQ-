import { pie, arc } from 'd3-shape';
import { scaleLinear } from 'd3-scale';

interface CoverageRingProps {
  covered: number;
  inProgress: number;
  notStarted: number;
  size?: number;
}

export function CoverageRing({ covered, inProgress, notStarted, size = 112 }: CoverageRingProps) {
  const total = covered + inProgress + notStarted;
  const pct = total > 0 ? Math.round((covered / total) * 100) : 0;
  const radius = size / 2 - 6;
  const innerRadius = radius - 12;

  const pieGen = pie<{ key: string; value: number }>()
    .value((d) => d.value)
    .sort(null);

  const arcGen = arc<any>().innerRadius(innerRadius).outerRadius(radius).cornerRadius(3).padAngle(0.03);

  const segments =
    total > 0
      ? pieGen([
          { key: 'covered', value: covered },
          { key: 'progress', value: inProgress },
          { key: 'remaining', value: notStarted }
        ].filter((d) => d.value > 0))
      : [];

  const colorFor = (key: string) => {
    if (key === 'covered') return '#22c55e';
    if (key === 'progress') return '#3b82f6';
    return 'var(--line-strong)';
  };

  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <g transform={`translate(${size / 2},${size / 2})`}>
          {total === 0 ? (
            <circle r={(radius + innerRadius) / 2} fill="none" stroke="var(--line)" strokeWidth={12} />
          ) : (
            segments.map((seg) => (
              <path key={seg.data.key} d={arcGen(seg) ?? ''} fill={colorFor(seg.data.key)} />
            ))
          )}
        </g>
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          placeItems: 'center',
          textAlign: 'center',
          lineHeight: 1.1
        }}
      >
        <div>
          <strong style={{ fontSize: '1.18rem', fontWeight: 760 }}>{pct}%</strong>
          <span style={{ display: 'block', fontSize: '0.69rem', color: 'var(--muted)' }}>covered</span>
        </div>
      </div>
    </div>
  );
}

export function StackedCoverageBar({
  covered,
  inProgress,
  notStarted
}: {
  covered: number;
  inProgress: number;
  notStarted: number;
}) {
  const total = Math.max(1, covered + inProgress + notStarted);
  const scale = scaleLinear().domain([0, total]).range([0, 100]);
  const wCov = scale(covered);
  const wProg = scale(inProgress);
  const wNot = Math.max(0, 100 - wCov - wProg);

  return (
    <div
      style={{
        display: 'flex',
        height: 10,
        borderRadius: 999,
        overflow: 'hidden',
        background: 'var(--surface-raised)',
        border: '1px solid var(--line)'
      }}
      role="img"
      aria-label={`${covered} covered, ${inProgress} in progress, ${notStarted} not started`}
    >
      {wCov > 0 && <div style={{ width: `${wCov}%`, background: '#16a34a' }} />}
      {wProg > 0 && <div style={{ width: `${wProg}%`, background: '#2563eb' }} />}
      {wNot > 0 && <div style={{ width: `${wNot}%`, background: 'transparent' }} />}
    </div>
  );
}

export function CapacityBar({
  availabilityMs,
  commitmentMs,
  occupiedMs,
  remainingMs
}: {
  availabilityMs: number;
  commitmentMs: number;
  occupiedMs: number;
  remainingMs: number;
}) {
  const total = Math.max(1, availabilityMs);
  const pct = (ms: number) => Math.min(100, Math.max(0, (ms / total) * 100));
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <div
        style={{
          display: 'flex',
          height: 12,
          borderRadius: 999,
          overflow: 'hidden',
          background: 'var(--surface-raised)',
          border: '1px solid var(--line)'
        }}
      >
        <div style={{ width: `${pct(commitmentMs)}%`, background: '#64748b' }} title="Fixed commitments" />
        <div style={{ width: `${pct(occupiedMs)}%`, background: '#2563eb' }} title="Scheduled study" />
        <div style={{ width: `${pct(remainingMs)}%`, background: '#22c55e' }} title="Remaining free space" />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: '0.78rem', color: 'var(--muted)' }}>
        <span>● Commitments: {Math.round(commitmentMs / 60000)}m</span>
        <span style={{ color: 'var(--royal)' }}>● Scheduled: {Math.round(occupiedMs / 60000)}m</span>
        <span style={{ color: 'var(--success)' }}>● Free: {Math.round(remainingMs / 60000)}m</span>
      </div>
    </div>
  );
}

export function MemoryBudgetGauge({ usedMb, budgetMb = 250 }: { usedMb: number; budgetMb?: number }) {
  const pct = Math.round((usedMb / budgetMb) * 100);
  const color = pct > 85 ? 'var(--danger)' : pct > 60 ? 'var(--warning)' : 'var(--ai-accent)';
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
        <span className="muted">Observed worker RSS vs {budgetMb} MB target</span>
        <strong className="mono">{usedMb.toFixed(1)} MB ({pct}%)</strong>
      </div>
      <div style={{ height: 8, borderRadius: 999, background: 'var(--surface-raised)', overflow: 'hidden' }}>
        <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', background: color, borderRadius: 999 }} />
      </div>
    </div>
  );
}
