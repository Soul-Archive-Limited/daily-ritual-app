/** Watch face complications: today's ring, and the next step with the day's share. */
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'watch-widget',
  name: 'DailyRitualComplication',
  displayName: 'Daily Ritual',
  bundleIdentifier: '.watchkitapp.widgets',
  deploymentTarget: '10.0',
  frameworks: ['SwiftUI', 'WidgetKit'],
  entitlements: {
    'com.apple.security.application-groups': ['group.com.soularchive.dailyritual'],
  },
  colors: {
    $accent: { color: '#EC6A9C', darkColor: '#F48FB8' },
  },
};
