import { useEffect, useState, type RefObject } from 'react';
import { minsFromIso, projectRuleForDay } from './categories';

export type DensityId = 'fit' | 'compact' | 'balanced' | 'spacious';
export type DockModePref = 'auto' | 'split' | 'overlay';
export type CardTier = 'micro' | 'compact' | 'narrow' | 'standard' | 'rich';

export interface ElementSize {
  width: number;
  height: number;
}

export function useElementSize(ref: RefObject<HTMLElement | null>): ElementSize {
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const w = Math.round(el.clientWidth);
      const h = Math.round(el.clientHeight);
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        measure();
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [ref]);

  return size;
}

export function resolveDockLayout(params: {
  stageWidth: number;
  dockWidthPref: number;
  dockModePref: DockModePref;
  focusMode: boolean;
}): {
  effectiveMode: 'split' | 'overlay';
  effectiveWidth: number;
  maxSplitWidth: number;
  canSplit: boolean;
} {
  const { stageWidth, dockWidthPref, dockModePref, focusMode } = params;
  // Before first ResizeObserver measurement, assume standard desktop can split cleanly
  const measuredW = stageWidth > 0 ? stageWidth : 1080;
  const canSplit = focusMode ? measuredW >= 1340 : measuredW >= 920;

  if ((focusMode && dockModePref === 'auto') || dockModePref === 'overlay' || !canSplit) {
    const overlayW = Math.min(370, Math.max(276, Math.round(measuredW * 0.88)));
    return {
      effectiveMode: 'overlay',
      effectiveWidth: overlayW,
      maxSplitWidth: Math.max(260, Math.min(460, measuredW - 640)),
      canSplit
    };
  }

  const maxSplitWidth = Math.min(460, Math.max(260, measuredW - 640));
  const effectiveWidth = Math.min(maxSplitWidth, Math.max(260, Math.round(dockWidthPref)));
  return {
    effectiveMode: 'split',
    effectiveWidth,
    maxSplitWidth,
    canSplit
  };
}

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

  let minMin = 480; // 08:00 anchor if active work starts earlier or later
  let maxMin = 1140; // 19:00 anchor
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
    // Keep at least an 8-hour span for comfortable visual cadence
    if (maxMin - minMin < 480) {
      const pad = 480 - (maxMin - minMin);
      minMin = Math.max(0, minMin - Math.floor(pad / 120) * 60);
      maxMin = Math.min(1440, minMin + 480);
    }
  }

  return { firstHour: minMin, lastHour: Math.max(minMin + 60, maxMin) };
}

export function computeFitHourPx(params: {
  wrapHeight: number;
  headHeight: number;
  hoursCount: number;
  fullDay24h: boolean;
}): number {
  const { wrapHeight, headHeight, hoursCount, fullDay24h } = params;
  if (wrapHeight <= 0 || hoursCount <= 0) return fullDay24h ? 32 : 44;
  const available = Math.max(180, wrapHeight - headHeight - 8);
  const exact = Math.floor(available / hoursCount);
  const minPx = fullDay24h ? 24 : 30;
  const maxPx = 96;
  return Math.max(minPx, Math.min(maxPx, exact));
}

export interface AdaptiveOverflowCluster {
  id: string;
  startMin: number;
  endMin: number;
  items: any[];
  hiddenItems: any[];
}

export function layoutAdaptiveEvents(
  sortedSlots: any[],
  dayColWidthPx: number,
  hourPx: number
): {
  visibleSlots: any[];
  overflowClusters: AdaptiveOverflowCluster[];
  maxVisibleLanes: number;
} {
  const colW = dayColWidthPx > 0 ? dayColWidthPx : 120;
  const maxVisibleLanes = colW >= 250 ? 4 : colW >= 145 ? 3 : colW >= 84 ? 2 : 1;

  const visibleSlots: any[] = [];
  const overflowClusters: AdaptiveOverflowCluster[] = [];
  let cluster: any[] = [];
  let clusterEnd = -1;

  const classifyTier = (widthPx: number, durationMin: number): CardTier => {
    const heightPx = (durationMin / 60) * hourPx;
    if (heightPx < 22 || widthPx < 48) return 'micro';
    if (heightPx < 40) return 'compact';
    if (widthPx < 96) return 'narrow';
    if ((heightPx >= 64 && widthPx >= 122) || (heightPx >= 52 && widthPx >= 210)) return 'rich';
    return 'standard';
  };

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const hiddenItems: any[] = [];
    const shownRaw: any[] = [];

    for (const item of cluster) {
      let idx = laneEnds.findIndex((endM) => endM <= item.startMin);
      if (idx === -1) idx = laneEnds.length;
      if (idx < maxVisibleLanes) {
        item.col = idx;
        laneEnds[idx] = item.endMin;
        shownRaw.push(item);
      } else {
        hiddenItems.push(item);
      }
    }

    const colCount = Math.max(1, Math.min(maxVisibleLanes, laneEnds.length));
    const cardWidthPx = colW / colCount;
    for (const item of shownRaw) {
      item.colCount = colCount;
      item.cardTier = classifyTier(cardWidthPx, item.endMin - item.startMin);
      visibleSlots.push(item);
    }

    if (hiddenItems.length > 0) {
      const minOvStart = Math.min(...hiddenItems.map((x) => x.startMin));
      const maxOvEnd = Math.max(...hiddenItems.map((x) => x.endMin));
      overflowClusters.push({
        id: `ov-${cluster[0].id}-${minOvStart}`,
        startMin: minOvStart,
        endMin: maxOvEnd,
        items: [...cluster],
        hiddenItems
      });
    }

    cluster = [];
    clusterEnd = -1;
  };

  for (const sl of sortedSlots) {
    if (cluster.length > 0 && sl.startMin >= clusterEnd) {
      flushCluster();
    }
    cluster.push({ ...sl });
    clusterEnd = Math.max(clusterEnd, sl.endMin);
  }
  flushCluster();

  return { visibleSlots, overflowClusters, maxVisibleLanes };
}
