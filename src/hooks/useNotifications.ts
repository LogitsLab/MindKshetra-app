import { useCallback, useEffect, useState } from "react";
import { notificationPrefsApi, userApi, votdApi, type NotificationPreferences } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import {
  getPushPermission,
  pushSupported,
  registerPush,
  requestPushPermission,
  unregisterPush,
  type PushPermission,
} from "@/notifications/push";
import { getStoredPushToken } from "@/storage/local";

/**
 * Notifications, opt-in (design v3: Notifications, allowed and blocked).
 * The master switch is per device and works for guests; the kinds of note and
 * the email live on the account.
 */
export type NotificationKinds = Pick<
  NotificationPreferences,
  "dailyVerse" | "streakReminder" | "festivalReminders" | "astrologyAlerts" | "sendHourLocal" | "pushEnabled"
>;

const DEFAULT_KINDS: NotificationKinds = {
  pushEnabled: true,
  dailyVerse: false,
  streakReminder: false,
  festivalReminders: false,
  astrologyAlerts: false,
  sendHourLocal: 8,
};

export function useNotifications() {
  const { isSignedIn, isAnonymous, user } = useAuth();
  const member = isSignedIn && !isAnonymous;
  const available = pushSupported();
  const [permission, setPermission] = useState<PushPermission>("undetermined");
  const [registered, setRegistered] = useState(false);
  const [kinds, setKinds] = useState<NotificationKinds>(DEFAULT_KINDS);
  const [email, setEmail] = useState<{ configured: boolean; enabled: boolean }>({ configured: false, enabled: false });
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    const [p, token] = await Promise.all([getPushPermission(), getStoredPushToken()]);
    setPermission(p);
    setRegistered(Boolean(token) && p === "granted");
    if (member) {
      try {
        const prefs = await notificationPrefsApi.get();
        setKinds({
          pushEnabled: prefs.pushEnabled,
          dailyVerse: prefs.dailyVerse,
          streakReminder: prefs.streakReminder,
          festivalReminders: Boolean(prefs.festivalReminders),
          astrologyAlerts: Boolean(prefs.astrologyAlerts),
          sendHourLocal: prefs.sendHourLocal,
        });
        setError(false);
      } catch {
        setError(true);
      }
      try {
        const [status, prefs] = await Promise.all([votdApi.status(), userApi.preferences()]);
        setEmail({
          configured: Boolean(status.configured),
          enabled:
            typeof prefs.votdEmailEnabled === "boolean" ? prefs.votdEmailEnabled : Boolean(status.enabled),
        });
      } catch {
        /* the email row stays off */
      }
    }
    setLoaded(true);
  }, [member]);

  useEffect(() => {
    void refresh();
  }, [refresh, user?.id]);

  const masterOn = registered && (!member || kinds.pushEnabled);
  const blocked = permission === "denied" && !masterOn;

  /** Off: the token is disabled. On: asks the phone (once), registers. */
  const setMaster = useCallback(
    async (next: boolean) => {
      if (busy || !available) return false;
      setBusy(true);
      try {
        if (!next) {
          await unregisterPush();
          setRegistered(false);
          if (member) {
            const data = await notificationPrefsApi.update({ pushEnabled: false }).catch(() => null);
            if (data) setKinds((k) => ({ ...k, pushEnabled: data.pushEnabled }));
          }
          return true;
        }
        let p = await getPushPermission();
        if (p !== "granted") p = (await requestPushPermission()) ? "granted" : "denied";
        setPermission(p);
        if (p !== "granted") return false;
        const token = await registerPush();
        if (!token) return false;
        setRegistered(true);
        if (member) {
          const data = await notificationPrefsApi.update({ pushEnabled: true }).catch(() => null);
          if (data) setKinds((k) => ({ ...k, pushEnabled: data.pushEnabled }));
        }
        return true;
      } finally {
        setBusy(false);
      }
    },
    [available, busy, member]
  );

  const setKind = useCallback(
    async (patch: Partial<NotificationKinds>) => {
      if (!member) return;
      const before = kinds;
      setKinds((k) => ({ ...k, ...patch }));
      try {
        const data = await notificationPrefsApi.update(patch);
        setKinds({
          pushEnabled: data.pushEnabled,
          dailyVerse: data.dailyVerse,
          streakReminder: data.streakReminder,
          festivalReminders: Boolean(data.festivalReminders),
          astrologyAlerts: Boolean(data.astrologyAlerts),
          sendHourLocal: data.sendHourLocal,
        });
      } catch {
        setKinds(before);
        setError(true);
      }
    },
    [kinds, member]
  );

  const setEmailOn = useCallback(
    async (next: boolean) => {
      if (!member) return;
      setEmail((e) => ({ ...e, enabled: next }));
      try {
        const data = await userApi.updatePreferences({ votdEmailEnabled: next });
        setEmail((e) => ({ ...e, enabled: Boolean(data.votdEmailEnabled) }));
      } catch {
        setEmail((e) => ({ ...e, enabled: !next }));
        setError(true);
      }
    },
    [member]
  );

  /** How many kinds of note are on (the You and Settings rows). */
  const onCount = masterOn
    ? member
      ? [kinds.dailyVerse, kinds.streakReminder, kinds.festivalReminders, kinds.astrologyAlerts].filter(Boolean)
          .length
      : 1
    : 0;

  return {
    member,
    available,
    permission,
    blocked,
    masterOn,
    kinds,
    email,
    busy,
    loaded,
    error,
    onCount,
    refresh,
    setMaster,
    setKind,
    setEmailOn,
  };
}
