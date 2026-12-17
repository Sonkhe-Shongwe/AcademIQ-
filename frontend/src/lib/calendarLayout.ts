import { minsFromIso, projectRuleForDay } from './categories';

export type DensityId = 'compact' | 'comfortable' | 'spacious';

export const DENSITY_HOUR_PX: Record<DensityId, number> = {
  compact: 60,
  comfortable: 76,
  spacious: 96
};

export function computeSmartBounds(params: {
  fullDay24h: boolean;
  days: string[];
  sessions: any[];
  commitments: any[];
  deadlines: any[];
  activeProposals: any[];
  showProposedOverlay: boolean;
}): { firstHour: number; lastHour: number } {
  const { fullDay24h, days, sessions, commitments, deadlines, activeProposals, showProposedOverlay } = params;
  if (fullDay24h) return { firstHour: 0, lastHour: 1440 };

  let minMin = 480; // 08:00
  let maxMin = 1140; // 19:00
  let foundEvent = false;
  let actualMin = 1440;
  let actualMax = 0;

  const touchRange = (sLoc: string, eLoc: string) => {
    const sDate = sLoc.slice(0, 10);
    const eDate = eLoc.slice(0, 10);
    for (const d of days) {
      if (d < sDate || d > eDate) continue;
      const sm = d === sDate ? minsFromIso(sLoc) : 0;
      const em = d === eDate ? minsFromIso(eLoc) : 1440;
      if (em > sm) {
        foundEvent = true;
        actualMin = Math.min(actualMin, sm);
        actualMax = Math.max(actualMax, em);
      }
    }
  };

  for (const s of sessions) touchRange(s.startLocal, s.endLocal);
  if (showProposedOverlay && activeProposals.length > 0) {
    for (const ps of activeProposals[0].proposedSessions ?? []) {
      touchRange(ps.startLocal, ps.endLocal);
    }
  }
  for (const c of commitments) {
    if (!c.active) continue;
    for (const d of days) {
      const band = projectRuleForDay(c, d, 0, 1440);
      if (band) {
        foundEvent = true;
        actualMin = Math.min(actualMin, band.startMin);
        actualMax = Math.max(actualMax, band.endMin);
      }
    }
  }
  for (const dl of deadlines) {
    if (dl.examStartLocal && dl.examEndLocal) touchRange(dl.examStartLocal, dl.examEndLocal);
  }

  if (foundEvent) {
    minMin = Math.max(0, Math.floor(Math.max(0, actualMin - 30) / 60) * 60);
    maxMin = Math.min(1440, Math.ceil(Math.min(1440, actualMax + 30) / 60) * 60);
    if (maxMin - minMin < 480) {
      maxMin = Math.min(1440, minMin + 480);
    }
  }

  return { firstHour: minMin, lastHour: Math.max(minMin + 60, maxMin) };
}

export function layoutConcurrentEvents(rawSlots: any[]): any[] {
  const sorted = [...rawSlots].sort(
    (a, b) =>
      a.startMin - b.startMin ||
      b.endMin - b.startMin - (a.endMin - a.startMin) ||
      String(a.title ?? '').localeCompare(String(b.title ?? ''))
  );

  const placed: any[] = [];
  let cluster: any[] = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    for (const item of cluster) {
      const idx = laneEnds.findIndex((endM) => endM <= item.startMin);
      item.col = idx === -1 ? laneEnds.length : idx;
      laneEnds[item.col] = item.endMin;
    }
    const colCount = Math.max(1, laneEnds.length);
    for (const item of cluster) {
      item.colCount = colCount;
      placed.push(item);
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const sl of sorted) {
    if (cluster.length > 0 && sl.startMin >= clusterEnd) {
      flushCluster();
    }
    cluster.push({ ...sl });
    clusterEnd = Math.max(clusterEnd, sl.endMin);
  }
  flushCluster();
  return placed;
}
