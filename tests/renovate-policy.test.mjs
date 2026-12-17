// Dependency-free policy tests for the shared Renovate presets.
// Simulates the subset of Renovate package-rule matching that the presets use
// (update type, current version, manager, datasource) and asserts the
// automerge / minimum-release-age matrix. Cases that need live CI status,
// release timestamps or vulnerability-alert classification cannot be simulated
// here and are covered by documentation instead.
import { readFileSync } from 'node:fs';

const base = JSON.parse(
  readFileSync(new URL('../renovate-preset.json', import.meta.url), 'utf8'),
);
const optIn = JSON.parse(
  readFileSync(
    new URL('../renovate-preset-automerge.json', import.meta.url),
    'utf8',
  ),
);

let failures = 0;
let checks = 0;

function check(name, actual, expected) {
  checks++;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures++;
    console.error(`FAIL ${name}\n  expected ${e}\n  actual   ${a}`);
  } else {
    console.log(`ok   ${name}`);
  }
}

// --- minimal Renovate rule matcher -----------------------------------------
function regexMatches(pattern, value) {
  const lastSlash = pattern.lastIndexOf('/');
  if (!pattern.startsWith('/') || lastSlash === 0) {
    return false;
  }
  return new RegExp(pattern.slice(1, lastSlash)).test(String(value));
}

function matches(rule, dep) {
  if (rule.matchUpdateTypes && !rule.matchUpdateTypes.includes(dep.updateType)) {
    return false;
  }
  if (rule.matchManagers && !rule.matchManagers.includes(dep.manager)) {
    return false;
  }
  if (
    rule.matchDatasources &&
    !rule.matchDatasources.includes(dep.datasource)
  ) {
    return false;
  }
  if (rule.matchCurrentVersion) {
    const patterns = Array.isArray(rule.matchCurrentVersion)
      ? rule.matchCurrentVersion
      : [rule.matchCurrentVersion];
    let positive = false;
    let positiveOk = false;
    for (const p of patterns) {
      if (p.startsWith('!')) {
        if (regexMatches(p.slice(1), dep.currentVersion ?? '')) {
          return false;
        }
      } else {
        positive = true;
        if (regexMatches(p, dep.currentVersion ?? '')) {
          positiveOk = true;
        }
      }
    }
    if (positive && !positiveOk) {
      return false;
    }
  }
  if (rule.matchJsonata) {
    // Cannot evaluate vulnerability-alert fields in this harness.
    return false;
  }
  return true;
}

const configKeys = [
  'automerge',
  'minimumReleaseAge',
  'minimumReleaseAgeBehaviour',
];

function simulate(dep, withOptIn) {
  const rules = [...(base.packageRules ?? [])];
  if (withOptIn) {
    rules.push(...(optIn.packageRules ?? []));
  }
  const config = {
    automerge: false,
    minimumReleaseAge: base.minimumReleaseAge,
    minimumReleaseAgeBehaviour: base.minimumReleaseAgeBehaviour,
  };
  for (const rule of rules) {
    if (matches(rule, dep)) {
      for (const key of configKeys) {
        if (rule[key] !== undefined) {
          config[key] = rule[key];
        }
      }
    }
  }
  return config;
}

const regular = { manager: 'cargo', datasource: 'crate' };
const actions = { manager: 'github-actions', datasource: 'github-tags' };
const docker = { manager: 'dockerfile', datasource: 'docker' };

// --- structural guarantees ------------------------------------------------
check('base: 3 day cooldown', base.minimumReleaseAge, '3 days');
check(
  'base: timestamp required',
  base.minimumReleaseAgeBehaviour,
  'timestamp-required',
);
check('base: strict internal checks', base.internalChecksFilter, 'strict');
check('base: internal checks are not CI', base.internalChecksAsSuccess, false);
check('base: tests are not ignored', base.ignoreTests, false);
check('base: automerge off', base.automerge, false);
check('base: PR automerge only', base.automergeType, 'pr');
check('base: no platform automerge', base.platformAutomerge, false);
check('base: vulnerability alerts on', base.vulnerabilityAlerts.enabled, true);
check(
  'base: vulnerability alerts never force automerge',
  base.vulnerabilityAlerts.automerge,
  undefined,
);
check(
  'base: vulnerability fix picks lowest version',
  base.vulnerabilityAlerts.vulnerabilityFixStrategy,
  'lowest',
);
check('base: OSV alerts on', base.osvVulnerabilityAlerts, true);
check('base: minor and patch separated', base.separateMinorPatch, true);
check(
  'base: lock file maintenance never automerges',
  base.lockFileMaintenance.automerge,
  false,
);
check(
  'base: no global timestamp-optional',
  base.minimumReleaseAgeBehaviour === 'timestamp-optional',
  false,
);

