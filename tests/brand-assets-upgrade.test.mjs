/**
 * Acceptance & regression tests for the SuppSync visual brand & ambient background upgrade (R1-R4).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "src");
const PUBLIC_ASSETS = path.join(ROOT, "public", "assets");

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPngMetadata(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length >= 26, `${path.basename(filePath)} is too small to be a valid PNG`);
  assert.ok(
    buf.subarray(0, 8).equals(PNG_SIGNATURE),
    `${path.basename(filePath)} must have a valid PNG signature`
  );
  const ihdrTag = buf.subarray(12, 16).toString("ascii");
  assert.equal(ihdrTag, "IHDR", `${path.basename(filePath)} must start with an IHDR chunk`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25],
  };
}

function walkFiles(dir, exts = [".ts", ".tsx", ".css", ".js", ".jsx", ".mjs"]) {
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

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("R1: all 7 brand & background PNG assets exist with exact dimensions and RGBA alpha on logos", () => {
  const expectedAssets = [
    { name: "suppsync-logo-stacked.png", width: 2000, height: 2000, requireRgba: true },
    { name: "suppsync-logo-horizontal.png", width: 2000, height: 500, requireRgba: true },
    { name: "suppsync-app-icon.png", width: 2000, height: 2000, requireRgba: false },
    { name: "suppsync-bg-mobile.png", width: 1125, height: 2000, requireRgba: false },
    { name: "suppsync-bg-tablet-portrait.png", width: 1500, height: 2000, requireRgba: false },
    { name: "suppsync-bg-tablet-landscape.png", width: 2000, height: 1500, requireRgba: false },
    { name: "suppsync-bg-desktop.png", width: 2000, height: 1125, requireRgba: false },
  ];

  for (const asset of expectedAssets) {
    const assetPath = path.join(PUBLIC_ASSETS, asset.name);
    assert.equal(fs.existsSync(assetPath), true, `Missing asset: public/assets/${asset.name}`);
    const meta = readPngMetadata(assetPath);
    assert.equal(meta.width, asset.width, `${asset.name} width mismatch`);
    assert.equal(meta.height, asset.height, `${asset.name} height mismatch`);
    if (asset.requireRgba) {
      assert.equal(meta.colorType, 6, `${asset.name} must use RGBA color type (6)`);
    }
  }
});

test("R3/R4: legacy room.webp remains on disk while src/ removes all legacy wallpaper & glossy SVG references and icon.tsx", () => {
  assert.equal(
    fs.existsSync(path.join(ROOT, "public", "haven", "room.webp")),
    true,
    "public/haven/room.webp must remain on disk"
  );
  assert.equal(
    fs.existsSync(path.join(SRC, "app", "icon.tsx")),
    false,
    "src/app/icon.tsx must be deleted"
  );

  const forbiddenRefs = [
    /room\.webp/i,
    /\bhv-room\b/,
    /\broomImage\b/,
    /\bLogoGraphic\b/,
    /suppsync-mint/i,
  ];

  const srcFiles = walkFiles(SRC);
  const hits = [];
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenRefs) {
      if (pattern.test(content)) {
        hits.push(`${path.relative(ROOT, file).replaceAll("\\", "/")} matched ${pattern}`);
      }
    }
  }

  assert.equal(hits.length, 0, `Forbidden legacy references found in src/:\n${hits.join("\n")}`);
});

test("R2: globals.css defines all R2 tokens in the first :root block, ambient bg-layer rules, and avoids background-attachment: fixed", () => {
  const globalsCss = readRepoFile("src/app/globals.css");
  const rootMatch = globalsCss.match(/:root\s*\{([\s\S]*?)\}/);
  assert.ok(rootMatch, "Could not find first :root block in src/app/globals.css");

  const tokens = {};
  const propRegex = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g;
  let match;
  while ((match = propRegex.exec(rootMatch[1])) !== null) {
    tokens[match[1]] = match[2].replace(/\s+/g, " ").trim();
  }

  const expectedTokens = {
    "--bg-ivory-linen": "#ECE6DC",
    "--bg-oatmeal": "#DDD2C0",
    "--sage-mist": "#C5CFB9",
    "--sage-light": "#B1BFA6",
    "--sage-mid": "#9AA98E",
    "--sage-brand": "#7E9172",
    "--sage-deep": "#637558",
    "--accent-oak-light": "#D5BC99",
    "--accent-oak": "#BA986F",
    "--accent-sand": "#D0BA99",
    "--text-oak-deep": "#5C4630",
    "--glass-nav-bg": "rgba(142, 128, 108, 0.52)",
    "--glass-card-bg": "linear-gradient(160deg, rgba(160, 145, 130, 0.58), rgba(138, 132, 118, 0.52))",
    "--glass-border": "rgba(255, 255, 255, 0.36)",
    "--glass-ring-sage": "rgba(126, 145, 114, 0.60)",
  };

  for (const [token, value] of Object.entries(expectedTokens)) {
    assert.equal(
      tokens[token]?.toLowerCase(),
      value.toLowerCase(),
      `Missing or mismatched token ${token} in first :root block of src/app/globals.css`
    );
  }

  const bgLayerMatch = globalsCss.match(/\.suppsync-bg-layer\s*\{([\s\S]*?)\}/);
  assert.ok(bgLayerMatch, "globals.css must define .suppsync-bg-layer");
  assert.match(bgLayerMatch[1], /position:\s*fixed/);
  assert.match(bgLayerMatch[1], /z-index:\s*-1/);
  assert.match(bgLayerMatch[1], /pointer-events:\s*none/);
  assert.match(bgLayerMatch[1], /overflow:\s*hidden/);

  const bgImgMatch = globalsCss.match(/\.suppsync-bg-layer\s+picture\s*,\s*\.suppsync-bg-img\s*\{([\s\S]*?)\}/);
  assert.ok(bgImgMatch, "globals.css must define .suppsync-bg-layer picture, .suppsync-bg-img");
  assert.match(bgImgMatch[1], /object-fit:\s*cover/);
  assert.match(bgImgMatch[1], /transform:\s*scale\(\s*1\.06\s*\)/);

  const cssFiles = walkFiles(SRC, [".css"]);
  for (const file of cssFiles) {
    const content = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(
      content,
      /background-attachment\s*:\s*fixed/i,
      `${path.relative(ROOT, file)} must not use background-attachment: fixed`
    );
  }
});

test("R2: haven.css removes .hv-room and isolates .hv-app with transparent background", () => {
  const havenCss = readRepoFile("src/app/haven.css");
  assert.doesNotMatch(havenCss, /\.hv-room\b/, "haven.css must not define .hv-room");

  const hvAppMatch = havenCss.match(/\.hv-app\s*\{([\s\S]*?)\}/);
  assert.ok(hvAppMatch, "haven.css must define .hv-app");
  assert.match(hvAppMatch[1], /isolation:\s*isolate/);
  assert.match(hvAppMatch[1], /background:\s*transparent/);
});

test("R2: haven-shell.tsx renders responsive <picture> background layer with 4 viewport queries", () => {
  const havenShell = readRepoFile("src/components/haven/haven-shell.tsx");

  assert.match(havenShell, /className=["']suppsync-bg-layer["']/);
  assert.match(havenShell, /<picture>/);
  assert.match(
    havenShell,
    /media=["']\(min-aspect-ratio:\s*3\/2\)["'][\s\S]*?srcSet=["']\/assets\/suppsync-bg-desktop\.png["']/
  );
  assert.match(
    havenShell,
    /media=["']\(min-width:\s*640px\)\s+and\s+\(orientation:\s*landscape\)["'][\s\S]*?srcSet=["']\/assets\/suppsync-bg-tablet-landscape\.png["']/
  );
  assert.match(
    havenShell,
    /media=["']\(min-width:\s*640px\)\s+and\s+\(orientation:\s*portrait\)["'][\s\S]*?srcSet=["']\/assets\/suppsync-bg-tablet-portrait\.png["']/
  );
  assert.match(
    havenShell,
    /<img[\s\S]*?src=["']\/assets\/suppsync-bg-mobile\.png["'][\s\S]*?className=["']suppsync-bg-img["']/
  );
});

test("R3/R4: metadata, manifest, header/auth logo slots use new /assets/ PNGs and dashboard background does not float logos", () => {
  const layoutTsx = readRepoFile("src/app/layout.tsx");
  assert.match(layoutTsx, /\/assets\/suppsync-app-icon\.png/);
  assert.match(layoutTsx, /manifest:\s*["']\/manifest\.webmanifest["']/);

  const manifestPath = path.join(SRC, "app", "manifest.ts");
  assert.equal(fs.existsSync(manifestPath), true, "src/app/manifest.ts must exist");
  const manifestTs = readRepoFile("src/app/manifest.ts");
  assert.match(manifestTs, /export\s+default\s+function\s+manifest\b/);
  assert.match(manifestTs, /\/assets\/suppsync-app-icon\.png/);
  assert.match(manifestTs, /background_color:\s*["']#ECE6DC["']/i);
  assert.match(manifestTs, /theme_color:\s*["']#7E9172["']/i);
  assert.match(manifestTs, /type:\s*["']image\/png["']/);

  const logoTsx = readRepoFile("src/components/ui/logo.tsx");
  assert.doesNotMatch(logoTsx, /<svg\b/i, "logo.tsx must not contain legacy SVG markup");
  assert.match(logoTsx, /export\s+(?:function|const)\s+LogoHorizontal\b/);
  assert.match(logoTsx, /export\s+(?:function|const)\s+LogoStacked\b/);
  assert.match(logoTsx, /\/assets\/suppsync-logo-horizontal\.png/);
  assert.match(logoTsx, /\/assets\/suppsync-logo-stacked\.png/);

  const publicHeader = readRepoFile("src/components/layout/public-header.tsx");
  assert.match(publicHeader, /<LogoHorizontal\b/);
  assert.doesNotMatch(publicHeader, /<LogoStacked\b/);

  const loginPage = readRepoFile("src/app/login/page.tsx");
  assert.match(loginPage, /<LogoStacked\b/);
  assert.doesNotMatch(loginPage, /<LogoFull\b/);
  assert.doesNotMatch(loginPage, /<LogoHorizontal\b/);

  const registerPage = readRepoFile("src/app/register/page.tsx");
  assert.match(registerPage, /<LogoStacked\b/);
  assert.doesNotMatch(registerPage, /<LogoFull\b/);
  assert.doesNotMatch(registerPage, /<LogoHorizontal\b/);

  // Ensure dashboard & shell background layers do not float duplicate brand logos
  const noFloatingLogoFiles = [
    path.join(SRC, "components", "haven", "haven-shell.tsx"),
    path.join(SRC, "components", "layout", "authenticated-shell.tsx"),
    ...walkFiles(path.join(SRC, "app", "dashboard")),
  ];
  for (const file of noFloatingLogoFiles) {
    const content = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(
      content,
      /suppsync-logo-(?:stacked|horizontal)\.png|<Logo(?:Stacked|Horizontal|Full)\b/,
      `${path.relative(ROOT, file)} must not float duplicate logos in dashboard/shell background`
    );
  }
});
