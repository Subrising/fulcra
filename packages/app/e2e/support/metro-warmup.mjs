<<<<<<< HEAD
// Warmup compiles the web bundle before the first test navigates. A cold CI runner builds the
// whole graph here, so the bound is a startup allowance, not a per-test timeout: a shard that
// aborts mid-compile reports no failing test and no compiler error, only a bare TimeoutError.
const LOCAL_TIMEOUT_MS = 120_000;
const CI_TIMEOUT_MS = 300_000;
const HEARTBEAT_MS = 30_000;
const PROGRESS = /(\d+(?:\.\d+)?)%\s*\((\d+)\/(\d+)\)/g;

/**
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {number}
 */
export function warmupTimeoutMs(env = process.env) {
  const override = env.E2E_METRO_WARMUP_TIMEOUT_MS;
  if (override !== undefined && override !== "") {
    const parsed = Number(override);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new Error(
        `E2E_METRO_WARMUP_TIMEOUT_MS must be a positive integer of milliseconds, got ${override}`,
      );
    }
    return parsed;
  }
  // A cold Metro graph measured ~238s on this project, so the local 120s allowance aborts CI
  // part-way through compilation. 300s clears that profile with headroom and stays far inside
  // the job budget: the Playwright shards set no timeout-minutes and the config sets no
  // globalTimeout, so the only outer deadline is the 360 minute GitHub default.
  return env.CI ? CI_TIMEOUT_MS : LOCAL_TIMEOUT_MS;
}

/**
 * @param {string | undefined} output
 * @returns {string | null}
 */
export function lastMetroProgress(output) {
  if (!output) return null;
  const matches = [...output.matchAll(PROGRESS)];
  const last = matches.at(-1);
  return last ? `${last[1]}% (${last[2]}/${last[3]})` : null;
=======
// A cold CI runner transforms the whole web bundle (≈ 6,200 modules) on this request: 70–120 s
// on GitHub's runners. The limit only catches a Metro that stopped making progress.
export const COLD_BUNDLE_TIMEOUT_MS = 300_000;

// Inline requires put the file pane, the terminal pane and other heavy screens in lazy chunks that
// Metro transforms on first request (6-22 s on a CI runner). The entry bundle lists every chunk URL,
// so warming them here keeps that cost out of the first test that opens each screen.
const LAZY_CHUNK_URL = /"(\/[^"]*\.bundle\?[^"]*modulesOnly=true&runModule=false)"/g;

/** @param {URL} url */
async function fetchWarm(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(COLD_BUNDLE_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`Metro bundle warmup failed for ${url.pathname}: HTTP ${response.status}`);
  }
  return response.text();
>>>>>>> refs/remotes/upstream/tags/v0.21.5
}

/**
 * @param {number} port
<<<<<<< HEAD
 * @param {{
 *   timeoutMs?: number,
 *   getRecentOutput?: () => string,
 *   log?: (line: string) => void,
 *   heartbeatMs?: number,
 * }} [options]
 */
export async function warmMetro(port, options = {}) {
  const {
    timeoutMs = warmupTimeoutMs(),
    getRecentOutput,
    log = console.log,
    heartbeatMs = HEARTBEAT_MS,
  } = options;
  const origin = `http://127.0.0.1:${port}`;
  const duration = (ms) => (ms >= 1000 ? `${Math.round(ms / 1000)}s` : `${ms}ms`);
  const progressSuffix = () => {
    const progress = lastMetroProgress(getRecentOutput?.());
    return progress ? ` Last Metro progress: ${progress}.` : "";
  };

  /**
   * @param {URL | string} url
   * @param {string} label
   */
  const fetchWithAllowance = async (url, label) => {
    const started = Date.now();
    // Silence during a multi-minute compile reads like a hang; report liveness instead.
    const heartbeat = setInterval(() => {
      const elapsed = duration(Date.now() - started);
      log(`[e2e] ${label} still compiling after ${elapsed}.${progressSuffix()}`);
    }, heartbeatMs);
    heartbeat.unref?.();
    try {
      return await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new Error(
          `Metro ${label} did not finish within the ${duration(timeoutMs)} warmup allowance ` +
            `(elapsed ${duration(Date.now() - started)}).${progressSuffix()} ` +
            `Set E2E_METRO_WARMUP_TIMEOUT_MS to raise the allowance if the graph grew.`,
          { cause: error },
        );
      }
      throw error;
    } finally {
      clearInterval(heartbeat);
    }
  };

  const documentResponse = await fetchWithAllowance(origin, "document warmup");
=======
 * @param {{ includeLazyChunks?: boolean }} [options]
 */
export async function warmMetro(port, options = {}) {
  const { includeLazyChunks = true } = options;
  const origin = `http://127.0.0.1:${port}`;
  const documentResponse = await fetch(origin, {
    signal: AbortSignal.timeout(COLD_BUNDLE_TIMEOUT_MS),
  });
>>>>>>> refs/remotes/upstream/tags/v0.21.5
  if (!documentResponse.ok) {
    throw new Error(`Metro document warmup failed with HTTP ${documentResponse.status}`);
  }
  const document = await documentResponse.text();
  const scriptSources = [...document.matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map(
    (match) => match[1],
  );
  if (scriptSources.length === 0) {
    throw new Error("Metro document warmup found no scripts to compile");
  }
  for (const source of scriptSources) {
    const scriptUrl = new URL(source, origin);
    if (scriptUrl.origin !== origin) continue;
<<<<<<< HEAD
    const response = await fetchWithAllowance(scriptUrl, `bundle warmup for ${scriptUrl.pathname}`);
    if (!response.ok) {
      throw new Error(
        `Metro bundle warmup failed for ${scriptUrl.pathname}: HTTP ${response.status}`,
      );
=======
    const bundle = await fetchWarm(scriptUrl);
    if (!includeLazyChunks) continue;
    const chunkPaths = new Set([...bundle.matchAll(LAZY_CHUNK_URL)].map((match) => match[1]));
    for (const chunkPath of chunkPaths) {
      await fetchWarm(new URL(chunkPath, origin));
>>>>>>> refs/remotes/upstream/tags/v0.21.5
    }
  }
}
