const fs = require('node:fs');
const path = require('node:path');
const plist = require('@expo/plist').default;
const { withInfoPlist, withEntitlementsPlist, withXcodeProject } = require('@expo/config-plugins');
const withSingbox = require('@cloud2303/react-native-singbox/app.plugin');

module.exports = (config, { appGroup }) => {
  if (typeof appGroup !== 'string' || !/^group\.[A-Za-z0-9.-]+$/.test(appGroup)) {
    throw new Error('Kivora requires an explicit signing App Group');
  }
  const rights = {
    'com.apple.security.application-groups': [appGroup],
    'com.apple.developer.networking.networkextension': ['packet-tunnel-provider'],
  };
  config = withInfoPlist(config, (mod) => {
    mod.modResults.AppGroupIdentifier = appGroup;
    return mod;
  });
  config = withEntitlementsPlist(config, (mod) => {
    Object.assign(mod.modResults, rights);
    return mod;
  });
  // Runs after the vendor creates PacketTunnel. Keep generated target files,
  // host entitlements and EAS extension metadata on the same explicit group.
  config = withXcodeProject(config, (mod) => {
    const directory = path.join(mod.modRequest.platformProjectRoot, 'PacketTunnel');
    const infoFile = path.join(directory, 'PacketTunnel-Info.plist');
    const info = plist.parse(fs.readFileSync(infoFile, 'utf8'));
    info.AppGroupIdentifier = appGroup;
    fs.writeFileSync(infoFile, plist.build(info));
    fs.writeFileSync(path.join(directory, 'PacketTunnel.entitlements'), plist.build(rights));
    const builds = mod.modResults.pbxXCBuildConfigurationSection();
    for (const value of Object.values(builds)) {
      if (value && typeof value === 'object' && value.buildSettings?.APP_GROUP_IDENTIFIER) {
        value.buildSettings.APP_GROUP_IDENTIFIER = `"${appGroup}"`;
      }
    }
    return mod;
  });
  // Expo composes these mods with the later registration running first.
  // Register the vendor last so the overrides above see its generated files.
  config = withSingbox(config);
  const extensions = config.extra.eas.build.experimental.ios.appExtensions;
  for (const extension of extensions) {
    if (extension.targetName === 'PacketTunnel') extension.entitlements = { ...rights };
  }
  return config;
};
