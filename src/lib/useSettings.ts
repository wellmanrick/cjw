import { useState } from "react";
import { DEFAULTS, loadSettings, saveSettings, type Settings } from "./settings";

/** Reads persisted settings on the client; defaults if storage is unavailable. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>(() =>
    typeof window === "undefined" ? DEFAULTS : loadSettings(),
  );

  const update = (patch: Partial<Settings>) => {
    setSettings(saveSettings(patch));
  };

  return { settings, update };
}
