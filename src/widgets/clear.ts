import { Platform } from 'react-native';

/**
 * After "Erase everything": blank every widget and end any Lock Screen activity, so nothing of the
 * routine stays visible outside the app.
 */
export async function clearWidgets() {
  if (Platform.OS !== 'ios') return;
  try {
    const [{ default: Today }, { default: Sun }, { default: Water }, { default: Activity }] = await Promise.all([
      import('./TodayWidget'),
      import('./SunWidget'),
      import('./WaterWidget'),
      import('./RoutineActivity'),
    ]);
    const now = new Date();
    Today.updateTimeline([
      {
        date: now,
        props: {
          p: 0,
          next: 'Open Daily Ritual',
          nextSlot: 'Morning',
          am: 0,
          pm: 0,
          health: 0,
          amText: '0/0',
          pmText: '0/0',
          healthText: '0/0',
          left: [],
          leftCount: 0,
          waterMl: 0,
          waterGoal: 3000,
          streak: 0,
          rank: '',
          done: false,
          rows: [],
        },
      },
    ]);
    Sun.updateTimeline([{ date: now, props: { uv: -1, line: '', advice: '', empty: 'Open Daily Ritual' } }]);
    Water.updateTimeline([{ date: now, props: { ml: 0, goal: 3000, title: 'WATER', of: '', left: '' } }]);
    for (const a of Activity.getInstances()) await a.end('immediate').catch(() => {});
  } catch {
    // A build without widgets: nothing to clear.
  }
}
