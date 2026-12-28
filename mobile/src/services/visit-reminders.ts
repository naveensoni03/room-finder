import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const storageKey = 'roomfinder.visit.reminders';
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

type ReminderVisit = { id: number; property_title: string; scheduled_at: string; status: string; };

export async function syncVisitReminders(visits: ReminderVisit[]) {
  if (Platform.OS === 'web') return;
  const accepted = visits.filter(visit => visit.status === 'accepted' && new Date(visit.scheduled_at).getTime() > Date.now());
  let scheduled: Record<string, string> = {};
  try { scheduled = JSON.parse(await AsyncStorage.getItem(storageKey) || '{}'); } catch { scheduled = {}; }

  const acceptedIds = new Set(accepted.map(visit => String(visit.id)));
  for (const [id, notificationId] of Object.entries(scheduled)) {
    if (!acceptedIds.has(id)) {
      await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});
      delete scheduled[id];
    }
  }

  if (accepted.length && Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('visit-reminders', {
      name: 'Visit reminders', importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  if (accepted.length) {
    const permission = await Notifications.getPermissionsAsync();
    const status = permission.status === 'granted' ? 'granted' : (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
  }

  for (const visit of accepted) {
    if (scheduled[String(visit.id)]) continue;
    const visitAt = new Date(visit.scheduled_at).getTime();
    let remindAt = visitAt - 60 * 60 * 1000;
    if (remindAt <= Date.now()) remindAt = visitAt - 5 * 60 * 1000;
    if (remindAt <= Date.now()) continue;
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Room visit reminder',
        body: `${visit.property_title} · ${new Date(visit.scheduled_at).toLocaleString()}`,
        data: { visitId: visit.id },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(remindAt), ...(Platform.OS === 'android' ? { channelId: 'visit-reminders' } : {}) },
    });
    scheduled[String(visit.id)] = notificationId;
  }
  await AsyncStorage.setItem(storageKey, JSON.stringify(scheduled));
}
