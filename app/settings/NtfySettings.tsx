"use client";

import { useCallback, useEffect, useState } from "react";

type NtfySettings = {
  enabled: boolean;
  hasToken: boolean;
  lastError: string | null;
  lastSentAt: string | null;
  serverUrl: string;
  /** Null as long as none has been saved. */
  siteUrl: string | null;
  topic: string;
};

function displayDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tokyo",
  }).format(new Date(value));
}

async function responseData(response: Response) {
  const data = await response.json() as NtfySettings & { error?: string };
  if (!response.ok) throw new Error(data.error || "ntfy_request_failed");
  return data;
}

export function NtfySettingsPanel() {
  const [settings, setSettings] = useState<NtfySettings | null>(null);
  const [serverUrl, setServerUrl] = useState("https://ntfy.sh");
  const [siteUrl, setSiteUrl] = useState("");
  const [topic, setTopic] = useState("");
  const [token, setToken] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [clearToken, setClearToken] = useState(false);
  const [notice, setNotice] = useState("");
  const [busyAction, setBusyAction] = useState<"save" | "test" | "">("");

  const applySettings = useCallback((next: NtfySettings) => {
    setSettings(next);
    setServerUrl(next.serverUrl);
    setSiteUrl(next.siteUrl ?? window.location.origin);
    setTopic(next.topic);
    setEnabled(next.enabled);
    setToken("");
    setClearToken(false);
  }, []);

  useEffect(() => {
    void fetch("/api/ntfy", { cache: "no-store" })
      .then(responseData)
      .then(applySettings)
      .catch(() => setNotice("无法读取 ntfy 设置。"));
  }, [applySettings]);

  const configurationBody = () => ({
    clearToken,
    enabled,
    serverUrl,
    siteUrl,
    topic,
    ...(token.trim() ? { token: token.trim() } : {}),
  });

  const save = async () => {
    setBusyAction("save");
    setNotice("");
    try {
      const response = await fetch("/api/ntfy", {
        body: JSON.stringify(configurationBody()),
        headers: { "content-type": "application/json" },
        method: "PUT",
      });
      applySettings(await responseData(response));
      setNotice("ntfy 设置已保存。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "保存失败，请重试。");
    } finally {
      setBusyAction("");
    }
  };

  const testNotification = async () => {
    setBusyAction("test");
    setNotice("正在发送测试通知…");
    try {
      const saved = await responseData(await fetch("/api/ntfy", {
        body: JSON.stringify(configurationBody()),
        headers: { "content-type": "application/json" },
        method: "PUT",
      }));
      applySettings(saved);
      const tested = await responseData(await fetch("/api/ntfy", {
        body: "{}",
        headers: { "content-type": "application/json" },
        method: "POST",
      }));
      applySettings(tested);
      setNotice("测试通知已发送。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "测试通知发送失败。");
    } finally {
      setBusyAction("");
    }
  };

  const tokenIsStored = settings?.hasToken && !clearToken;

  const isError = ["失败", "无法", "HTTP"].some((word) => notice.includes(word));

  return (
    <section aria-labelledby="settings-ntfy-title">
      <header><h2 id="settings-ntfy-title">ntfy 通知</h2></header>
      <form className="group" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <div className="row">
          <span id="ntfy-enabled-label">通知</span>
          <button className="switch" type="button" role="switch" aria-labelledby="ntfy-enabled-label" aria-checked={enabled} disabled={!settings || Boolean(busyAction)} onClick={() => setEnabled((value) => !value)}><i /></button>
        </div>
        <label className="row">
          <span>服务器</span>
          <input type="url" inputMode="url" required value={serverUrl} onChange={(event) => setServerUrl(event.target.value)} placeholder="https://ntfy.sh" />
        </label>
        <label className="row">
          <span>Topic</span>
          <input required={enabled} value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="ua-deck-alerts" />
        </label>
        <label className="row">
          <span>跳转网址</span>
          <input type="url" inputMode="url" value={siteUrl} onChange={(event) => setSiteUrl(event.target.value)} placeholder="https://ua.example.com" />
        </label>
        <div className="row">
          <label htmlFor="ntfy-token">访问令牌</label>
          <input id="ntfy-token" type="password" autoComplete="new-password" value={token} onChange={(event) => { setToken(event.target.value); setClearToken(false); }} placeholder={tokenIsStored ? "已保存，留空不修改" : "可选"} />
          {tokenIsStored && <button className="text-button" type="button" onClick={() => setClearToken(true)}>清除</button>}
        </div>
        <div className="row">
          <span>上次发送<small>{settings?.lastSentAt ? displayDate(settings.lastSentAt) : "—"}</small></span>
          <button className="button" type="button" disabled={!settings || !topic.trim() || Boolean(busyAction)} onClick={() => void testNotification()}>{busyAction === "test" ? "发送中" : "测试"}</button>
          <button className="button button--prominent" type="submit" disabled={!settings || Boolean(busyAction)}>{busyAction === "save" ? "保存中" : "保存"}</button>
        </div>
      </form>
      {(notice || settings?.lastError) && <p className={`notice${isError || (!notice && settings?.lastError) ? " is-error" : ""}`} role="status">{notice || settings?.lastError}</p>}
    </section>
  );
}
