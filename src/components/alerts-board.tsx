"use client";

import { useEffect, useRef, useState } from "react";

type SoundType = "alarm" | "notification" | "voice";

type ReminderType = "time" | "candle";

type RepeatType =
  | "once"
  | "daily"
  | "weekdays"
  | "custom";

type Zone =
  | "Africa/Johannesburg"
  | "Europe/Luxembourg"
  | "UTC";

type Reminder = {
  id: string;
  name: string;
  message: string;
  kind: ReminderType;
  time: string;
  date: string;
  zone: Zone;
  repeat: RepeatType;
  days: number[];
  interval: number;
  sound: SoundType;
  volume: number;
  enabled: boolean;
  lastKey: string;
};

type HistoryItem = {
  id: string;
  name: string;
  message: string;
  kind: ReminderType;
  firedAt: number;
};

type Snooze = {
  id: string;
  reminder: Reminder;
  due: number;
};

type SavedData = {
  reminders: Reminder[];
  history: HistoryItem[];
  snoozes: Snooze[];
  soundEnabled: boolean;
};

type ClockParts = {
  date: string;
  time: string;
  seconds: string;
  weekday: number;
  minutes: number;
};

type Tab =
  | "all"
  | "time"
  | "candle"
  | "paused"
  | "history";

const ZONES: {
  label: string;
  value: Zone;
}[] = [
  {
    label: "South Africa — SAST",
    value: "Africa/Johannesburg",
  },
  {
    label: "Luxembourg",
    value: "Europe/Luxembourg",
  },
  {
    label: "UTC",
    value: "UTC",
  },
];

const INTERVALS = [
  { label: "5m", value: 5 },
  { label: "15m", value: 15 },
  { label: "30m", value: 30 },
  { label: "1H", value: 60 },
  { label: "4H", value: 240 },
];

const SOUNDS: {
  label: string;
  value: SoundType;
}[] = [
  {
    label: "🚨 Alarm",
    value: "alarm",
  },
  {
    label: "🔔 Notification",
    value: "notification",
  },
  {
    label: "🗣️ Voice Alert",
    value: "voice",
  },
];

const DAYS = [
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 },
  { label: "Sun", value: 0 },
];

const TABS: {
  key: Tab;
  label: string;
}[] = [
  { key: "all", label: "All reminders" },
  { key: "time", label: "Time alerts" },
  { key: "candle", label: "Candle close" },
  { key: "paused", label: "Inactive" },
  { key: "history", label: "History" },
];

const FORMATTERS = new Map<
  string,
  Intl.DateTimeFormat
>();

const PANEL =
  "rounded-2xl border border-white/10 bg-[#10141c]";

const FIELD =
  "w-full rounded-xl border border-white/10 bg-[#090d14] px-4 py-3 text-sm text-white outline-none focus:border-amber-300/60";

const GOLD_BUTTON =
  "rounded-xl bg-[#d7b56d] px-5 py-3 text-sm font-semibold text-[#10141c] transition hover:bg-[#e9ca87] disabled:opacity-40";

const BUTTON =
  "rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition hover:bg-white/5 disabled:opacity-40";

const LABEL =
  "mb-2 block text-xs font-medium uppercase tracking-wider text-slate-400";

function makeId() {
  return (
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 11)
  );
}

