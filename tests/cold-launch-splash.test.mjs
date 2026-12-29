import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPLASH_PATH = path.join(
  ROOT,
  "src",
  "components",
  "layout",
  "cold-launch-splash.tsx"
);
const require = createRequire(import.meta.url);

function loadSplashWithFakeReact({ reducedMotion = false } = {}) {
  const source = fs.readFileSync(SPLASH_PATH, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;

  let nextTimerId = 1;
  let now = 0;
  const timers = new Map();

  const fakeWindow = {
    setTimeout(fn, delay = 0) {
      const id = nextTimerId++;
      timers.set(id, { id, fn, runAt: now + delay });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    matchMedia(query) {
      return {
        matches:
          query === "(prefers-reduced-motion: reduce)" ? reducedMotion : false,
        media: query,
      };
    },
  };

  function advanceTimersBy(ms) {
    const target = now + ms;
    while (true) {
      const due = [...timers.values()]
        .filter((t) => t.runAt <= target)
        .sort((a, b) => a.runAt - b.runAt || a.id - b.id);
      if (due.length === 0) break;
      const next = due[0];
      timers.delete(next.id);
      now = next.runAt;
      next.fn();
    }
    now = target;
  }

  let states = [];
  let hookIndex = 0;
  let pendingEffect = null;
  let activeCleanup = null;

  const fakeReact = {
    useState(initial) {
      const idx = hookIndex++;
      if (!(idx in states)) {
        states[idx] = typeof initial === "function" ? initial() : initial;
      }
      const setState = (updater) => {
        states[idx] =
          typeof updater === "function" ? updater(states[idx]) : updater;
      };
      return [states[idx], setState];
    },
    useEffect(effect) {
      pendingEffect = effect;
    },
  };

  const moduleObj = { exports: {} };
  const jsxRuntime = require("react/jsx-runtime");
  const customRequire = (id) => {
    if (id === "react") return fakeReact;
    if (id === "react/jsx-runtime") return jsxRuntime;
    return require(id);
  };

  vm.runInNewContext(
    transpiled,
    {
      module: moduleObj,
      exports: moduleObj.exports,
      require: customRequire,
      window: fakeWindow,
    },
    { filename: SPLASH_PATH }
  );

  const { ColdLaunchSplash } = moduleObj.exports;

  function renderInstance(props = {}) {
    hookIndex = 0;
    pendingEffect = null;
    return ColdLaunchSplash(props);
  }

  function flushEffect() {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    if (pendingEffect) {
      const cleanup = pendingEffect();
      activeCleanup = typeof cleanup === "function" ? cleanup : null;
      pendingEffect = null;
    }
  }

  function resetInstanceState() {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    states = [];
    hookIndex = 0;
    pendingEffect = null;
  }

  return {
    ColdLaunchSplash,
    renderInstance,
    flushEffect,
    resetInstanceState,
    advanceTimersBy,
    activeTimerCount: () => timers.size,
  };
}

test("1. ColdLaunchSplash source enforces cold-load-only, StrictMode-safe timing, accessibility, and palette rules", () => {
  const src = fs.readFileSync(SPLASH_PATH, "utf8");

  assert.match(src, /^['"]use client['"];/m);
  assert.match(src, /export\s+function\s+ColdLaunchSplash\b/);
  assert.match(src, /let\s+hasShownColdSplash\s*=\s*false/);
  assert.match(src, /\/assets\/suppsync-logo-stacked\.png/);
  assert.match(src, /role=["']status["']/);
  assert.match(src, /aria-label=["']Loading SuppSync["']/);
  assert.match(src, /pointer-events-none/);
  assert.match(src, /prefers-reduced-motion:\s*reduce/);

  // Ensure hasShownColdSplash = true is only inside a setTimeout callback, never synchronously in useEffect.
  const effectStart = src.indexOf("useEffect(");
  assert.ok(effectStart !== -1, "ColdLaunchSplash must use useEffect");
  const firstTimerIdx = src.indexOf("setTimeout(", effectStart);
  const firstFlipIdx = src.indexOf("hasShownColdSplash = true", effectStart);
  assert.ok(firstTimerIdx !== -1 && firstFlipIdx > firstTimerIdx);

  // Zero off-palette Tailwind utilities or legacy hexes
  assert.doesNotMatch(
    src,
    /\b(?:text|bg|border|from|via|to|ring)-(?:slate|zinc|gray|neutral|blue|emerald|purple|indigo|cyan|amber|rose|red|green)-\d+/
  );
  assert.doesNotMatch(
    src,
    /#(?:F6F1E5|FCF9F2|EFE2D6|E4EBE0|D5DFCE|2D4B3A|20372A|1A2E23|4A5D4D|445642|7B1928|9A3422|7D2A1B|C79672|070b14|0f172a|1e293b|334155|94a3b8)/i
  );
});

test("2. ColdLaunchSplash renders valid SSR markup with logo and status accessibility attributes", () => {
  const ReactDOMServer = require("react-dom/server");
  const React = require("react");
  const source = fs.readFileSync(SPLASH_PATH, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;

  const moduleObj = { exports: {} };
  vm.runInNewContext(
    transpiled,
    {
      module: moduleObj,
      exports: moduleObj.exports,
      require,
    },
    { filename: SPLASH_PATH }
  );

  const html = ReactDOMServer.renderToStaticMarkup(
    React.createElement(moduleObj.exports.ColdLaunchSplash)
  );
  assert.match(html, /role="status"/);
  assert.match(html, /aria-label="Loading SuppSync"/);
  assert.match(html, /src="\/assets\/suppsync-logo-stacked\.png"/);
  assert.match(html, /SuppSync/);
  assert.match(html, /Daily Protocol Sync/);
});

test("3. StrictMode double-effect preserves full 1000ms splash on cold load and prevents re-trigger on navigation", () => {
  const h = loadSplashWithFakeReact({ reducedMotion: false });

  // StrictMode Mount 1
  const vdom1 = h.renderInstance({ durationMs: 1000 });
  assert.ok(vdom1 !== null, "Mount 1 should render splash");
  assert.equal(vdom1.props["data-fading"], "false");
  h.flushEffect();

  // StrictMode Simulated Unmount 1 -> Mount 2 before timers fire
  h.flushEffect();
  const vdom2 = h.renderInstance({ durationMs: 1000 });
  assert.ok(vdom2 !== null, "StrictMode Mount 2 must still show cold splash");
  h.flushEffect();
  assert.equal(h.activeTimerCount(), 2);

  // At 849ms: still holding opaque
  h.advanceTimersBy(849);
  const vdomHold = h.renderInstance({ durationMs: 1000 });
  assert.ok(vdomHold !== null);
  assert.equal(vdomHold.props["data-fading"], "false");

  // At 850ms: fading begins with pointer-events-none
  h.advanceTimersBy(1);
  const vdomFade = h.renderInstance({ durationMs: 1000 });
  assert.ok(vdomFade !== null);
  assert.equal(vdomFade.props["data-fading"], "true");
  assert.match(vdomFade.props.className, /pointer-events-none/);

  // At 1000ms: splash completes, flips module flag, and unmounts
  h.advanceTimersBy(150);
  const vdomDone = h.renderInstance({ durationMs: 1000 });
  assert.equal(vdomDone, null, "Splash should unmount after 1000ms");
  assert.equal(h.activeTimerCount(), 0);

  // Simulate client-side Next.js route navigation (remounting component in same session)
  h.resetInstanceState();
  const vdomNav = h.renderInstance({ durationMs: 1000 });
  assert.equal(
    vdomNav,
    null,
    "Client-side navigation must not re-trigger cold splash"
  );
});

test("4. Reduced motion dismisses cleanly within <= 250ms and prevents re-trigger", () => {
  const h = loadSplashWithFakeReact({ reducedMotion: true });

  const initial = h.renderInstance({ durationMs: 1000 });
  assert.ok(initial !== null);
  h.flushEffect();

  h.advanceTimersBy(150);
  const afterReduced = h.renderInstance({ durationMs: 1000 });
  assert.equal(
    afterReduced,
    null,
    "Reduced motion splash should dismiss within <= 250ms"
  );
  assert.equal(h.activeTimerCount(), 0);

  h.resetInstanceState();
  assert.equal(h.renderInstance({ durationMs: 1000 }), null);
});