const baseOnlyPatch = simulate({ ...regular, updateType: 'patch', currentVersion: '1.2.3' }, false);
check('base only: patch is manual', baseOnlyPatch.automerge, false);
check('base only: patch waits 3 days', baseOnlyPatch.minimumReleaseAge, '3 days');

// --- simulated matrix (base + opt-in) -------------------------------------
function expectCase(name, dep, expected) {
  const result = simulate(dep, true);
  check(name, result, expected);
}

expectCase('regular patch 1.x automerges', { ...regular, updateType: 'patch', currentVersion: '1.2.3' }, { automerge: true, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('regular minor stays manual', { ...regular, updateType: 'minor', currentVersion: '1.2.3' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('regular major waits 7 days and stays manual', { ...regular, updateType: 'major', currentVersion: '1.2.3' }, { automerge: false, minimumReleaseAge: '7 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('0.x patch stays manual', { ...regular, updateType: 'patch', currentVersion: '0.8.1' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('0.x minor stays manual', { ...regular, updateType: 'minor', currentVersion: '0.8.1' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('0.x range patch stays manual', { ...regular, updateType: 'patch', currentVersion: '^0.9.0' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('0.x v-prefix patch stays manual', { ...regular, updateType: 'patch', currentVersion: 'v0.9.0' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('actions patch automerges', { ...actions, updateType: 'patch', currentVersion: 'v6.0.1' }, { automerge: true, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('actions minor automerges', { ...actions, updateType: 'minor', currentVersion: 'v6.0.1' }, { automerge: true, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('actions major waits 7 days and stays manual', { ...actions, updateType: 'major', currentVersion: 'v6.0.1' }, { automerge: false, minimumReleaseAge: '7 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('actions 0.x minor stays manual', { ...actions, updateType: 'minor', currentVersion: 'v0.5.1' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('docker patch automerges', { ...docker, updateType: 'patch', currentVersion: '1.2.3' }, { automerge: true, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('docker minor stays manual', { ...docker, updateType: 'minor', currentVersion: '1.2.3' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('docker major waits 7 days and stays manual', { ...docker, updateType: 'major', currentVersion: '1.2.3' }, { automerge: false, minimumReleaseAge: '7 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('digest update is manual and may raise without timestamp', { ...actions, updateType: 'digest', currentVersion: 'v6.0.1' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-optional' });
expectCase('pinDigest is manual', { ...actions, updateType: 'pinDigest', currentVersion: 'v6' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-optional' });
expectCase('pin is manual', { ...regular, updateType: 'pin', currentVersion: '1.0.0' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('prerelease patch stays manual', { ...regular, updateType: 'patch', currentVersion: '2.0.0-beta.1' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('replacement stays manual', { ...regular, updateType: 'replacement', currentVersion: '1.2.3' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });
expectCase('bump stays manual', { ...regular, updateType: 'bump', currentVersion: '1.2.3' }, { automerge: false, minimumReleaseAge: '3 days', minimumReleaseAgeBehaviour: 'timestamp-required' });

// Grouped branch: Renovate automerges only when every upgrade qualifies.
function groupAutomerge(deps) {
  return deps.every((dep) => simulate(dep, true).automerge);
}
check('playwright group of patches automerges', groupAutomerge([
  { ...docker, updateType: 'patch', currentVersion: '1.50.0' },
  { manager: 'npm', datasource: 'npm', updateType: 'patch', currentVersion: '1.50.0' },
]), true);
check('playwright group with a minor stays manual', groupAutomerge([
  { ...docker, updateType: 'patch', currentVersion: '1.50.0' },
  { manager: 'npm', datasource: 'npm', updateType: 'minor', currentVersion: '1.50.0' },
]), false);
check('playwright group with a major stays manual', groupAutomerge([
  { ...docker, updateType: 'patch', currentVersion: '1.50.0' },
  { manager: 'npm', datasource: 'npm', updateType: 'major', currentVersion: '1.50.0' },
]), false);

// --- ordering guards ------------------------------------------------------
const lastRule = optIn.packageRules[optIn.packageRules.length - 1];
check('opt-in: last rule is a guard', lastRule.automerge, false);
const lastAutomergeTrue = optIn.packageRules.findLastIndex(
  (rule) => rule.automerge === true,
);
const firstGuardAfter = optIn.packageRules.findIndex(
  (rule, index) => index > lastAutomergeTrue && rule.automerge === false &&
    (rule.matchCurrentVersion || rule.matchUpdateTypes?.includes('digest')),
);
check('opt-in: guards come after every automerge rule', firstGuardAfter > lastAutomergeTrue, true);
check(
  'opt-in: no rule enables major automerge',
  optIn.packageRules.some(
    (rule) => rule.automerge === true && rule.matchUpdateTypes?.includes('major'),
  ),
  false,
);

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures) {
  process.exit(1);
}
