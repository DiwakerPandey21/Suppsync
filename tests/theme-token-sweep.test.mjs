/**
 * Theme Token Sweep Gate:
 * Verifies all routes & components under `src/app/` and `src/components/` use
 * semantic Haven Glass theme tokens for glass-surface text/borders/surfaces
 * so light themes (Morning/Afternoon) and dark themes (Evening/Night) both
 * remain readable without unguarded light-only text, off-palette classes, or
 * inner-card backdrop-blur regressions.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC_APP = path.join(ROOT, "src", "app");
const SRC_COMPONENTS = path.join(ROOT, "src", "components");

function walkTsx(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsx(full));
    } else if (entry.name.endsWith(".tsx")) {
      results.push(full);
    }
  }
  return results;
}

function rel(filePath) {
  return path.relative(ROOT, filePath).replaceAll("\\", "/");
}

const ALL_TSX_FILES = [...walkTsx(SRC_APP), ...walkTsx(SRC_COMPONENTS)];

const SHARE_CARD_FILES = new Set([
  "src/components/profile/share-summary-card.tsx",
  "src/components/library/share-stack-card.tsx",
]);

const DARK_SURFACE_CONTEXT_RE =
  /bg-\[#1b1d19\]|bg-\[#2f453e\]|bg-\[#2c2f29\]|bg-black\/|bg-\[var\(--destructive\)\]/;

function hasDarkSurfaceContext(lines, lineIdx) {
  const start = Math.max(0, lineIdx - 4);
  const windowText = lines.slice(start, lineIdx + 1).join("\n");
  return DARK_SURFACE_CONTEXT_RE.test(windowText);
}

test("1. No unguarded text-white, text-[#e3fbb0], text-[#7ee8d0], text-[#8ef0d6], border-white/*, or dark-only bg-white/[...] on glass surfaces", () => {
  const glassSurfaceDarkOnlyTokens = [
    { name: "unguarded text-white or text-white/*", regex: /\btext-white(?:\/\d+)?\b/ },
    { name: "unguarded text-[#e3fbb0]", regex: /\btext-\[#e3fbb0\]/i },
    { name: "unguarded text-[#7ee8d0]", regex: /\btext-\[#7ee8d0\]/i },
    { name: "unguarded text-[#8ef0d6]", regex: /\btext-\[#8ef0d6\]/i },
    { name: "border-white/*", regex: /\bborder-white\/\d+/ },
    { name: "dark-only bg-white/[...]", regex: /\bbg-white\/\[[^\]]+\]/ },
  ];

  const violations = [];
  for (const file of ALL_TSX_FILES) {
    const fileRel = rel(file);
    if (SHARE_CARD_FILES.has(fileRel)) continue;

    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const check of glassSurfaceDarkOnlyTokens) {
        if (check.regex.test(line)) {
          if (hasDarkSurfaceContext(lines, i)) continue;
          violations.push(`${fileRel}:${i + 1} [${check.name}]: ${line.trim()}`);
        }
        check.regex.lastIndex = 0;
      }
    }
  }

  assert.equal(
    violations.length,
    0,
    `Found unguarded dark-only glass-surface classes:\n${violations.join("\n")}`
  );
});

test("2. Zero off-palette Tailwind utilities or inner-card backdrop-blur regressions across src/app and src/components", () => {
  const offPaletteRe =
    /\b(?:text|bg|border|from|via|to|ring)-(?:slate|zinc|gray|neutral|emerald|amber|blue|red|green|purple|indigo|cyan|rose)-\d+/;

  const offPaletteHits = [];
  for (const file of ALL_TSX_FILES) {
    const fileRel = rel(file);
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (offPaletteRe.test(lines[i])) {
        offPaletteHits.push(`${fileRel}:${i + 1}: ${lines[i].trim()}`);
      }
      offPaletteRe.lastIndex = 0;
    }
  }
  assert.equal(
    offPaletteHits.length,
    0,
    `Off-palette Tailwind utilities found:\n${offPaletteHits.join("\n")}`
  );

  // Inner cards and route views must not introduce backdrop-blur (only shell chrome may blur)
  const allowedBlurFiles = new Set([
    "src/components/haven/haven-controls.tsx",
    "src/components/haven/haven-shell.tsx",
    "src/components/haven/app-nav-rail.tsx",
    "src/components/layout/cold-launch-splash.tsx",
  ]);
  const blurHits = [];
  for (const file of ALL_TSX_FILES) {
    const fileRel = rel(file);
    if (allowedBlurFiles.has(fileRel)) continue;
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (/backdrop-blur/.test(lines[i])) {
        blurHits.push(`${fileRel}:${i + 1}: ${lines[i].trim()}`);
      }
    }
  }
  assert.equal(
    blurHits.length,
    0,
    `Unexpected backdrop-blur outside shell chrome:\n${blurHits.join("\n")}`
  );
});

test("3. Milestone M5 owned files use semantic Haven Glass theme tokens and no unsafe HTML injection", () => {
  const m5OwnedFiles = [
    "src/app/analytics/page.tsx",
    "src/app/bugs/page.tsx",
    "src/app/disclaimer/page.tsx",
    "src/app/discover/page.tsx",
    "src/app/docs/page.tsx",
    "src/app/error.tsx",
    "src/app/features/page.tsx",
    "src/app/goals/page.tsx",
    "src/app/login/page.tsx",
    "src/app/not-found.tsx",
    "src/app/partners/page.tsx",
    "src/app/privacy/page.tsx",
    "src/app/register/page.tsx",
    "src/app/roadmap/page.tsx",
    "src/app/routine/page.tsx",
    "src/app/security/page.tsx",
    "src/app/settings/page.tsx",
    "src/app/social/page.tsx",
    "src/app/terms/page.tsx",
    "src/app/u/[username]/page.tsx",
    "src/app/watch/page.tsx",
    "src/app/workouts/page.tsx",
    "src/components/auth/auth-preview.tsx",
    "src/components/auth/email-otp-form.tsx",
    "src/components/discover/create-protocol-dialog.tsx",
    "src/components/discover/protocol-card.tsx",
    "src/components/labs/biomarker-card.tsx",
    "src/components/labs/biomarker-chart.tsx",
    "src/components/labs/genotype-logger.tsx",
    "src/components/labs/log-biomarker-dialog.tsx",
    "src/components/onboarding/onboarding-flow.tsx",
    "src/components/social/community-challenges.tsx",
    "src/components/social/interactive-feed.tsx",
    "src/components/social/leaderboard.tsx",
    "src/components/social/squads-tab.tsx",
  ];

  const unsafeAttr = ["dangerously", "SetInnerHTML"].join("");

  for (const relPath of m5OwnedFiles) {
    const full = path.join(ROOT, relPath);
    assert.equal(fs.existsSync(full), true, `Missing owned file: ${relPath}`);
    const content = fs.readFileSync(full, "utf8");
    assert.match(
      content,
      /var\(--hv-/,
      `${relPath} must use semantic --hv-* theme tokens`
    );
    assert.equal(
      content.includes(unsafeAttr),
      false,
      `${relPath} must not contain ${unsafeAttr}`
    );
  }
});