function clockParts(
  timestamp: number,
  zone: Zone,
): ClockParts {
  let formatter = FORMATTERS.get(zone);

  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });

    FORMATTERS.set(zone, formatter);
  }

  const parts = formatter.formatToParts(
    new Date(timestamp),
  );

  const get = (key: string) =>
    parts.find((item) => item.type === key)?.value ||
    "";

  const weekdays = [
    "Sun",
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
  ];

  return {
    date:
      `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
    seconds: get("second"),
    weekday: weekdays.indexOf(get("weekday")),
    minutes:
      Number(get("hour")) * 60 +
      Number(get("minute")),
  };
}

function clockText(timestamp: number, zone: Zone) {
  const parts = clockParts(timestamp, zone);

  return `${parts.time}:${parts.seconds}`;
}

function dateText(timestamp: number, zone: Zone) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(timestamp));
}

function historyText(timestamp: number) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(timestamp));
}

function countdown(milliseconds: number) {
  const total = Math.max(
    0,
    Math.ceil(milliseconds / 1000),
  );

  const hours = Math.floor(total / 3600);

  const minutes = Math.floor(
    (total % 3600) / 60,
  );

  const seconds = total % 60;

  return [
    String(hours).padStart(2, "0"),
    String(minutes).padStart(2, "0"),
    String(seconds).padStart(2, "0"),
  ].join(":");
}

function intervalLabel(value: number) {
  return (
    INTERVALS.find(
      (item) => item.value === value,
    )?.label || `${value}m`
  );
}

function soundLabel(value: SoundType) {
  return (
    SOUNDS.find(
      (item) => item.value === value,
    )?.label || "Notification"
  );
}

function zoneLabel(zone: Zone) {
  if (zone === "Africa/Johannesburg") {
    return "SAST";
  }

  if (zone === "Europe/Luxembourg") {
    return "Luxembourg";
  }

  return "UTC";
}

function repeatLabel(item: Reminder) {
  if (item.repeat === "once") {
    return item.date;
  }

  if (item.repeat === "weekdays") {
    return "Monday – Friday";
  }

  if (item.repeat === "daily") {
    return "Every day";
  }

  return DAYS.filter((day) =>
    item.days.includes(day.value),
  )
    .map((day) => day.label)
    .join(", ");
}

function createDraft(kind: ReminderType): Reminder {
  return {
    id: "",
    name: "",
    message: "",
    kind,
    time: "09:00",
    date: clockParts(
      Date.now(),
      "Africa/Johannesburg",
    ).date,
    zone:
      kind === "candle"
        ? "UTC"
        : "Africa/Johannesburg",
    repeat: "weekdays",
    days: [1, 2, 3, 4, 5],
    interval: 5,
    sound: "notification",
    volume: 80,
    enabled: true,
    lastKey: "",
  };
}

function allowedDay(
  item: Reminder,
  parts: ClockParts,
) {
  if (item.repeat === "once") {
    return item.date === parts.date;
  }

  if (item.repeat === "daily") {
    return true;
  }

  if (item.repeat === "weekdays") {
    return (
      parts.weekday >= 1 &&
      parts.weekday <= 5
    );
  }

  return item.days.includes(parts.weekday);
}

function occurrenceKey(
  item: Reminder,
  timestamp: number,
): string | null {
  const parts = clockParts(
    timestamp,
    item.zone,
  );

  if (!allowedDay(item, parts)) {
    return null;
  }

  if (item.kind === "time") {
    if (parts.time !== item.time) {
      return null;
    }

    return `${parts.date}-${parts.time}`;
  }

  if (parts.minutes % item.interval !== 0) {
    return null;
  }

  return `candle-${Math.floor(
    timestamp / 60000,
  )}`;
}

function nextOccurrence(
  item: Reminder,
  timestamp: number,
): number | null {
  if (!item.enabled) return null;

  const start =
    Math.floor(timestamp / 60000) * 60000 +
    60000;

  // Calculate the next scheduled clock time.

  if (item.kind === "time") {
    const [hour, minute] = item.time
      .split(":")
      .map(Number);

    if (
      !Number.isFinite(hour) ||
      !Number.isFinite(minute)
    ) {
      return null;
    }

    const localToday = clockParts(
      timestamp,
      item.zone,
    ).date;

    const date =
      item.repeat === "once"
        ? item.date
        : localToday;

    const midnight = Date.parse(
      `${date}T00:00:00Z`,
    );

    if (!Number.isFinite(midnight)) {
      return null;
    }

    const days =
      item.repeat === "once" ? 1 : 8;

    for (let day = 0; day < days; day++) {
      const desired =
        midnight +
        day * 86400000 +
        (hour * 60 + minute) * 60000;

      const expectedDate = new Date(desired)
        .toISOString()
        .slice(0, 10);

      // Supported zones use UTC+0, UTC+1 or UTC+2.
      // Validate local time to handle DST transitions.

      const offsets =
        item.zone === "UTC"
          ? [0]
          : item.zone === "Africa/Johannesburg"
            ? [120]
            : [120, 60];

      for (const offset of offsets) {
        const candidate =
          desired - offset * 60000;

        if (candidate < start) continue;

        const parts = clockParts(
          candidate,
          item.zone,
        );

        if (
          parts.date !== expectedDate ||
          parts.time !== item.time
        ) {
          continue;
        }

        const key = occurrenceKey(
          item,
          candidate,
        );

        if (key && key !== item.lastKey) {
          return candidate;
        }
      }
    }

    return null;
  }

  // Calculate the next clock-based candle boundary.

  if (
    !INTERVALS.some(
      (interval) =>
        interval.value === item.interval,
    )
  ) {
    return null;
  }

  const end = start + 8 * 86400000;

  const step =
    Math.min(item.interval, 60) * 60000;

  let candidate =
    Math.ceil(start / step) * step;

  while (candidate <= end) {
    const key = occurrenceKey(
      item,
      candidate,
    );

    if (key && key !== item.lastKey) {
      return candidate;
    }

    candidate += step;
  }

  return null;
}

export function AlertsBoard({
  traderId,
}: {
  traderId: number;
}) {
  const storageKey =
    `tshedzafx-time-alerts-v1-${traderId}`;

  const [now, setNow] =
    useState<number | null>(null);

  const [loaded, setLoaded] =
    useState(false);

  const [reminders, setReminders] =
    useState<Reminder[]>([]);

  const [history, setHistory] =
    useState<HistoryItem[]>([]);

  const [snoozes, setSnoozes] =
    useState<Snooze[]>([]);

  const [draft, setDraft] =
    useState<Reminder | null>(null);

  const [popup, setPopup] =
    useState<Reminder[]>([]);

  const [filter, setFilter] =
    useState<Tab>("all");

  const [feedback, setFeedback] =
    useState("");

  const [storageWarning, setStorageWarning] =
    useState("");

  const [soundEnabled, setSoundEnabled] =
    useState(true);

  const [playing, setPlaying] =
    useState(false);

  const [audioMessage, setAudioMessage] =
    useState("");

  const [nextTimes, setNextTimes] =
    useState<Record<string, number | null>>(
      {},
    );

  const remindersRef =
    useRef<Reminder[]>([]);

  const snoozesRef =
    useRef<Snooze[]>([]);

  const soundEnabledRef =
    useRef(true);

  const contextRef =
    useRef<AudioContext | null>(null);

  const alarmRef =
    useRef<number | null>(null);

  const finishRef =
    useRef<number | null>(null);

  const oscillatorsRef =
    useRef<Set<OscillatorNode>>(
      new Set(),
    );

  const speakingRef =
    useRef(false);

  const playbackId =
    useRef(0);

  const lastChecked =
    useRef(0);

  const formRef =
    useRef<HTMLElement | null>(null);

  const triggerRef =
    useRef<(items: Reminder[]) => void>(
      () => {},
    );

  function updateReminders(items: Reminder[]) {
    remindersRef.current = items;
    setReminders(items);
  }

  function updateSnoozes(items: Snooze[]) {
    snoozesRef.current = items;
    setSnoozes(items);
  }

  // ==========================================
  // LOAD SAVED REMINDERS
  // ==========================================

  useEffect(() => {
    const timestamp = Date.now();

    try {
      const raw = window.localStorage.getItem(
        storageKey,
      );

      if (raw) {
        const data = JSON.parse(
          raw,
        ) as SavedData;

        if (Array.isArray(data.reminders)) {
          const valid = data.reminders.filter(
            (item) =>
              item &&
              typeof item.id === "string" &&
              typeof item.name === "string" &&
              typeof item.time === "string" &&
              typeof item.date === "string" &&
              Array.isArray(item.days) &&
              ZONES.some(
                (zone) =>
                  zone.value === item.zone,
              ) &&
              INTERVALS.some(
                (interval) =>
                  interval.value ===
                  item.interval,
              ),
          );

          updateReminders(valid);
        }

        if (Array.isArray(data.history)) {
          setHistory(data.history.slice(0, 100));
        }

        if (Array.isArray(data.snoozes)) {
          updateSnoozes(
            data.snoozes.filter(
              (item) =>
                item &&
                item.reminder &&
                Number.isFinite(item.due) &&
                item.due > timestamp - 90000,
            ),
          );
        }

        if (
          typeof data.soundEnabled ===
          "boolean"
        ) {
          soundEnabledRef.current =
            data.soundEnabled;

          setSoundEnabled(data.soundEnabled);
        }
      }
    } catch {
      setStorageWarning(
        "Could not load saved reminders. Check browser storage permissions.",
      );
    }

    lastChecked.current = timestamp;

    setNow(timestamp);
    setLoaded(true);
  }, [storageKey]);

  // ==========================================
  // SAVE REMINDERS
  // ==========================================

  useEffect(() => {
    if (!loaded) return;

    const data: SavedData = {
      reminders,
      history,
      snoozes,
      soundEnabled,
    };

    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify(data),
      );
    } catch {
      setStorageWarning(
        "Your browser could not save reminders. Changes may disappear after refreshing.",
      );
    }
  }, [
    loaded,
    reminders,
    history,
    snoozes,
    soundEnabled,
    storageKey,
  ]);

  // ==========================================
  // AUDIO ENGINE
  // ==========================================

  function stopSound() {
    playbackId.current += 1;

    if (alarmRef.current !== null) {
      window.clearInterval(alarmRef.current);
      alarmRef.current = null;
    }

    if (finishRef.current !== null) {
      window.clearTimeout(finishRef.current);
      finishRef.current = null;
    }

    for (const oscillator of oscillatorsRef.current) {
      try {
        oscillator.stop();
        oscillator.disconnect();
      } catch {
        // Already stopped.
      }
    }

    oscillatorsRef.current.clear();

    if (
      speakingRef.current &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
    }

    speakingRef.current = false;

    setPlaying(false);
  }

  async function enableAudio() {
    try {
      if (!contextRef.current) {
        const Constructor =
          window.AudioContext ||
          (
            window as Window & {
              webkitAudioContext?:
                typeof AudioContext;
            }
          ).webkitAudioContext;

        if (!Constructor) {
          setAudioMessage(
            "Audio is not supported by this browser.",
          );

          return false;
        }

        contextRef.current = new Constructor();
      }

      const context = contextRef.current;

      if (context.state === "suspended") {
        await context.resume();
      }

      if (context.state !== "running") {
        setAudioMessage(
          "Press Enable audio to allow notifications.",
        );

        return false;
      }

      setAudioMessage("Audio enabled.");

      return true;
    } catch {
      setAudioMessage(
        "Audio was blocked. Check your browser permissions.",
      );

      return false;
    }
  }

  function playTone(
    frequency: number,
    delay: number,
    duration: number,
    volume: number,
    type: OscillatorType = "sine",
  ) {
    const context = contextRef.current;

    if (
      !context ||
      context.state !== "running"
    ) {
      return;
    }

    const oscillator =
      context.createOscillator();

    const gain = context.createGain();

    const startTime =
      context.currentTime + delay;

    oscillator.type = type;

    oscillator.frequency.setValueAtTime(
      frequency,
      startTime,
    );

    gain.gain.setValueAtTime(
      0.0001,
      startTime,
    );

    gain.gain.exponentialRampToValueAtTime(
      Math.max(
        0.0001,
        (volume / 100) * 0.25,
      ),
      startTime + 0.025,
    );

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      startTime + duration,
    );

    oscillator.connect(gain);
    gain.connect(context.destination);

    oscillatorsRef.current.add(oscillator);

    oscillator.onended = () => {
      oscillatorsRef.current.delete(
        oscillator,
      );

      oscillator.disconnect();
      gain.disconnect();
    };

    oscillator.start(startTime);

    oscillator.stop(
      startTime + duration + 0.05,
    );
  }

  async function playSound(
    items: Reminder[],
    testing = false,
  ) {
    stopSound();

    const currentId = playbackId.current;

    if (!items.length) return;

    if (
      !soundEnabledRef.current &&
      !testing
    ) {
      return;
    }

    const audible = items.filter(
      (item) => item.volume > 0,
    );

    if (!audible.length) {
      setAudioMessage("Volume is muted.");
      return;
    }

    // If several reminders trigger together,
    // alarms take priority over voice and tones.

    const selected =
      audible.find(
        (item) => item.sound === "alarm",
      ) ||
      audible.find(
        (item) => item.sound === "voice",
      ) ||
      audible[0];

    const volume = Math.max(
      0,
      Math.min(100, selected.volume),
    );

    // VOICE NOTIFICATION

    if (
      selected.sound === "voice" &&
      "speechSynthesis" in window &&
      "SpeechSynthesisUtterance" in window
    ) {
      try {
        const speech = testing
          ? `Tshedza F X reminder. ${
              selected.name || "Voice test"
            }. ${
              selected.message ||
              "Your voice notification is working."
            }`
          : `Tshedza F X reminder. ${audible
              .map(
                (item) =>
                  `${item.name}. ${item.message}`,
              )
              .join(". ")}`;

        const utterance =
          new SpeechSynthesisUtterance(
            speech,
          );

        const voices =
          window.speechSynthesis.getVoices();

        const voice =
          voices.find(
            (item) =>
              item.lang.toLowerCase() ===
              "en-za",
          ) ||
          voices.find(
            (item) =>
              item.lang.toLowerCase() ===
              "en-gb",
          ) ||
          voices.find((item) =>
            item.lang
              .toLowerCase()
              .startsWith("en"),
          );

        if (voice) {
          utterance.voice = voice;
        }

        utterance.lang =
          voice?.lang || "en-GB";

        utterance.volume = volume / 100;

        utterance.rate = 0.95;
        utterance.pitch = 1;

        utterance.onend = () => {
          if (
            currentId !== playbackId.current
          ) {
            return;
          }

          speakingRef.current = false;

          setPlaying(false);
        };

        utterance.onerror = () => {
          if (
            currentId !== playbackId.current
          ) {
            return;
          }

          speakingRef.current = false;

          setPlaying(false);

          setAudioMessage(
            "Voice playback failed. Check your browser speech settings.",
          );
        };

        speakingRef.current = true;

        setPlaying(true);

        window.speechSynthesis.speak(
          utterance,
        );

        return;
      } catch {
        speakingRef.current = false;

        setAudioMessage(
          "Voice unavailable. Trying a notification tone.",
        );
      }
    }

    const ready = await enableAudio();

    if (
      !ready ||
      currentId !== playbackId.current
    ) {
      return;
    }

    setPlaying(true);

    // REPEATING ALARM

    if (selected.sound === "alarm") {
      const pattern = () => {
        playTone(
          880,
          0,
          0.25,
          volume,
          "triangle",
        );

        playTone(
          1175,
          0.27,
          0.25,
          volume,
          "triangle",
        );

        playTone(
          880,
          0.54,
          0.25,
          volume,
          "triangle",
        );

        playTone(
          1175,
          0.81,
          0.25,
          volume,
          "triangle",
        );
      };

      pattern();

      alarmRef.current = window.setInterval(
        pattern,
        1500,
      );

      if (testing) {
        finishRef.current =
          window.setTimeout(() => {
            if (
              currentId ===
              playbackId.current
            ) {
              stopSound();
            }
          }, 5000);
      }

      return;
    }

    // NOTIFICATION CHIME

    playTone(784, 0, 0.35, volume);

    playTone(1046, 0.15, 0.4, volume);

    playTone(1318, 0.3, 0.65, volume);

    finishRef.current = window.setTimeout(
      () => {
        if (
          currentId === playbackId.current
        ) {
          setPlaying(false);
        }
      },
      1100,
    );
  }

  // ==========================================
  // TRIGGER REMINDERS
  // ==========================================

  useEffect(() => {
    triggerRef.current = (
      items: Reminder[],
    ) => {
      if (!items.length) return;

      const timestamp = Date.now();

      setPopup((existing) => [
        ...existing,
        ...items,
      ]);

      const records: HistoryItem[] =
        items.map((item) => ({
          id: makeId(),
          name: item.name,
          message: item.message,
          kind: item.kind,
          firedAt: timestamp,
        }));

      setHistory((existing) =>
        [...records, ...existing].slice(
          0,
          100,
        ),
      );

      void playSound(items);
    };
  });

  // ==========================================
  // AUTOMATIC CLOCK MONITORING
  // ==========================================

  useEffect(() => {
    if (!loaded) return;

    function tick() {
      const timestamp = Date.now();

      setNow(timestamp);

      const previous =
        lastChecked.current;

      lastChecked.current = timestamp;

      const firstMinute = Math.floor(
        Math.max(
          previous,
          timestamp - 90000,
        ) / 60000,
      );

      const currentMinute = Math.floor(
        timestamp / 60000,
      );

      const triggered: Reminder[] = [];

      let changed = false;

      const updated =
        remindersRef.current.map(
          (item) => {
            if (!item.enabled) return item;

            let result = item;

            for (
              let minute = firstMinute;
              minute <= currentMinute;
              minute++
            ) {
              const boundary =
                minute * 60000;

              if (
                boundary <= previous ||
                boundary > timestamp ||
                boundary < timestamp - 90000
              ) {
                continue;
              }

              const key = occurrenceKey(
                result,
                boundary,
              );

              if (
                !key ||
                key === result.lastKey
              ) {
                continue;
              }

              triggered.push(result);

              result = {
                ...result,
                lastKey: key,
                enabled:
                  result.repeat !== "once",
              };

              changed = true;

              if (!result.enabled) break;
            }

            return result;
          },
        );

      if (changed) {
        updateReminders(updated);
      }

      const dueSnoozes =
        snoozesRef.current.filter(
          (item) =>
            item.due <= timestamp &&
            item.due >
              timestamp - 90000,
        );

      const remaining =
        snoozesRef.current.filter(
          (item) => item.due > timestamp,
        );

      if (
        remaining.length !==
        snoozesRef.current.length
      ) {
        updateSnoozes(remaining);
      }

      for (const item of dueSnoozes) {
        triggered.push(item.reminder);
      }

      if (triggered.length) {
        triggerRef.current(triggered);
      }
    }

    const timer = window.setInterval(
      tick,
      1000,
    );

    document.addEventListener(
      "visibilitychange",
      tick,
    );

    return () => {
      window.clearInterval(timer);

      document.removeEventListener(
        "visibilitychange",
        tick,
      );
    };
  }, [loaded]);

  // ==========================================
  // NEXT REMINDER COUNTDOWNS
  // ==========================================

  const currentMinute =
    now === null
      ? 0
      : Math.floor(now / 60000);

  useEffect(() => {
    if (!loaded) return;

    const result: Record<
      string,
      number | null
    > = {};

    const timestamp = Date.now();

    for (const item of reminders) {
      result[item.id] = nextOccurrence(
        item,
        timestamp,
      );
    }

    setNextTimes(result);
  }, [reminders, currentMinute, loaded]);

  // ==========================================
  // CLEAN UP AUDIO
  // ==========================================

  useEffect(() => {
    const oscillators =
      oscillatorsRef.current;

    return () => {
      playbackId.current += 1;

      if (alarmRef.current !== null) {
        window.clearInterval(
          alarmRef.current,
        );
      }

      if (finishRef.current !== null) {
        window.clearTimeout(
          finishRef.current,
        );
      }

      for (const oscillator of oscillators) {
        try {
          oscillator.stop();
          oscillator.disconnect();
        } catch {
          // Already stopped.
        }
      }

      oscillators.clear();

      if (
        speakingRef.current &&
        "speechSynthesis" in window
      ) {
        window.speechSynthesis.cancel();
      }

      const context = contextRef.current;

      if (
        context &&
        context.state !== "closed"
      ) {
        void context.close().catch(() => {});
      }

      contextRef.current = null;
    };
  }, []);

  // ==========================================
  // REMINDER MANAGEMENT
  // ==========================================

  function showReminderForm(
    reminder: Reminder,
  ) {
    setFeedback("");

    setDraft(reminder);

    window.setTimeout(() => {
      formRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  }

  function openForm(kind: ReminderType) {
    showReminderForm(createDraft(kind));
  }

  function editReminder(item: Reminder) {
    showReminderForm({
      ...item,
      days: [...item.days],
    });
  }

  function saveReminder() {
    if (!draft) return;

    if (!draft.name.trim()) {
      setFeedback("Enter an alert name.");
      return;
    }

    if (
      draft.repeat === "custom" &&
      draft.days.length === 0
    ) {
      setFeedback(
        "Choose at least one day.",
      );

      return;
    }

    if (
      draft.kind === "time" &&
      !draft.time
    ) {
      setFeedback("Choose an alert time.");
      return;
    }

    if (
      draft.repeat === "once" &&
      !draft.date
    ) {
      setFeedback("Choose an alert date.");
      return;
    }

    const item: Reminder = {
      ...draft,
      id: draft.id || makeId(),
      name: draft.name.trim(),
      message: draft.message.trim(),
      enabled: true,
      lastKey: "",
    };

    if (
      nextOccurrence(item, Date.now()) ===
      null
    ) {
      setFeedback(
        "Choose a valid future time or date.",
      );

      return;
    }

    const existing =
      remindersRef.current;

    const updated = draft.id
      ? existing.map((entry) =>
          entry.id === item.id
            ? item
            : entry,
        )
      : [...existing, item];

    updateReminders(updated);

    if (draft.id) {
      updateSnoozes(
        snoozesRef.current.filter(
          (entry) =>
            entry.reminder.id !== item.id,
        ),
      );
    }

    if (soundEnabledRef.current) {
      void enableAudio();
    }

    setFeedback(
      draft.id
        ? "Reminder updated successfully."
        : "Reminder created successfully.",
    );

    setDraft(null);

    setFilter("all");
  }

  function toggleReminder(id: string) {
    const selected =
      remindersRef.current.find(
        (item) => item.id === id,
      );

    if (!selected) return;

    if (
      !selected.enabled &&
      selected.repeat === "once"
    ) {
      const next = nextOccurrence(
        {
          ...selected,
          enabled: true,
          lastKey: "",
        },
        Date.now(),
      );

      if (next === null) {
        setFeedback(
          "This reminder has expired. Edit its date and time first.",
        );

        return;
      }
    }

    updateReminders(
      remindersRef.current.map((item) =>
        item.id === id
          ? {
              ...item,
              enabled: !item.enabled,
            }
          : item,
      ),
    );

    if (selected.enabled) {
      updateSnoozes(
        snoozesRef.current.filter(
          (item) =>
            item.reminder.id !== id,
        ),
      );
    }

    setFeedback(
      selected.enabled
        ? "Reminder paused."
        : "Reminder activated.",
    );
  }

  function deleteReminder(id: string) {
    const confirmed = window.confirm(
      "Delete this reminder permanently?",
    );

    if (!confirmed) return;

    updateReminders(
      remindersRef.current.filter(
        (item) => item.id !== id,
      ),
    );

    updateSnoozes(
      snoozesRef.current.filter(
        (item) =>
          item.reminder.id !== id,
      ),
    );

    if (draft?.id === id) {
      setDraft(null);
    }

    setFeedback("Reminder deleted.");
  }

  function toggleSound() {
    const enabled =
      !soundEnabledRef.current;

    soundEnabledRef.current = enabled;

    setSoundEnabled(enabled);

    if (enabled) {
      void enableAudio();
    } else {
      stopSound();
    }
  }

  function dismiss() {
    stopSound();
    setPopup([]);
  }

  function snooze(minutes: number) {
    const due =
      Date.now() + minutes * 60000;

    const entries: Snooze[] = popup.map(
      (reminder) => ({
        id: makeId(),
        reminder,
        due,
      }),
    );

    updateSnoozes([
      ...snoozesRef.current,
      ...entries,
    ]);

    dismiss();

    setFeedback(
      `Reminder snoozed for ${minutes} minutes.`,
    );
  }

  function toggleDay(day: number) {
    if (!draft) return;

    const days = draft.days.includes(day)
      ? draft.days.filter(
          (value) => value !== day,
        )
      : [...draft.days, day];

    setDraft({
      ...draft,
      days,
    });
  }

  function clearHistory() {
    const confirmed = window.confirm(
      "Clear reminder history on this device?",
    );

    if (confirmed) {
      setHistory([]);
    }
  }

  // ==========================================
  // DASHBOARD DATA
  // ==========================================

  if (!loaded || now === null) {
    return (
      <div
        className={`${PANEL} p-8 text-slate-400`}
      >
        Loading your reminders...
      </div>
    );
  }

  const activeCount = reminders.filter(
    (item) => item.enabled,
  ).length;

  const candleCount = reminders.filter(
    (item) =>
      item.enabled &&
      item.kind === "candle",
  ).length;

  const pausedCount = reminders.filter(
    (item) => !item.enabled,
  ).length;

  const filtered = reminders.filter(
    (item) => {
      if (filter === "all") return true;

      if (filter === "paused") {
        return !item.enabled;
      }

      return item.kind === filter;
    },
  );

  const upcoming = [
    ...reminders.flatMap((item) => {
      const value = nextTimes[item.id];

      if (!item.enabled || !value) {
        return [];
      }

      return [
        {
          name: item.name,
          due: value,
        },
      ];
    }),

    ...snoozes.map((item) => ({
      name:
        `${item.reminder.name} · Snoozed`,
      due: item.due,
    })),
  ].sort((a, b) => a.due - b.due);

  const next = upcoming[0];

  const lux = clockParts(
    now,
    "Europe/Luxembourg",
  );

  const luxOpen =
    lux.weekday >= 1 &&
    lux.weekday <= 5 &&
    lux.minutes >= 540 &&
    lux.minutes < 960;

  return (
    <div className="space-y-5">
      {/* ====================================== */}
      {/* TRIGGERED ALERT POPUP */}
      {/* ====================================== */}

      {popup.length > 0 ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-label="Trading reminder"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-amber-300/30 bg-[#10141c] p-6 shadow-2xl"
          >
            <div className="text-center">
              <div className="text-5xl">
                🔔
              </div>

              <p className="mt-5 text-xs uppercase tracking-[0.25em] text-amber-300">
                TshedzaFx reminder
              </p>

              <p className="mt-4 font-mono text-4xl font-semibold text-white">
                {clockText(
                  now,
                  "Africa/Johannesburg",
                )}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                South African time
              </p>
            </div>

            <div className="mt-6 space-y-3">
              {popup.map((item, index) => (
                <div
                  key={`${item.id}-${index}`}
                  className="rounded-2xl border border-white/10 bg-[#090d14] p-5"
                >
                  <p className="text-xs uppercase tracking-widest text-amber-300">
                    {item.kind === "candle"
                      ? `${intervalLabel(
                          item.interval,
                        )} candle reminder`
                      : "Time reminder"}
                  </p>

                  <h3 className="mt-3 break-words text-xl font-semibold text-white">
                    {item.name}
                  </h3>

                  {item.message ? (
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
                      {item.message}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => snooze(5)}
                className={BUTTON}
              >
                Snooze 5m
              </button>

              <button
                type="button"
                onClick={() => snooze(10)}
                className={BUTTON}
              >
                Snooze 10m
              </button>

              <button
                type="button"
                onClick={stopSound}
                className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-3 text-sm text-red-300"
              >
                ■ Stop sound
              </button>

              <button
                type="button"
                onClick={dismiss}
                className={GOLD_BUTTON}
              >
                Dismiss
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {/* ====================================== */}
      {/* HEADER */}
      {/* ====================================== */}

      <section className={`${PANEL} p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-300">
              TshedzaFx
            </p>

            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
              Trading alerts
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Time reminders and automatic
              candle-close alerts.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={BUTTON}
              onClick={() =>
                openForm("candle")
              }
            >
              + Candle close
            </button>

            <button
              type="button"
              className={GOLD_BUTTON}
              onClick={() =>
                openForm("time")
              }
            >
              + Time alert
            </button>
          </div>
        </div>
      </section>

      {/* ====================================== */}
      {/* LIVE CLOCKS */}
      {/* ====================================== */}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className={`${PANEL} p-5`}>
          <div className="flex items-center justify-between">
            <p className={LABEL}>
              South Africa
            </p>

            <span className="text-xs text-emerald-400">
              SAST
            </span>
          </div>

          <p className="mt-3 font-mono text-4xl font-semibold tracking-tight text-white">
            {clockText(
              now,
              "Africa/Johannesburg",
            )}
          </p>

          <p className="mt-3 text-xs text-slate-400">
            {dateText(
              now,
              "Africa/Johannesburg",
            )}
          </p>
        </section>

        <section className={`${PANEL} p-5`}>
          <div className="flex items-center justify-between">
            <p className={LABEL}>
              Luxembourg
            </p>

            <span
              className={`text-xs ${
                luxOpen
                  ? "text-emerald-400"
                  : "text-slate-500"
              }`}
            >
              {luxOpen
                ? "● Session open"
                : "○ Session closed"}
            </span>
          </div>

          <p className="mt-3 font-mono text-4xl font-semibold tracking-tight text-white">
            {clockText(
              now,
              "Europe/Luxembourg",
            )}
          </p>

          <p className="mt-3 text-xs text-slate-400">
            Session 09:00–16:00 · Mon–Fri
          </p>
        </section>

        <section className="rounded-2xl border border-amber-300/20 bg-[#191810] p-5">
          <p className="text-xs uppercase tracking-wider text-amber-300">
            Next reminder
          </p>

          <p className="mt-4 break-all font-mono text-4xl font-semibold tracking-tight text-amber-300">
            {next
              ? countdown(next.due - now)
              : "--:--:--"}
          </p>

          <p className="mt-3 truncate text-xs text-slate-300">
            {next?.name ||
              "No upcoming reminders"}
          </p>
        </section>
      </div>

      {/* ====================================== */}
      {/* STATISTICS */}
      {/* ====================================== */}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          {
            label: "Active",
            value: activeCount,
            color: "text-emerald-400",
          },
          {
            label: "Candle alerts",
            value: candleCount,
            color: "text-amber-300",
          },
          {
            label: "Inactive",
            value: pausedCount,
            color: "text-slate-400",
          },
          {
            label: "History",
            value: history.length,
            color: "text-white",
          },
        ].map((item) => (
          <div
            key={item.label}
            className={`${PANEL} p-4`}
          >
            <p className="text-xs text-slate-400">
              {item.label}
            </p>

            <p
              className={`mt-2 text-3xl font-semibold ${item.color}`}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* ====================================== */}
      {/* QUICK CANDLE REMINDERS */}
      {/* ====================================== */}

      <section className={`${PANEL} p-5`}>
        <h2 className="text-lg font-semibold text-white">
          Candle-close reminders
        </h2>

        <p className="mt-1 text-xs leading-5 text-slate-400">
          Select a timeframe to create an
          automatic recurring reminder.
        </p>

        <div className="mt-5 grid grid-cols-5 gap-2">
          {INTERVALS.map((interval) => {
            const count = reminders.filter(
              (item) =>
                item.kind === "candle" &&
                item.interval ===
                  interval.value &&
                item.enabled,
            ).length;

            return (
              <button
                key={interval.value}
                type="button"
                onClick={() => {
                  const item =
                    createDraft("candle");

                  showReminderForm({
                    ...item,
                    interval:
                      interval.value,
                    name:
                      `${interval.label} candle close`,
                    message:
                      `Check the ${interval.label} candle and review your setup.`,
                  });
                }}
                className={`rounded-xl border px-1 py-5 text-center transition hover:border-amber-300/50 ${
                  count > 0
                    ? "border-emerald-400/30 bg-emerald-400/5"
                    : "border-white/10 bg-[#090d14]"
                }`}
              >
                <p className="text-lg font-semibold text-white">
                  {interval.label}
                </p>

                <p
                  className={`mt-2 text-[10px] ${
                    count > 0
                      ? "text-emerald-400"
                      : "text-slate-500"
                  }`}
                >
                  {count > 0
                    ? `${count} active`
                    : "+ Create"}
                </p>
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-xs leading-5 text-slate-500">
          These reminders follow clock
          boundaries in your selected time
          zone. They do not read broker candles
          or market opening hours.
        </p>
      </section>

      {/* ====================================== */}
      {/* SOUND SETTINGS */}
      {/* ====================================== */}

      <section className={`${PANEL} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              🔊 Sound notifications
            </h2>

            <p className="mt-1 text-xs text-slate-400">
              Choose a different sound for
              each reminder.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-label="Sound notifications"
            aria-checked={soundEnabled}
            onClick={toggleSound}
            className={`relative h-7 w-14 rounded-full transition ${
              soundEnabled
                ? "bg-emerald-500"
                : "bg-slate-700"
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
                soundEnabled
                  ? "left-8"
                  : "left-1"
              }`}
            />
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void enableAudio()}
            className={GOLD_BUTTON}
          >
            Enable audio
          </button>

          {SOUNDS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={BUTTON}
              onClick={() => {
                void playSound(
                  [
                    {
                      ...createDraft("time"),
                      name: "Test reminder",
                      message:
                        "Your trading reminder is working.",
                      sound: item.value,
                    },
                  ],
                  true,
                );
              }}
            >
              {item.label}
            </button>
          ))}

          <button
            type="button"
            disabled={!playing}
            onClick={stopSound}
            className="rounded-xl border border-red-400/20 bg-red-400/5 px-4 py-2 text-sm text-red-400 disabled:opacity-30"
          >
            ■ Stop
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              playing
                ? "animate-pulse bg-emerald-400"
                : soundEnabled
                  ? "bg-amber-300"
                  : "bg-slate-500"
            }`}
          />

          <p className="text-xs text-slate-400">
            {playing
              ? "Playing sound..."
              : !soundEnabled
                ? "Reminder sounds are disabled."
                : audioMessage ||
                  "Press Enable audio after opening this page."}
          </p>
        </div>

        <p className="mt-3 text-xs leading-5 text-slate-500">
          Test alarms stop automatically after
          five seconds. Triggered alarms repeat
          until stopped or dismissed. Test
          sounds can play even when scheduled
          reminders are muted.
        </p>
      </section>

      {/* ====================================== */}
      {/* FEEDBACK */}
      {/* ====================================== */}

      {storageWarning ? (
        <div className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
          {storageWarning}
        </div>
      ) : null}

      {feedback ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-sm text-amber-300">
          <span>{feedback}</span>

          <button
            type="button"
            onClick={() => setFeedback("")}
            className="text-lg"
          >
            ×
          </button>
        </div>
      ) : null}

      {/* ====================================== */}
      {/* CREATE AND EDIT FORM */}
      {/* ====================================== */}

      {draft ? (
        <section
          ref={formRef}
          className="scroll-mt-5 rounded-2xl border border-amber-300/25 bg-[#10141c] p-5 md:p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">
              {draft.id
                ? "Edit reminder"
                : "Create reminder"}
            </h2>

            <button
              type="button"
              onClick={() => {
                stopSound();
                setDraft(null);
              }}
              className="text-2xl text-slate-400"
            >
              ×
            </button>
          </div>

          <form
            className="mt-6 space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              saveReminder();
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ["time", "⏰ Time alert"],
                  ["candle", "🕯️ Candle close"],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      kind,
                      repeat:
                        kind === "candle" &&
                        draft.repeat === "once"
                          ? "weekdays"
                          : draft.repeat,
                    })
                  }
                  className={`rounded-xl border p-4 text-sm font-medium ${
                    draft.kind === kind
                      ? "border-amber-300/40 bg-amber-300/10 text-amber-300"
                      : "border-white/10 text-slate-400"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-5">
                <label className="block">
                  <span className={LABEL}>
                    Alert name
                  </span>

                  <input
                    className={FIELD}
                    required
                    maxLength={100}
                    value={draft.name}
                    placeholder="London session"
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        name:
                          event.target.value,
                      })
                    }
                  />
                </label>

                {draft.kind === "time" ? (
                  <label className="block">
                    <span className={LABEL}>
                      Alert time
                    </span>

                    <input
                      className={FIELD}
                      type="time"
                      required
                      value={draft.time}
                      style={{
                        colorScheme: "dark",
                      }}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          time:
                            event.target.value,
                        })
                      }
                    />
                  </label>
                ) : (
                  <label className="block">
                    <span className={LABEL}>
                      Candle timeframe
                    </span>

                    <select
                      className={FIELD}
                      value={draft.interval}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          interval: Number(
                            event.target.value,
                          ),
                        })
                      }
                    >
                      {INTERVALS.map(
                        (item) => (
                          <option
                            key={item.value}
                            value={item.value}
                          >
                            Every {item.label} candle
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                )}

                <label className="block">
                  <span className={LABEL}>
                    Time zone
                  </span>

                  <select
                    className={FIELD}
                    value={draft.zone}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        zone: event.target
                          .value as Zone,
                      })
                    }
                  >
                    {ZONES.map((item) => (
                      <option
                        key={item.value}
                        value={item.value}
                      >
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className={LABEL}>
                    Repeat
                  </span>

                  <select
                    className={FIELD}
                    value={draft.repeat}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        repeat: event.target
                          .value as RepeatType,
                      })
                    }
                  >
                    {draft.kind === "time" ? (
                      <option value="once">
                        Once
                      </option>
                    ) : null}

                    <option value="daily">
                      Every day
                    </option>

                    <option value="weekdays">
                      Monday – Friday
                    </option>

                    <option value="custom">
                      Custom days
                    </option>
                  </select>
                </label>

                {draft.repeat === "once" ? (
                  <label className="block">
                    <span className={LABEL}>
                      Alert date
                    </span>

                    <input
                      type="date"
                      required
                      className={FIELD}
                      value={draft.date}
                      style={{
                        colorScheme: "dark",
                      }}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          date:
                            event.target.value,
                        })
                      }
                    />
                  </label>
                ) : null}

                {draft.repeat === "custom" ? (
                  <div>
                    <p className={LABEL}>
                      Select days
                    </p>

                    <div className="grid grid-cols-7 gap-1">
                      {DAYS.map((day) => (
                        <button
                          key={day.value}
                          type="button"
                          onClick={() =>
                            toggleDay(
                              day.value,
                            )
                          }
                          className={`rounded-lg border py-3 text-xs ${
                            draft.days.includes(
                              day.value,
                            )
                              ? "border-amber-300/40 bg-amber-300/10 text-amber-300"
                              : "border-white/10 text-slate-500"
                          }`}
                        >
                          {day.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="space-y-5">
                <label className="block">
                  <span className={LABEL}>
                    Alert sound
                  </span>

                  <select
                    className={FIELD}
                    value={draft.sound}
                    onChange={(event) => {
                      stopSound();

                      setDraft({
                        ...draft,
                        sound: event.target
                          .value as SoundType,
                      });
                    }}
                  >
                    {SOUNDS.map((item) => (
                      <option
                        key={item.value}
                        value={item.value}
                      >
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div>
                  <div className="flex items-center justify-between">
                    <span className={LABEL}>
                      Volume
                    </span>

                    <span className="font-mono text-sm text-amber-300">
                      {draft.volume}%
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <span>🔈</span>

                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={draft.volume}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          volume: Number(
                            event.target.value,
                          ),
                        })
                      }
                      className="w-full cursor-pointer accent-amber-300"
                    />

                    <span>🔊</span>
                  </div>
                </div>

                <label className="block">
                  <span className={LABEL}>
                    Message / Voice announcement
                  </span>

                  <textarea
                    className={`${FIELD} min-h-32 resize-none`}
                    maxLength={500}
                    value={draft.message}
                    placeholder="Check liquidity, market structure and your demand or supply zone."
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        message:
                          event.target.value,
                      })
                    }
                  />

                  <span className="mt-1 block text-right text-xs text-slate-500">
                    {draft.message.length}/500
                  </span>
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    className={BUTTON}
                    onClick={() =>
                      void playSound(
                        [draft],
                        true,
                      )
                    }
                  >
                    ▶ Test sound
                  </button>

                  <button
                    type="button"
                    onClick={stopSound}
                    className={BUTTON}
                  >
                    ■ Stop sound
                  </button>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#090d14] p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    Reminder preview
                  </p>

                  <p className="mt-3 text-xl font-semibold text-amber-300">
                    {draft.kind === "time"
                      ? draft.time
                      : `Every ${intervalLabel(
                          draft.interval,
                        )}`}
                  </p>

                  <p className="mt-2 break-words text-sm text-white">
                    {draft.name ||
                      "Untitled reminder"}
                  </p>

                  <p className="mt-2 text-xs text-slate-400">
                    {repeatLabel(draft)} ·{" "}
                    {zoneLabel(draft.zone)}
                  </p>

                  <p className="mt-2 text-xs text-slate-400">
                    {soundLabel(draft.sound)} ·{" "}
                    {draft.volume}%
                  </p>

                  {draft.message ? (
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-400">
                      {draft.message}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {feedback ? (
              <p className="text-sm text-amber-300">
                {feedback}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
              <button
                type="button"
                className={BUTTON}
                onClick={() => {
                  stopSound();
                  setDraft(null);
                  setFeedback("");
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={GOLD_BUTTON}
              >
                {draft.id
                  ? "Save changes"
                  : "Create reminder"}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {/* ====================================== */}
      {/* SNOOZED REMINDERS */}
      {/* ====================================== */}

      {snoozes.length > 0 ? (
        <section className={`${PANEL} p-5`}>
          <h2 className="text-lg font-semibold text-white">
            Snoozed reminders
          </h2>

          <div className="mt-4 space-y-3">
            {snoozes.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090d14] p-4"
              >
                <div>
                  <p className="text-sm text-white">
                    {item.reminder.name}
                  </p>

                  <p className="mt-1 font-mono text-amber-300">
                    {countdown(
                      item.due - now,
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  className={BUTTON}
                  onClick={() =>
                    updateSnoozes(
                      snoozesRef.current.filter(
                        (entry) =>
                          entry.id !== item.id,
                      ),
                    )
                  }
                >
                  Cancel snooze
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* ====================================== */}
      {/* MY REMINDERS */}
      {/* ====================================== */}

      <section
        className={`${PANEL} overflow-hidden`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5">
          <div>
            <h2 className="text-lg font-semibold text-white">
              My reminders
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {reminders.length} saved reminders
            </p>
          </div>

          {filter === "history" &&
          history.length > 0 ? (
            <button
              type="button"
              onClick={clearHistory}
              className="text-xs text-red-400"
            >
              Clear history
            </button>
          ) : null}
        </div>

        <div className="flex gap-2 overflow-x-auto border-b border-white/10 p-3">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() =>
                setFilter(tab.key)
              }
              className={`shrink-0 rounded-lg px-4 py-2 text-sm ${
                filter === tab.key
                  ? "bg-amber-300/10 text-amber-300"
                  : "text-slate-400 hover:bg-white/5"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filter === "history" ? (
          <div className="divide-y divide-white/10">
            {history.length === 0 ? (
              <p className="p-12 text-center text-sm text-slate-500">
                No reminders have triggered yet.
              </p>
            ) : null}

            {history.map((item) => (
              <article
                key={item.id}
                className="p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-white">
                      🔔 {item.name}
                    </p>

                    <p className="mt-2 text-xs text-slate-400">
                      {item.kind === "candle"
                        ? "Candle reminder"
                        : "Time reminder"}
                    </p>
                  </div>

                  <p className="font-mono text-xs text-amber-300">
                    {historyText(
                      item.firedAt,
                    )}{" "}
                    SAST
                  </p>
                </div>

                {item.message ? (
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-400">
                    {item.message}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <div className="text-4xl">
              ⏰
            </div>

            <h3 className="mt-5 text-lg font-semibold text-white">
              No reminders here
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Create a time alert or automatic
              candle-close reminder.
            </p>

            <button
              type="button"
              onClick={() =>
                openForm("time")
              }
              className={`${GOLD_BUTTON} mt-6`}
            >
              + Create reminder
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {filtered.map((item) => {
              const due =
                nextTimes[item.id];

              const expired =
                item.repeat === "once" &&
                due === null &&
                item.enabled;

              return (
                <article
                  key={item.id}
                  className="p-5 transition hover:bg-white/[0.015]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-300/20 bg-amber-300/5 text-2xl">
                        {item.kind === "time"
                          ? "⏰"
                          : "🕯️"}
                      </div>

                      <div>
                        <h3 className="break-words text-base font-semibold text-white">
                          {item.name}
                        </h3>

                        <p className="mt-1 text-xs text-slate-400">
                          {repeatLabel(item)} ·{" "}
                          {zoneLabel(item.zone)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full border px-3 py-1.5 text-xs ${
                        item.enabled &&
                        !expired
                          ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-400"
                          : "border-white/10 bg-white/5 text-slate-400"
                      }`}
                    >
                      {expired
                        ? "Expired"
                        : item.enabled
                          ? "● Active"
                          : item.repeat ===
                                "once" &&
                              item.lastKey
                            ? "Completed"
                            : "Paused"}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div className="rounded-xl border border-white/5 bg-[#090d14] p-4">
                      <p className="text-xs text-slate-500">
                        {item.kind === "time"
                          ? "Alert time"
                          : "Timeframe"}
                      </p>

                      <p className="mt-2 font-mono text-xl text-white">
                        {item.kind === "time"
                          ? item.time
                          : intervalLabel(
                              item.interval,
                            )}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/5 bg-[#090d14] p-4">
                      <p className="text-xs text-slate-500">
                        Countdown
                      </p>

                      <p className="mt-2 break-all font-mono text-lg text-amber-300">
                        {item.enabled && due
                          ? countdown(
                              due - now,
                            )
                          : "--:--:--"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/5 bg-[#090d14] p-4">
                      <p className="text-xs text-slate-500">
                        Sound
                      </p>

                      <p className="mt-2 text-sm text-white">
                        {soundLabel(
                          item.sound,
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/5 bg-[#090d14] p-4">
                      <p className="text-xs text-slate-500">
                        Volume
                      </p>

                      <p className="mt-2 font-mono text-lg text-white">
                        {item.volume}%
                      </p>
                    </div>
                  </div>

                  {item.message ? (
                    <div className="mt-4 rounded-xl border border-white/5 bg-white/[0.02] p-4">
                      <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
                        {item.message}
                      </p>
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                      {item.enabled && due
                        ? `Next: ${historyText(
                            due,
                          )} SAST`
                        : "No scheduled reminder"}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={BUTTON}
                        onClick={() =>
                          void playSound(
                            [item],
                            true,
                          )
                        }
                      >
                        ▶ Test
                      </button>

                      <button
                        type="button"
                        className={BUTTON}
                        onClick={() =>
                          editReminder(item)
                        }
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className={BUTTON}
                        onClick={() =>
                          toggleReminder(
                            item.id,
                          )
                        }
                      >
                        {item.enabled
                          ? "Pause"
                          : "Resume"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          deleteReminder(
                            item.id,
                          )
                        }
                        className="rounded-xl border border-red-400/20 bg-red-400/5 px-4 py-2 text-sm text-red-400 transition hover:bg-red-400/10"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ====================================== */}
      {/* FOOTER */}
      {/* ====================================== */}

      <section className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
        <div className="flex flex-wrap gap-5">
          <span className="text-xs text-emerald-400">
            ● Browser timer running
          </span>

          <span className="text-xs text-slate-400">
            Storage: This device
          </span>

          <span className="text-xs text-slate-400">
            Email: Not connected
          </span>

          <span className="text-xs text-slate-400">
            Market data: Not required
          </span>
        </div>

        <p className="mt-4 text-xs leading-6 text-slate-500">
          Keep one Alerts tab open and enable
          audio. Browser background restrictions,
          device sleep or closing this page may
          delay or prevent reminders. Candle
          reminders follow clock boundaries,
          not broker price feeds. The latest
          100 triggered reminders are stored on
          this device.
        </p>
      </section>
    </div>
  );
}
