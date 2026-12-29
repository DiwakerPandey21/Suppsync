/**
 * Wave 1 scoped palette & layout gate:
 * Currently checks Wave 1 frozen files (`globals.css`, `haven.css`, `layout.tsx`,
 * `src/components/haven/*`, `src/components/ui/*`, `src/components/day-dial/*`,
 * `src/components/onboarding/*`, `src/components/layout/*`).
 *
 * Wave 3 MUST restore full-repo scanning across all `src/app/` and `src/components/`
 * files once Wave 2 builder branches have merged.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC_APP = path.join(ROOT, "src", "app");
const SRC_COMPONENTS = path.join(ROOT, "src", "components");

function walkFiles(dir, exts = [".ts", ".tsx", ".css"]) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function rel(filePath) {
  return path.relative(ROOT, filePath).replaceAll("\\", "/");
}

function scanPattern(files, regex, { filterLine } = {}) {
  const hits = [];
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (regex.test(line)) {
        if (filterLine && !filterLine(line, lines, i, file)) continue;
        hits.push(`${rel(file)}:${i + 1}: ${line.trim()}`);
      }
      regex.lastIndex = 0;
    }
  }
  return hits;
}

const wave1FrozenFiles = [
  path.join(SRC_APP, "globals.css"),
  path.join(SRC_APP, "haven.css"),
  path.join(SRC_APP, "layout.tsx"),
  ...walkFiles(path.join(SRC_COMPONENTS, "haven")),
  ...walkFiles(path.join(SRC_COMPONENTS, "ui")),
  ...walkFiles(path.join(SRC_COMPONENTS, "day-dial")),
  ...walkFiles(path.join(SRC_COMPONENTS, "onboarding")),
  ...walkFiles(path.join(SRC_COMPONENTS, "layout")),
];

test("1. No legacy VeXA/Botanical hexes or off-palette Tailwind regressions in Wave 1 frozen files", () => {
  const forbiddenLiterals = [
    { name: "legacy ivory #F6F1E5 / #FCF9F2", regex: /#(?:F6F1E5|FCF9F2|EFE2D6|E4EBE0|D5DFCE)/i },
    { name: "legacy botanical forest #2D4B3A / #20372A / #1A2E23", regex: /#(?:2D4B3A|20372A|1A2E23|4A5D4D|445642)/i },
    { name: "legacy maroon/ember #7B1928 / #9A3422 / #7D2A1B", regex: /#(?:7B1928|9A3422|7D2A1B|C79672)/i },
    { name: "legacy slate #070b14 / #0f172a / #1e293b / #334155", regex: /#(?:070b14|0f172a|1e293b|334155|94a3b8)/i },
    { name: "slate-* utility classes", regex: /\b(?:text|bg|border|from|via|to|ring)-slate-\d+/ },
    { name: "zinc-* utility classes", regex: /\b(?:text|bg|border|from|via|to)-zinc-\d+/ },
    {
      name: "off-palette Tailwind color classes (blue/emerald/purple/indigo/cyan/amber/rose/gray/neutral/red/green)",
      regex: /\b(?:text|bg|border|from|via|to|ring)-(?:blue|emerald|purple|indigo|cyan|amber|rose|gray|neutral|red|green)-\d+/,
    },
  ];

  const failures = [];
  for (const check of forbiddenLiterals) {
    const hits = scanPattern(wave1FrozenFiles, check.regex);
    if (hits.length > 0) {
      failures.push(`[${check.name}]\n  ${hits.join("\n  ")}`);
    }
  }

  assert.equal(failures.length, 0, `Legacy palette regressions found in Wave 1 files:\n${failures.join("\n\n")}`);
});

test("2. Haven Glass blur budget, input contrast, and no SuppSync Member / @member placeholders in Wave 1 files", () => {
  const globalsCss = fs.readFileSync(path.join(SRC_APP, "globals.css"), "utf8");
  const havenCss = fs.readFileSync(path.join(SRC_APP, "haven.css"), "utf8");

  assert.match(globalsCss, /--input:\s*rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0\.28\s*\)/);
  assert.match(havenCss, /\.hv-glass\.hv-strong/);

  const placeholderHits = scanPattern(wave1FrozenFiles, /SuppSync Member|@member/);
  assert.equal(placeholderHits.length, 0, `Placeholder strings found:\n${placeholderHits.join("\n")}`);

  // UI inner cards must not apply backdrop-blur
  const uiCardFiles = [
    path.join(SRC_COMPONENTS, "ui", "card.tsx"),
    path.join(SRC_COMPONENTS, "ui", "section-card.tsx"),
    path.join(SRC_COMPONENTS, "ui", "stat-tile.tsx"),
    path.join(SRC_COMPONENTS, "ui", "empty-state.tsx"),
  ];
  const innerBlurHits = scanPattern(uiCardFiles, /backdrop-blur/);
  assert.equal(innerBlurHits.length, 0, `Inner cards must not blur:\n${innerBlurHits.join("\n")}`);
});

test("3. Structural invariants: retired nav files deleted, fictional routes absent, NavRail mobile 5-item cap", () => {
  for (const retired of [
    "src/components/layout/sidebar.tsx",
    "src/components/layout/bottom-nav.tsx",
    "src/components/layout/mobile-top-bar.tsx",
    "src/components/day-dial/day-dial-3d.tsx",
    "src/components/day-dial/day-dial-svg.tsx",
  ]) {
    assert.equal(fs.existsSync(path.join(ROOT, retired)), false, `${retired} should be deleted`);
  }

  for (const fictional of ["plan", "goal", "boost"]) {
    assert.equal(fs.existsSync(path.join(SRC_APP, fictional)), false, `Fictional route ${fictional} exists`);
  }

  const appNavRail = fs.readFileSync(path.join(SRC_COMPONENTS, "haven", "app-nav-rail.tsx"), "utf8");
  const mobileTrueMatches = appNavRail.match(/mobile:\s*true/g) ?? [];
  // 4 mobile: true route links + 1 Account Avatar menu button = 5 items on mobile
  assert.equal(mobileTrueMatches.length, 4, "Mobile NavRail must have 4 route items + 1 account avatar button (5 total)");
});
