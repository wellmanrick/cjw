import { useEffect, useRef, useState } from "react";
import { activities } from "./activities/registry";
import { HomeScreen } from "./components/HomeScreen";
import { ParentScreen } from "./components/ParentScreen";
import { saveSettings } from "./lib/settings";
import { stopSong, stopSpeaking } from "./lib/sound";
import { usePortraitLock } from "./lib/usePortraitLock";
import { useWakeLock } from "./lib/useWakeLock";

function hashId(): string {
  return window.location.hash.replace(/^#\/?/, "");
}

function activityFromHash(): string | null {
  const id = hashId();
  return activities.some((activity) => activity.id === id) ? id : null;
}

function timerSetupFromHash(): boolean {
  return hashId() === "timer-setup";
}

function lockedHashNow(): string | null {
  const id = activityFromHash();
  if (id) return `#/${id}`;
  if (timerSetupFromHash()) return "#/timer-setup";
  return null;
}

/** Hash navigation. The back button stays inside an open activity until hold-to-leave. */
export default function App() {
  const [activeId, setActiveId] = useState<string | null>(activityFromHash);
  const [timerSetup, setTimerSetup] = useState(timerSetupFromHash);
  const [parentOpen, setParentOpen] = useState(false);
  const allowLeave = useRef(false);
  const lockedHash = useRef<string | null>(lockedHashNow());

  const inActivity = Boolean(activeId || timerSetup);
  useWakeLock(inActivity);
  usePortraitLock(inActivity);

  useEffect(() => {
    const sync = () => {
      const locked = lockedHash.current;
      if (locked && !allowLeave.current) {
        if (window.location.hash !== locked) {
          window.history.pushState({ toddlerLock: locked }, "", locked);
        }
        const id = locked === "#/timer-setup" ? null : locked.slice(2);
        setActiveId(id);
        setTimerSetup(locked === "#/timer-setup");
        setParentOpen(false);
        return;
      }
      allowLeave.current = false;
      lockedHash.current = lockedHashNow();
      setActiveId(activityFromHash());
      setTimerSetup(timerSetupFromHash());
      if (!lockedHash.current) setParentOpen(false);
    };

    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  useEffect(() => {
    const locked = lockedHashNow();
    if (!locked) return;
    window.history.pushState({ toddlerLock: locked }, "", locked);
  }, [activeId, timerSetup]);

  useEffect(() => () => {
    stopSong();
    stopSpeaking();
  }, [activeId, timerSetup]);

  const openActivity = (id: string) => {
    saveSettings({ lastActivityId: id });
    lockedHash.current = `#/${id}`;
    allowLeave.current = false;
    setParentOpen(false);
    setTimerSetup(false);
    setActiveId(id);
    window.location.hash = `/${id}`;
  };

  const openTimerSetup = () => {
    saveSettings({ lastActivityId: "timer" });
    lockedHash.current = "#/timer-setup";
    allowLeave.current = false;
    setParentOpen(false);
    setActiveId(null);
    setTimerSetup(true);
    window.location.hash = "/timer-setup";
  };

  const goHome = () => {
    allowLeave.current = true;
    lockedHash.current = null;
    setTimerSetup(false);
    setActiveId(null);
    setParentOpen(false);
    if (window.location.hash) window.location.hash = "";
  };

  const timer = activities.find((activity) => activity.id === "timer");
  if (timerSetup && timer) {
    return <timer.Component onExit={goHome} fromParent />;
  }

  const active = activities.find((activity) => activity.id === activeId);
  if (active) {
    return <active.Component onExit={goHome} />;
  }

  if (parentOpen) {
    return (
      <ParentScreen
        onDone={() => setParentOpen(false)}
        onOpenActivity={(id) => {
          if (id === "timer") openTimerSetup();
          else openActivity(id);
        }}
        onSetupTimer={openTimerSetup}
      />
    );
  }

  return <HomeScreen onOpenActivity={openActivity} onOpenParent={() => setParentOpen(true)} />;
}
