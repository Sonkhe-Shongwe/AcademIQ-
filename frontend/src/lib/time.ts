import { useEffect, useState } from 'react';

export type TimeFormatChoice = '24h' | '12h';
export type DisplayZoneChoice = 'workspace' | 'device';

const TIME_FORMAT_KEY = 'academiq.timeFormat';
const DISPLAY_ZONE_KEY = 'academiq.displayZone';
const PREF_EVENT = 'academiq:time-prefs';

export function readTimeFormat(): TimeFormatChoice {
  try {
    const val = localStorage.getItem(TIME_FORMAT_KEY);
    if (val === '12h' || val === '24h') return val;
  } catch {
    // ignore storage errors
  }
  return '24h';
}

export function saveTimeFormat(fmt: TimeFormatChoice) {
  try {
    localStorage.setItem(TIME_FORMAT_KEY, fmt);
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(PREF_EVENT));
}

export function readDisplayZone(): DisplayZoneChoice {
  try {
    const val = localStorage.getItem(DISPLAY_ZONE_KEY);
    if (val === 'device' || val === 'workspace') return val;
  } catch {
    // ignore
  }
  return 'workspace';
}

export function saveDisplayZone(mode: DisplayZoneChoice) {
  try {
    localStorage.setItem(DISPLAY_ZONE_KEY, mode);
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(PREF_EVENT));
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function resolveActiveZone(workspaceZone?: string | null, choice?: DisplayZoneChoice): string {
  const mode = choice ?? readDisplayZone();
  if (mode === 'device') return deviceTimeZone();
  return workspaceZone && workspaceZone.trim() ? workspaceZone : deviceTimeZone();
}

export function useTimePreferences(workspaceZone?: string | null) {
  const [timeFormat, setTimeFormatState] = useState<TimeFormatChoice>(() => readTimeFormat());
  const [displayZone, setDisplayZoneState] = useState<DisplayZoneChoice>(() => readDisplayZone());

  useEffect(() => {
    const sync = () => {
      setTimeFormatState(readTimeFormat());
      setDisplayZoneState(readDisplayZone());
    };
    window.addEventListener(PREF_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PREF_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const activeZone = resolveActiveZone(workspaceZone, displayZone);
  return {
    timeFormat,
    displayZone,
    activeZone,
    setTimeFormat: (fmt: TimeFormatChoice) => {
      saveTimeFormat(fmt);
      setTimeFormatState(fmt);
    },
    setDisplayZone: (mode: DisplayZoneChoice) => {
      saveDisplayZone(mode);
      setDisplayZoneState(mode);
    }
  };
}

function getZoneParts(utcMs: number, zone: string) {
  const z = zone === 'Z' ? 'UTC' : zone || 'UTC';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: z,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(utcMs);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return {
      isoDate: `${map.year}-${map.month}-${map.day}`,
      hour24: Number(map.hour),
      minute: Number(map.minute),
      minutesSinceMidnight: Number(map.hour) * 60 + Number(map.minute)
    };
  } catch {
    const d = new Date(utcMs);
    return {
      isoDate: d.toISOString().slice(0, 10),
      hour24: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      minutesSinceMidnight: d.getUTCHours() * 60 + d.getUTCMinutes()
    };
  }
}

export function formatClockMinutes(totalMinutes: number, format: TimeFormatChoice): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const mm = String(m).padStart(2, '0');
  if (format === '12h') {
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${mm} ${period}`;
  }
  return `${String(h24).padStart(2, '0')}:${mm}`;
}

export function formatLocalTimeFromMs(utcMs: number, zone: string, format: TimeFormatChoice): string {
  const p = getZoneParts(utcMs, zone);
  return formatClockMinutes(p.minutesSinceMidnight, format);
}

export function formatLocalDateTime(
  utcMs: number,
  zone: string,
  format: TimeFormatChoice,
  activeZone?: string
): string {
  const z = zone === 'Z' ? 'UTC' : zone || 'UTC';
  const datePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: z,
    day: 'numeric',
    month: 'short'
  }).format(utcMs);
  const timePart = formatLocalTimeFromMs(utcMs, z, format);
  const targetActive = activeZone === 'Z' ? 'UTC' : activeZone;
  if (targetActive && targetActive !== z && z !== 'UTC') {
    return `${datePart} · ${timePart} (${z})`;
  }
  if (targetActive && targetActive !== z && z === 'UTC') {
    const convDate = new Intl.DateTimeFormat('en-GB', {
      timeZone: targetActive,
      day: 'numeric',
      month: 'short'
    }).format(utcMs);
    const convTime = formatLocalTimeFromMs(utcMs, targetActive, format);
    return `${convDate} · ${convTime}`;
  }
  return `${datePart} · ${timePart}`;
}

export function formatTypedTimeDisplay(
  typed: any,
  fallbackLabel: string,
  activeZone: string,
  format: TimeFormatChoice
): string {
  if (!typed || typeof typed !== 'object') return fallbackLabel;
  if (typed.kind === 'INSTANT' && typeof typed.utcMs === 'number') {
    return formatLocalDateTime(typed.utcMs, activeZone, format, activeZone);
  }
  if (typed.kind === 'DATE_ONLY' && typeof typed.date === 'string') {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(Date.parse(typed.date + 'T00:00:00Z'));
  }
  return fallbackLabel;
}

export function shortZoneLabel(zone: string, nowMs = Date.now()): string {
  if (!zone || zone === 'UTC' || zone === 'Z') return 'UTC';
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      timeZoneName: 'short'
    }).formatToParts(nowMs);
    const name = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (name && !/^GMT[+-]/.test(name)) return name;
    const tail = zone.split('/').pop()?.replace(/_/g, ' ') ?? zone;
    return name ? `${tail} (${name})` : tail;
  } catch {
    return zone;
  }
}

export function useLiveClock(zone: string, format: TimeFormatChoice) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let intervalId: number | undefined;
    const msToNextMinute = Math.max(250, 60000 - (Date.now() % 60000) + 20);
    const timeoutId = window.setTimeout(() => {
      setNowMs(Date.now());
      intervalId = window.setInterval(() => setNowMs(Date.now()), 60000);
    }, msToNextMinute);
    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, []);

  const z = zone === 'Z' ? 'UTC' : zone || 'UTC';
  const parts = getZoneParts(nowMs, z);
  const dateText = new Intl.DateTimeFormat('en-GB', {
    timeZone: z,
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  }).format(nowMs);
  const fullDateText = new Intl.DateTimeFormat('en-GB', {
    timeZone: z,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(nowMs);

  return {
    nowMs,
    isoDate: parts.isoDate,
    minutesSinceMidnight: parts.minutesSinceMidnight,
    timeText: formatClockMinutes(parts.minutesSinceMidnight, format),
    dateText,
    fullDateText,
    zoneLabel: shortZoneLabel(z, nowMs)
  };
}
