/** The Apple Watch app: today's ring, the next step with Done, the routine's checklist, water and SPF. */
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'watch',
  name: 'DailyRitualWatch',
  displayName: 'Daily Ritual',
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '10.0',
  icon: '../../assets/images/icon.png',
  frameworks: ['SwiftUI', 'WatchConnectivity', 'WidgetKit'],
  entitlements: {
    'com.apple.security.application-groups': ['group.com.soularchive.dailyritual'],
  },
  colors: {
    $accent: { color: '#EC6A9C', darkColor: '#F48FB8' },
  },
};
