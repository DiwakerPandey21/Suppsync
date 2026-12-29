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

const appAndComponentFiles = [
  ...walkFiles(SRC_APP),
  ...walkFiles(SRC_COMPONENTS),
];
const uiPrimitiveFiles = walkFiles(path.join(SRC_COMPONENTS, "ui"));

test("1. No legacy dark theme or off-palette hex/Tailwind regressions in src/app and src/components", () => {
  const forbiddenLiterals = [
    { name: 'className="dark"', regex: /className\s*=\s*["']dark["']/ },
    { name: "bg-[#070b14] / #070b14", regex: /#070b14/i },
    { name: "bg-[#0f172a] / #0f172a", regex: /#0f172a/i },
    { name: "#1e293b / #334155 / #94a3b8", regex: /#(?:1e293b|334155|94a3b8)/i },
    { name: "legacy blue #3b82f6", regex: /#3b82f6/i },
    { name: "legacy green #22C55E", regex: /#22c55e/i },
    { name: "color-scheme:dark", regex: /color-scheme\s*:\s*dark/i },
    { name: "slate-* utility classes", regex: /\b(?:text|bg|border|from|via|to|ring)-slate-\d+/ },
    { name: "bg-zinc-9* or text-zinc-400 or zinc-* classes", regex: /\b(?:text|bg|border|from|via|to)-zinc-\d+/ },
    {
      name: "off-palette Tailwind color classes (blue/emerald/purple/indigo/cyan/amber/rose/gray/neutral/red/green)",
      regex: /\b(?:text|bg|border|from|via|to|ring)-(?:blue|emerald|purple|indigo|cyan|amber|rose|gray|neutral|red|green)-\d+/,
    },
  ];

  const failures = [];
  for (const check of forbiddenLiterals) {
    const hits = scanPattern(appAndComponentFiles, check.regex);
    if (hits.length > 0) {
      failures.push(`[${check.name}]\n  ${hits.join("\n  ")}`);
    }
  }

  // Match Tailwind dark: utility prefixes inside className strings/templates (excluding JS object keys like `dark: '#2D4B3A'`)
  const darkPrefixHits = scanPattern(appAndComponentFiles, /\bdark:[a-zA-Z0-9-[\]/#]+/, {
    filterLine: (line) => !/color\s*:\s*\{\s*dark\s*:/.test(line),
  });
  if (darkPrefixHits.length > 0) {
    failures.push(`[dark: utility classes]\n  ${darkPrefixHits.join("\n  ")}`);
  }

  const uiDarkHits = scanPattern(uiPrimitiveFiles, /\bdark:[a-zA-Z0-9-[\]/#]+|#070b14|#0f172a/i);
  assert.equal(uiDarkHits.length, 0, `UI primitives contain dark utilities:\n${uiDarkHits.join("\n")}`);
  assert.equal(failures.length, 0, `Legacy dark/off-palette regressions found:\n${failures.join("\n\n")}`);
});

test("2. WCAG 2.1 contrast hazards: light-on-light, destructive on light, low-opacity text/cards, CoralDeep/Ember small text, Blush on GlacierTeal/DeepEmber, low-contrast input borders", () => {
  const failures = [];

  // 2a. Cream (#F6F1E5 / cream) or White (#FFFFFF / white) paired on the same line with light backgrounds or Blush/Coral
  const lightBgPattern =
    /\b(?:bg-\[#(?:E7BCAD|E6623D|F8ECE1|FBF5EE|E5F9FC|F3DDD4|FFFFFF)\]|bg-(?:card|background|secondary|muted|accent|white|vexa-cream|vexa-soft-cream|vexa-blush|vexa-glacier|vexa-coral)|from-\[#(?:E7BCAD|E6623D|F8ECE1|FBF5EE|E5F9FC|F3DDD4)\]|glass-panel)\b/i;
  const lightTextPattern = /\b(?:text-\[#(?:F8ECE1|FBF5EE|E5F9FC|E7BCAD|FFFFFF)\]|text-white|text-primary-foreground|text-vexa-cream|text-vexa-glacier)\b/i;

  const sameLineLightOnLight = scanPattern(appAndComponentFiles, lightTextPattern, {
    filterLine: (line) => {
      if (!lightBgPattern.test(line)) return false;
      const stripped = line
        .replace(/hover:[^\s"'`]+/g, "")
        .replace(/selection:[^\s"'`]+/g, "")
        .replace(/focus-visible:[^\s"'`]+/g, "");
      return lightBgPattern.test(stripped) && lightTextPattern.test(stripped);
    },
  });
  if (sameLineLightOnLight.length > 0) {
    failures.push(`[Light text on light/Blush/Coral background]\n  ${sameLineLightOnLight.join("\n  ")}`);
  }

  // 2b. Cream (#F6F1E5) over Ember (#9A3422) fails 4.5:1 for small text (4.46:1)
  const creamOnEmber = scanPattern(appAndComponentFiles, /bg-\[#9A3422\]/i, {
    filterLine: (line) => /text-\[#F6F1E5\]|text-primary-foreground|text-vexa-cream/i.test(line),
  });
  if (creamOnEmber.length > 0) {
    failures.push(`[Cream text over Ember #9A3422 (4.46:1 < 4.5:1 AA)]\n  ${creamOnEmber.join("\n  ")}`);
  }

  // 2c. text-destructive (not text-destructive-text) or destructive/90 on light backgrounds
  const textDestructiveHits = scanPattern(appAndComponentFiles, /\btext-destructive(?!-text|-foreground)\b|\bdestructive\/90\b/);
  if (textDestructiveHits.length > 0) {
    failures.push(`[text-destructive (#9A3422 = 4.46:1 on Cream) or destructive/90 hazard]\n  ${textDestructiveHits.join("\n  ")}`);
  }

  // 2d. Low-opacity text (/10../60 on dark ink) on light surfaces
  const lowOpacityText = scanPattern(
    appAndComponentFiles,
    /\btext-(?:\[#(?:7B1928|3D0B13|54101B|8B313C|A82117|1B6B78|000000)\]|foreground|muted-foreground|card-foreground|vexa-wine|vexa-muted-wine|black)\/(?:10|15|20|25|30|35|40|45|50|55|60)\b/i
  );
  if (lowOpacityText.length > 0) {
    failures.push(`[Low-opacity dark text on light surface]\n  ${lowOpacityText.join("\n  ")}`);
  }

  // 2e. Non-disabled opacity-[10-80] on cards/sections containing body text (drops #4A5D4D/#2D4B3A text below 4.5:1 AA)
  const dimmedContentOpacity = scanPattern(
    appAndComponentFiles,
    /\bopacity-(?:[1-7]\d|80)\b/,
    {
      filterLine: (line) =>
        !/(?:disabled:|hover:|group-hover:|data-\[disabled\]:|animate-|pointer-events-none)/.test(line),
    }
  );
  if (dimmedContentOpacity.length > 0) {
    failures.push(`[Container opacity-[10-80] dims body text below WCAG 4.5:1 AA]\n  ${dimmedContentOpacity.join("\n  ")}`);
  }

  // 2f. Small text using CoralDeep #925C37 (4.32:1 on SoftCream, 4.02:1 on Cream), Ember #9A3422 (4.46:1 on Cream), or Coral #C79672 (2.93:1 on Cream)
  // Allow icons (<Icon / <Flame / <Sparkles / <Loader2 / <Sun / <Layers / <Battery / <Trophy / { id: ... icon: ... }) and large bold headings (text-2xl/3xl/4xl)
  const smallTextLowContrastAccent = scanPattern(
    appAndComponentFiles,
    /text-\[#(?:C84B28|CF2D20|E6623D)\]/i,
    {
      filterLine: (line, lines, idx) => {
        if (/text-(?:2xl|3xl|4xl|5xl)/.test(line)) return false;
        // Skip icon components and data-viz/accent swatch definitions
        if (/<(?:Flame|Sparkles|Loader2|Sun|Layers|Battery|Trophy|Activity|Zap|Heart|Moon|Brain|Droplets|Utensils|Dumbbell|Star)\b/.test(line)) return false;
        if (/\b(?:icon|color)\s*:/.test(line)) return false;
        if (/\b(?:w-\d|h-\d|size-\d)/.test(line) && !/<(?:span|p|a|label|h[1-6]|div)\b/.test(line)) {
          // e.g., button/icon wrapper like `<button className={isFav ? 'text-[#925C37]' : ...}>` wrapping only <Star />
          const nextLine = lines[idx + 1] || "";
          const nextTwo = `${nextLine} ${lines[idx + 2] || ""}`;
          if (/<(?:Star|Flame|Sparkles|Loader2|Trophy|Icon)\b/.test(nextTwo) && !/[A-Za-z]{2,}<\/button>/.test(nextTwo)) {
            return false;
          }
        }
        // Explicitly check lines that render text elements or text-xs/text-sm labels
        const prevLine = lines[idx - 1] || "";
        const snippet = `${prevLine} ${line}`;
        return /<(?:span|p|label|a|h[1-6]|button)\b/.test(snippet) && !/<Star\b/.test(lines[idx + 1] || "");
      },
    }
  );
  if (smallTextLowContrastAccent.length > 0) {
    failures.push(`[CoralDeep #925C37 / Ember #9A3422 / Coral #C79672 used on small text (< 4.5:1 AA)]\n  ${smallTextLowContrastAccent.join("\n  ")}`);
  }

  // 2g. Blush #D5DFCE text inside gradient containers with GlacierTeal #445642 (3.52:1) or DeepEmber #7D2A1B (4.21:1) worst-case stops
  const profilePage = fs.readFileSync(path.join(SRC_APP, "profile", "page.tsx"), "utf8");
  const wrappedBlockMatch = profilePage.match(/wrappedTemplate === 'GlacierTeal'[\s\S]{0,3000}?text-\[#D5DFCE\]/);
  if (wrappedBlockMatch) {
    failures.push("[src/app/profile/page.tsx: Blush text-[#D5DFCE] inside Story Preview with GlacierTeal #445642 (3.52:1) / DeepEmber #7D2A1B (4.21:1) gradient stops]");
  }

  // 2h. Low-contrast input/select/textarea borders (< 3.0:1 WCAG 1.4.11)
  const lowContrastInputBorders = scanPattern(
    appAndComponentFiles,
    /<(?:input|select|textarea)\b[^>]*border-(?:border|\[#2D4B3A\]\/(?:10|15|20|25|30))\b/i
  );
  if (lowContrastInputBorders.length > 0) {
    failures.push(`[Low-contrast border on native form control (< 3.0:1 WCAG 1.4.11)]\n  ${lowContrastInputBorders.join("\n  ")}`);
  }

  // 2i. globals.css --input token must satisfy >= 3:1 WCAG 1.4.11 border contrast
  const globalsCss = fs.readFileSync(path.join(SRC_APP, "globals.css"), "utf8");
  assert.match(
    globalsCss,
    /--input:\s*(?:rgba\(\s*45\s*,\s*75\s*,\s*58\s*,\s*0\.(?:6[2-9]|[7-9]\d)|#825130|#5A6E57|#2D4B3A)/i,
    "globals.css --input must satisfy >= 3:1 WCAG 1.4.11 border contrast"
  );

  assert.equal(failures.length, 0, `WCAG 2.1 contrast hazards found:\n${failures.join("\n\n")}`);
});

test("3. Layout, responsive overflow, and anomaly regressions across src/app and src/components", () => {
  const failures = [];

  // 3a. discover/layout.tsx & research/[name]/layout.tsx must NOT crush pages with max-w-md
  for (const layoutRel of ["src/app/discover/layout.tsx", "src/app/research/[name]/layout.tsx"]) {
    const content = fs.readFileSync(path.join(ROOT, layoutRel), "utf8");
    if (/\bmax-w-md\b/.test(content)) {
      failures.push(`${layoutRel} still contains max-w-md`);
    }
  }

  // 3b. routine/layout.tsx & chat/page.tsx must NOT use h-screen overflow-hidden without BottomNav clearance
  const routineLayout = fs.readFileSync(path.join(ROOT, "src/app/routine/layout.tsx"), "utf8");
  if (/h-screen\s+overflow-hidden|overflow-hidden\s+h-screen/.test(routineLayout)) {
    failures.push("src/app/routine/layout.tsx still has h-screen overflow-hidden");
  }

  const chatLayout = fs.readFileSync(path.join(ROOT, "src/app/chat/layout.tsx"), "utf8");
  const chatPage = fs.readFileSync(path.join(ROOT, "src/app/chat/page.tsx"), "utf8");
  if (/h-screen\s+overflow-hidden/.test(chatPage)) {
    failures.push("src/app/chat/page.tsx still has h-screen overflow-hidden (collides with BottomNav)");
  }
  if (!/(pb-24|pb-28|pb-20|calc\(100dvh-)/.test(`${chatLayout}\n${chatPage}`)) {
    failures.push("src/app/chat/layout.tsx + page.tsx lack BottomNav clearance (pb-24 / calc(100dvh-...))");
  }

  // 3c. inset-x-4 + w-full modal overflow anywhere
  const insetWFullHits = scanPattern(appAndComponentFiles, /inset-x-4[^"'`]*\bw-full\b|\bw-full[^"'`]*\binset-x-4\b/);
  if (insetWFullHits.length > 0) {
    failures.push(`[inset-x-4 + w-full overflow]\n  ${insetWFullHits.join("\n  ")}`);
  }

  // 3d. profile/page.tsx fixed bottom-24 collision
  const profilePage = fs.readFileSync(path.join(ROOT, "src/app/profile/page.tsx"), "utf8");
  if (/fixed\s+[^"'`]*bottom-24/.test(profilePage)) {
    failures.push("src/app/profile/page.tsx still has fixed bottom-24 colliding with BottomNav");
  }

  // 3e. settings/page.tsx fixed top-6 right-6 overlap
  const settingsPage = fs.readFileSync(path.join(ROOT, "src/app/settings/page.tsx"), "utf8");
  if (/fixed\s+[^"'`]*top-6\s+right-6/.test(settingsPage)) {
    failures.push("src/app/settings/page.tsx still has fixed top-6 right-6 overlapping mobile header");
  }

  // 3f. Recharts ResponsiveContainer non-zero minWidth
  const rechartsHits = scanPattern(appAndComponentFiles, /<ResponsiveContainer[^>]*minWidth=\{[1-9]\d*\}/);
  if (rechartsHits.length > 0) {
    failures.push(`[Recharts ResponsiveContainer with non-zero minWidth]\n  ${rechartsHits.join("\n  ")}`);
  }

  // 3g. Absence of fictional /plan, /goal, /boost routes and links
  for (const fictional of ["plan", "goal", "boost"]) {
    const dirPath = path.join(SRC_APP, fictional);
    if (fs.existsSync(dirPath)) {
      failures.push(`Fictional route directory exists: src/app/${fictional}`);
    }
  }
  const fictionalLinks = scanPattern(appAndComponentFiles, /href\s*=\s*["']\/(?:plan|goal|boost)(?:\/|["'])/);
  if (fictionalLinks.length > 0) {
    failures.push(`[Links to fictional /plan, /goal, or /boost routes]\n  ${fictionalLinks.join("\n  ")}`);
  }

  // 3h. Legacy library/page.tsx anomalies (html2canvas-pro, share-card-bg.png, style DOM mutation)
  const libraryPage = fs.readFileSync(path.join(ROOT, "src/app/library/page.tsx"), "utf8");
  if (/html2canvas-pro|share-card-bg\.png|querySelectorAll\(\s*['"]style['"]\s*\)/.test(libraryPage)) {
    failures.push("src/app/library/page.tsx still references html2canvas-pro / share-card-bg.png / style DOM mutation");
  }

  // 3i. watch/layout.tsx dark bezel check
  const watchLayout = fs.readFileSync(path.join(ROOT, "src/app/watch/layout.tsx"), "utf8");
  if (/\bbg-black\b/.test(watchLayout)) {
    failures.push("src/app/watch/layout.tsx still uses bg-black");
  }

  assert.equal(failures.length, 0, `Layout/anomaly regressions found:\n${failures.join("\n\n")}`);
});
