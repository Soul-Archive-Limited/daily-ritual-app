// App Store builds only: drop Info.plist keys that the development tools add (local network for the
// dev server, Bonjour), so review never sees a permission the shipped app doesn't use.
const { withInfoPlist } = require('expo/config-plugins');

module.exports = function withStoreInfoPlist(config) {
  return withInfoPlist(config, (c) => {
    if (process.env.EAS_BUILD_PROFILE === 'production') {
      delete c.modResults.NSLocalNetworkUsageDescription;
      delete c.modResults.NSBonjourServices;
    }
    return c;
  });
};
