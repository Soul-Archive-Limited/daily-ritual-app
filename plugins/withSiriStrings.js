// Siri and Shortcuts in the app's languages (translations written by scripts/siri-strings.py):
// - the spoken phrases go in as <lang>.lproj/AppShortcuts.strings (a String Catalog for them needs
//   iOS 17, and the app still supports 16.4);
// - intent titles, descriptions and the Morning/Night/Health names go in as Localizable.xcstrings.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withXcodeProject, IOSConfig } = require('expo/config-plugins');

const LANGS = ['es', 'fr', 'de', 'pt', 'hi', 'ja', 'zh-Hans', 'ko', 'ar', 'pl'];
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
const nameOf = (c) => IOSConfig.XcodeUtils.sanitizedName(c.modRequest.projectName ?? c.name);
const phrasePath = (l) => `Supporting/${l}.lproj/AppShortcuts.strings`;

module.exports = function withSiriStrings(config) {
  config = withDangerousMod(config, [
    'ios',
    (c) => {
      const src = path.join(c.modRequest.projectRoot, 'assets', 'siri');
      const dst = path.join(c.modRequest.platformProjectRoot, nameOf(c));
      fs.copyFileSync(path.join(src, 'Localizable.xcstrings'), path.join(dst, 'Localizable.xcstrings'));
      const cat = JSON.parse(fs.readFileSync(path.join(src, 'AppShortcuts.xcstrings'), 'utf8'));
      for (const l of LANGS) {
        const lines = Object.entries(cat.strings)
          .map(([k, v]) => [k, v.localizations?.[l]?.stringUnit?.value])
          .filter(([, v]) => v)
          .map(([k, v]) => `"${esc(k)}" = "${esc(v)}";`);
        const file = path.join(dst, phrasePath(l));
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, lines.join('\n') + '\n', 'utf8');
      }
      return c;
    },
  ]);
  return withXcodeProject(config, (c) => {
    const project = c.modResults;
    const name = nameOf(c);
    if (!project.hasFile(`${name}/Localizable.xcstrings`))
      IOSConfig.XcodeUtils.addResourceFileToGroup({ filepath: `${name}/Localizable.xcstrings`, groupName: name, project, isBuildFile: true });
    // Same way Expo adds each language's InfoPlist.strings, next to them.
    for (const l of LANGS) {
      const groupName = `${name}/Supporting/${l}.lproj`;
      const group = IOSConfig.XcodeUtils.ensureGroupRecursively(project, groupName);
      if (!group?.children.some(({ comment }) => comment === 'AppShortcuts.strings'))
        IOSConfig.XcodeUtils.addResourceFileToGroup({ filepath: `${l}.lproj/AppShortcuts.strings`, groupName, project, isBuildFile: true });
    }
    // Compile the catalog into per-language .strings instead of copying it as it is.
    const refs = project.pbxFileReferenceSection();
    for (const k of Object.keys(refs)) {
      const r = refs[k];
      if (r && typeof r === 'object' && String(r.name).replace(/"/g, '') === 'Localizable.xcstrings') {
        r.lastKnownFileType = 'text.json.xcstrings';
        delete r.explicitFileType;
        delete r.includeInIndex;
      }
    }
    const root = project.getFirstProject().firstProject;
    root.knownRegions = Array.from(new Set([...(root.knownRegions ?? ['en', 'Base']), ...LANGS.map((l) => (l.includes('-') ? `"${l}"` : l))]));
    return c;
  });
};
