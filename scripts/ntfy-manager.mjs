import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { series } from "../app/series-data.ts";
import { SITE_SHORT_NAME } from "../app/site.ts";

const SETTINGS_FILE = "ntfy-settings.json";
/** Several sites send to the same phone. Every message starts with the picture
 *  and the name of this one; only a failure has a second picture. */
const SITE_TAG = "flower_playing_cards";
const MAXIMUM_LINES = 8;
/** The iOS app opens the pages of this site under a scheme of its own. */
const APP_SCHEME = "uadeck";
/** No signature of the app is valid for longer. */
const MAXIMUM_APP_DAYS = 400;

const workNames = new Map(series.map((work) => [work.code, work.name]));

/** One line for each work: its name, its products with new cards, how many. */
function addedLines(added) {
  const lines = added.map(({ count, isNew, products, title, workCode }) => [
    workNames.get(workCode) ?? (title || workCode),
    isNew ? "新作品" : "",
    ...products,
    `+${count}`,
  ].filter(Boolean).join(" "));
  if (lines.length <= MAXIMUM_LINES) return lines;
  return [...lines.slice(0, MAXIMUM_LINES), `另有 ${lines.length - MAXIMUM_LINES} 个作品`];
}

function cleanString(value, maximum) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

function normalizeServerUrl(value) {
  const candidate = cleanString(value, 500) || "https://ntfy.sh";
  const url = new URL(candidate);
  if (url.protocol !== "https:") throw new Error("ntfy 服务器必须使用 HTTPS");
  if (url.username || url.password || url.search || url.hash) throw new Error("ntfy 服务器地址格式不正确");
  return url.href.replace(/\/+$/, "");
}

/** The address a notification leads to. Null as long as none has been chosen. */
function normalizeSiteUrl(value) {
  if (value === null || value === undefined) return null;
  const candidate = cleanString(value, 500);
  if (!candidate) return "";
  const url = URL.parse(candidate);
  if (!url || !["http:", "https:"].includes(url.protocol)) throw new Error("跳转网址应以 http:// 或 https:// 开头");
  if (url.username || url.password || url.search || url.hash) throw new Error("跳转网址格式不正确");
  return url.href.replace(/\/+$/, "");
}

function normalizeTopic(value) {
  const topic = cleanString(value, 80);
  if (topic && (!/^[\p{L}\p{N}_-]+$/u.test(topic) || topic.length > 64)) {
    throw new Error("Topic 只能包含文字、数字、横线或下划线，最多 64 个字符");
  }
  return topic;
}

function normalizedSettings(value = {}) {
  return {
    appUntil: Number.isSafeInteger(value.appUntil) && value.appUntil > 0 ? value.appUntil : 0,
    enabled: value.enabled === true,
    lastError: cleanString(value.lastError, 500) || null,
    lastSentAt: typeof value.lastSentAt === "string" && !Number.isNaN(Date.parse(value.lastSentAt))
      ? new Date(value.lastSentAt).toISOString()
      : null,
    serverUrl: normalizeServerUrl(value.serverUrl),
    siteUrl: normalizeSiteUrl(value.siteUrl),
    token: cleanString(value.token, 1000),
    topic: normalizeTopic(value.topic),
  };
}

async function writeJsonAtomic(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await rename(temporaryPath, filePath);
}

export function createNtfyManager({ cardDataRoot, fetchImpl = fetch, now = () => new Date() }) {
  const settingsPath = path.join(cardDataRoot, SETTINGS_FILE);
  let settings = normalizedSettings();

  async function save() {
    await writeJsonAtomic(settingsPath, settings);
  }

  async function initialize() {
    try {
      settings = normalizedSettings(JSON.parse(await readFile(settingsPath, "utf8")));
    } catch {
      settings = normalizedSettings();
      await save();
    }
  }

  function publicSettings() {
    return {
      enabled: settings.enabled,
      hasToken: Boolean(settings.token),
      lastError: settings.lastError,
      lastSentAt: settings.lastSentAt,
      serverUrl: settings.serverUrl,
      siteUrl: settings.siteUrl,
      topic: settings.topic,
    };
  }

  async function configure(value = {}) {
    const next = normalizedSettings({
      ...settings,
      enabled: value.enabled,
      serverUrl: value.serverUrl,
      // Earlier versions of the app do not know it.
      siteUrl: value.siteUrl === undefined ? settings.siteUrl : value.siteUrl,
      token: value.clearToken === true
        ? ""
        : typeof value.token === "string" && value.token.trim()
          ? value.token
          : settings.token,
      topic: value.topic,
    });
    if (next.enabled && !next.topic) throw new Error("请填写 ntfy Topic");
    settings = next;
    await save();
    return publicSettings();
  }

  /** Notes until when the app on a phone can be opened: its signature expires then.
   *  Returns whether the moment is a sensible one. */
  async function noteApp(until) {
    const latest = now().getTime() / 1000 + MAXIMUM_APP_DAYS * 86_400;
    if (!Number.isSafeInteger(until) || until <= 0 || until > latest) return false;
    if (until > settings.appUntil) {
      settings.appUntil = until;
      await save();
    }
    return true;
  }

  /** Where a tap leads: into the app as long as there is one, else to the page of the
   *  site. ntfy opens the link as it is and has no second one to fall back on. */
  function linksTo(page) {
    const web = settings.siteUrl ? `${settings.siteUrl}${page}` : "";
    if (settings.appUntil * 1000 <= now().getTime()) return web ? { click: web } : {};
    return {
      click: `${APP_SCHEME}://${page}`,
      ...(web ? { actions: [{ action: "view", label: "打开网页", url: web }] } : {}),
    };
  }

  async function publish({ event, isFailure = false, message, page }, { force = false } = {}) {
    if (!force && !settings.enabled) return { skipped: true };
    if (!settings.topic) throw new Error("请先填写并保存 ntfy Topic");

    const headers = { "content-type": "application/json; charset=utf-8" };
    if (settings.token) headers.authorization = `Bearer ${settings.token}`;

    try {
      const response = await fetchImpl(settings.serverUrl, {
        body: JSON.stringify({
          ...linksTo(page),
          message,
          priority: isFailure ? 4 : 3,
          tags: isFailure ? [SITE_TAG, "warning"] : [SITE_TAG],
          title: `${SITE_SHORT_NAME} · ${event}`,
          topic: settings.topic,
        }),
        headers,
        method: "POST",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`ntfy 返回 HTTP ${response.status}`);
      settings.lastError = null;
      settings.lastSentAt = now().toISOString();
      await save();
      return { skipped: false };
    } catch (error) {
      settings.lastError = (error instanceof Error ? error.message : String(error)).slice(0, 500);
      await save();
      throw error;
    }
  }

  async function sendTest() {
    await publish({ event: "测试通知", message: "通知设置有效", page: "/settings" }, { force: true });
    return publicSettings();
  }

  async function notifyCardUpdate({ added, error, status }) {
    if (status === "success") {
      const count = added.reduce((total, work) => total + work.count, 0);
      // Those of several works have no page of their own.
      const page = added.length === 1 ? `/cards?series=${encodeURIComponent(added[0].workCode)}` : "/cards";
      await publish({ event: `新卡 ${count} 张`, message: addedLines(added).join("\n"), page });
      return;
    }
    await publish({ event: "卡表更新失败", isFailure: true, message: error || "原因不明", page: "/settings" });
  }

  return { configure, initialize, noteApp, notifyCardUpdate, publicSettings, sendTest };
}
