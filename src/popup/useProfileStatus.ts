import { useEffect, useRef, useState } from "react";
import { getProfile } from "../storage/profile-storage";
import type { ProfileStatus } from "./IdlePanel";

export function useProfileStatus() {
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>("Checking…");
  const openedSetup = useRef(false);

  useEffect(() => {
    let request = 0;
    const loadProfileStatus = async () => {
      const current = ++request;
      try {
        const profile = await getProfile();
        if (current !== request) return;
        const ready = profile?.firstName.trim() && profile.lastName.trim() && profile.email.trim();
        setProfileStatus(ready ? "Ready" : "Needs setup");
        if (!ready && !openedSetup.current) {
          openedSetup.current = true;
          const url = chrome.runtime.getURL("profile/index.html");
          const existing = await chrome.tabs.query({ currentWindow: true, url });
          if (current !== request) return;
          if (existing[0]?.id !== undefined) await chrome.tabs.update(existing[0].id, { active: true });
          else await chrome.tabs.create({ url });
        }
      } catch {
        if (current === request) setProfileStatus("Unavailable");
      }
    };
    const onProfileChange = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (Object.hasOwn(changes, "userProfile")) void loadProfileStatus();
    };

    chrome.storage.local.onChanged.addListener(onProfileChange);
    void loadProfileStatus();
    return () => {
      request++;
      chrome.storage.local.onChanged.removeListener(onProfileChange);
    };
  }, []);

  return profileStatus;
}
