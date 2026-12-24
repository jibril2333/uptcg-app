"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mergeDecks, storeDecks, type SavedDeck } from "../decks/deck-storage";
import {
  storeCollectionEntries,
  storeWantedEntries,
  type CollectionEntries,
  type CollectionEntry,
} from "../collection/collection-storage";
import { storePinnedCodes } from "../components/pinned-series-storage";
import { Icon } from "../components/Icon";
import { NtfySettingsPanel } from "./NtfySettings";

type BackupFile = {
  data: {
    collection: CollectionEntries;
    decks: SavedDeck[];
    pinnedSeries: string[];
    /** Missing in files from before cards could be marked as wanted. */
    wanted?: CollectionEntries;
  };
  exportedAt: string;
  format: "uptcg-backup";
  version: 1;
};

type Snapshot = Required<BackupFile["data"]>;

type CardUpdateStatus = {
  autoUpdate: boolean;
  catalog: {
    cardCount: number;
    productCount: number;
    syncedAt: string | null;
    workCount: number;
  };
  intervalHours: number;
  isRunning: boolean;
  lastError: string | null;
  lastStartedAt: string | null;
  lastSuccessAt: string | null;
  nextCheckAt: string | null;
  scheduleTime: string;
  source: "automatic" | "manual" | null;
};

const UPDATE_INTERVAL_OPTIONS = [
  { hours: 6, label: "每 6 小时" },
  { hours: 12, label: "每 12 小时" },
  { hours: 24, label: "每天" },
  { hours: 48, label: "每 2 天" },
  { hours: 168, label: "每周" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isSavedDeck(value: unknown): value is SavedDeck {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.name === "string"
    && typeof value.seriesCode === "string"
    && typeof value.seriesName === "string"
    && typeof value.updatedAt === "string"
    && Array.isArray(value.cards);
}

function isCollectionEntry(value: unknown): value is CollectionEntry {
  if (!isRecord(value)) return false;
  return isRecord(value.card)
    && typeof value.count === "number"
    && Number.isInteger(value.count)
    && Number(value.count) > 0
    && Number(value.count) <= 99
    && typeof value.updatedAt === "string"
    && typeof value.workCode === "string"
    && typeof value.workName === "string";
}

function isCardList(value: unknown): value is CollectionEntries {
  if (!isRecord(value)) return false;
  const entries = Object.entries(value);
  return entries.length <= 10_000 && entries.every(([key, entry]) => key && key.length <= 500 && isCollectionEntry(entry));
}

function parseBackup(value: unknown): BackupFile | null {
  if (!isRecord(value) || value.format !== "uptcg-backup" || value.version !== 1 || typeof value.exportedAt !== "string") return null;
  if (!isRecord(value.data)) return null;
  const { collection, decks, pinnedSeries, wanted } = value.data;
  if (!Array.isArray(decks) || decks.length > 100 || !decks.every(isSavedDeck)) return null;
  if (!isCardList(collection) || (wanted !== undefined && !isCardList(wanted))) return null;
  if (!Array.isArray(pinnedSeries)
    || pinnedSeries.length > 10
    || pinnedSeries.some((code) => typeof code !== "string" || !code || code.length > 30)
    || new Set(pinnedSeries).size !== pinnedSeries.length) return null;
  return value as BackupFile;
}

function mergeCollection(current: CollectionEntries, imported: CollectionEntries) {
  const merged = { ...current };
  for (const [key, entry] of Object.entries(imported)) {
    const existing = merged[key];
    if (!existing || Date.parse(entry.updatedAt) >= Date.parse(existing.updatedAt)) merged[key] = entry;
  }
  return merged;
}

function backupDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "日期未知";
  return new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tokyo" }).format(date);
}

async function readDatabaseSnapshot(): Promise<Snapshot> {
  const [deckResponse, collectionResponse, pinnedResponse, wantedResponse] = await Promise.all([
    fetch("/api/decks", { cache: "no-store" }),
    fetch("/api/collection", { cache: "no-store" }),
    fetch("/api/pinned-series", { cache: "no-store" }),
    fetch("/api/wanted", { cache: "no-store" }),
  ]);
  if (!deckResponse.ok || !collectionResponse.ok || !pinnedResponse.ok || !wantedResponse.ok) throw new Error("database_read_failed");
  const [deckData, collectionData, pinnedData, wantedData] = await Promise.all([
    deckResponse.json() as Promise<{ decks?: SavedDeck[] }>,
    collectionResponse.json() as Promise<{ entries?: CollectionEntries }>,
    pinnedResponse.json() as Promise<{ codes?: string[] }>,
    wantedResponse.json() as Promise<{ entries?: CollectionEntries }>,
  ]);
  if (!Array.isArray(deckData.decks)
    || !isRecord(collectionData.entries)
    || !isRecord(wantedData.entries)
    || !Array.isArray(pinnedData.codes)) throw new Error("database_read_failed");
  return {
    collection: collectionData.entries as CollectionEntries,
    decks: deckData.decks,
    pinnedSeries: pinnedData.codes.filter((code): code is string => typeof code === "string"),
    wanted: wantedData.entries as CollectionEntries,
  };
}

function snapshotStats(snapshot: BackupFile["data"]) {
  return {
    collectionCopies: Object.values(snapshot.collection).reduce((total, entry) => total + entry.count, 0),
    collectionKinds: Object.keys(snapshot.collection).length,
    decks: snapshot.decks.length,
    pinned: snapshot.pinnedSeries.length,
    wantedKinds: Object.keys(snapshot.wanted ?? {}).length,
  };
}

export function SettingsPanel({
  cardCount,
  productCount,
  seriesCodes,
  syncedAt,
  version,
  workCount,
}: {
  cardCount: number;
  productCount: number;
  seriesCodes: string[];
  syncedAt: string;
  version: string;
  workCount: number;
}) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null);
  const [notice, setNotice] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [cardUpdate, setCardUpdate] = useState<CardUpdateStatus | null>(null);
  const [cardUpdateNotice, setCardUpdateNotice] = useState("");
  const [isUpdateSaving, setIsUpdateSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const validCodes = useMemo(() => new Set(seriesCodes), [seriesCodes]);

  const refreshSnapshot = useCallback(async () => {
    try {
      setSnapshot(await readDatabaseSnapshot());
      setNotice("");
    } catch {
      setNotice("数据库读取失败，请稍后重试。");
    }
  }, []);

  useEffect(() => {
    void refreshSnapshot();
  }, [refreshSnapshot]);

  const refreshCardUpdate = useCallback(async (quiet = false) => {
    try {
      const response = await fetch("/api/card-update", { cache: "no-store" });
      if (!response.ok) throw new Error("status_failed");
      const next = await response.json() as CardUpdateStatus;
      setCardUpdate(next);
      if (!quiet && !next.isRunning && next.lastError) setCardUpdateNotice(`上次更新失败：${next.lastError}`);
    } catch {
      if (!quiet) setCardUpdateNotice("暂时无法读取卡牌更新服务的状态。");
    }
  }, []);

  useEffect(() => {
    void refreshCardUpdate();
  }, [refreshCardUpdate]);

  useEffect(() => {
    if (!cardUpdate?.isRunning) return;
    const timer = window.setInterval(() => void refreshCardUpdate(true), 2500);
    return () => window.clearInterval(timer);
  }, [cardUpdate?.isRunning, refreshCardUpdate]);

  useEffect(() => {
    if (cardUpdate?.isRunning || !cardUpdate?.lastSuccessAt || !cardUpdateNotice.includes("更新正在后台进行")) return;
    setCardUpdateNotice("卡牌数据已更新。");
  }, [cardUpdate?.isRunning, cardUpdate?.lastSuccessAt, cardUpdateNotice]);

  const startCardUpdate = async () => {
    setIsUpdateSaving(true);
    setCardUpdateNotice("正在启动官方卡表检查…");
    try {
      const response = await fetch("/api/card-update", {
        body: "{}",
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const next = await response.json() as CardUpdateStatus;
      setCardUpdate(next);
      if (response.status === 409) setCardUpdateNotice("已有一个更新任务正在运行。");
      else if (!response.ok) throw new Error("update_failed");
      else setCardUpdateNotice("更新正在后台进行。");
    } catch {
      setCardUpdateNotice("无法启动更新，现有卡牌数据没有被修改。");
    } finally {
      setIsUpdateSaving(false);
    }
  };

  const saveAutoUpdate = async ({
    enabled = cardUpdate?.autoUpdate,
    intervalHours = cardUpdate?.intervalHours,
    scheduleTime = cardUpdate?.scheduleTime,
  }: { enabled?: boolean; intervalHours?: number; scheduleTime?: string } = {}) => {
    if (!cardUpdate) return;
    setIsUpdateSaving(true);
    try {
      const response = await fetch("/api/card-update", {
        body: JSON.stringify({ enabled, intervalHours, scheduleTime }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      });
      if (!response.ok) throw new Error("setting_failed");
      const next = await response.json() as CardUpdateStatus;
      setCardUpdate(next);
      const frequency = UPDATE_INTERVAL_OPTIONS.find((option) => option.hours === next.intervalHours)?.label ?? `每 ${next.intervalHours} 小时`;
      setCardUpdateNotice(next.autoUpdate
        ? `自动更新计划已保存：${frequency}，日本时间 ${next.scheduleTime}。`
        : "自动更新计划已保存。");
    } catch {
      setCardUpdateNotice("自动更新设置保存失败，请重试。");
    } finally {
      setIsUpdateSaving(false);
    }
  };

  const exportBackup = async () => {
    setIsBusy(true);
    setNotice("正在整理备份…");
    try {
      const current = await readDatabaseSnapshot();
      const backup: BackupFile = {
        data: current,
        exportedAt: new Date().toISOString(),
        format: "uptcg-backup",
        version: 1,
      };
      const blob = new Blob([`${JSON.stringify(backup, null, 2)}\n`], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ua-deck-backup-${backup.exportedAt.slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSnapshot(current);
      setNotice("备份文件已下载。");
    } catch {
      setNotice("备份失败，数据库没有被修改。请稍后重试。");
    } finally {
      setIsBusy(false);
    }
  };

  const chooseBackup = async (file: File | undefined) => {
    if (!file) return;
    setNotice("");
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error("backup_too_large");
      const parsed = parseBackup(JSON.parse(await file.text()));
      if (!parsed) throw new Error("invalid_backup");
      setPendingBackup(parsed);
    } catch {
      setPendingBackup(null);
      setNotice("无法识别这个备份文件。请选择由本设置页导出的 JSON 文件。");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const restoreBackup = async () => {
    if (!pendingBackup) return;
    setIsBusy(true);
    setNotice("正在安全合并备份…");
    try {
      const current = await readDatabaseSnapshot();
      const nextDecks = mergeDecks(current.decks, pendingBackup.data.decks);
      const nextCollection = mergeCollection(current.collection, pendingBackup.data.collection);
      const nextWanted = mergeCollection(current.wanted, pendingBackup.data.wanted ?? {});
      const nextPinned = [
        ...pendingBackup.data.pinnedSeries,
        ...current.pinnedSeries.filter((code) => !pendingBackup.data.pinnedSeries.includes(code)),
      ].filter((code) => validCodes.has(code)).slice(0, 10);

      await storeDecks(nextDecks);
      await storeCollectionEntries(nextCollection);
      await storeWantedEntries(nextWanted);
      await storePinnedCodes(nextPinned);
      setSnapshot({ collection: nextCollection, decks: nextDecks, pinnedSeries: nextPinned, wanted: nextWanted });
      setPendingBackup(null);
      setNotice("备份已合并恢复。现有较新的资料和备份中没有的资料都已保留。");
    } catch {
      setNotice("恢复没有完整完成。现有资料不会被清空，请重新读取页面后再试。");
    } finally {
      setIsBusy(false);
    }
  };

  const stats = snapshot ? snapshotStats(snapshot) : null;
  const lastUpdate = cardUpdate?.lastSuccessAt || cardUpdate?.catalog.syncedAt || syncedAt;
  const pendingStats = pendingBackup ? snapshotStats(pendingBackup.data) : null;

  return (
    <div className="groups">
      <section aria-labelledby="settings-data-title">
        <header><h2 id="settings-data-title">数据概览</h2><button className="text-button" type="button" onClick={() => void refreshSnapshot()} disabled={isBusy}>刷新</button></header>
        <div className="tiles" aria-live="polite">
          <div><span>牌组</span><strong>{stats?.decks ?? "—"}<small>副</small></strong></div>
          <div><span>收藏种类</span><strong>{stats?.collectionKinds ?? "—"}<small>种</small></strong></div>
          <div><span>收藏数量</span><strong>{stats?.collectionCopies ?? "—"}<small>张</small></strong></div>
          <div><span>置顶作品</span><strong>{stats?.pinned ?? "—"}<small>个</small></strong></div>
        </div>
      </section>

      <section aria-labelledby="settings-update-title">
        <header><h2 id="settings-update-title">卡牌数据</h2></header>
        <div className="group">
          <div className="row">
            <span>当前卡表<small>{cardUpdate?.catalog.workCount ?? workCount} 个作品 · {cardUpdate?.catalog.productCount ?? productCount} 个产品 · {(cardUpdate?.catalog.cardCount ?? cardCount).toLocaleString("zh-CN")} 张</small></span>
            <button className="button" type="button" disabled={isUpdateSaving || cardUpdate?.isRunning} onClick={() => void startCardUpdate()}>
              {cardUpdate?.isRunning ? "正在更新" : "检查更新"}
            </button>
          </div>
          <div className="row">
            <span id="auto-update-label">自动更新</span>
            <button className="switch" type="button" role="switch" aria-labelledby="auto-update-label" aria-checked={cardUpdate?.autoUpdate ?? false} disabled={isUpdateSaving || !cardUpdate} onClick={() => void saveAutoUpdate({ enabled: !cardUpdate?.autoUpdate })}><i /></button>
          </div>
          <label className="row">
            <span>更新频率</span>
            <select
              aria-label="自动更新频率"
              disabled={isUpdateSaving || !cardUpdate}
              value={cardUpdate?.intervalHours ?? 24}
              onChange={(event) => void saveAutoUpdate({ intervalHours: Number(event.target.value) })}
            >
              {UPDATE_INTERVAL_OPTIONS.map((option) => <option key={option.hours} value={option.hours}>{option.label}</option>)}
            </select>
          </label>
          <label className="row">
            <span>更新时间<small>日本时间</small></span>
            <input
              aria-label="自动更新时间（日本时间）"
              disabled={isUpdateSaving || !cardUpdate}
              type="time"
              value={cardUpdate?.scheduleTime ?? "04:00"}
              onChange={(event) => void saveAutoUpdate({ scheduleTime: event.target.value })}
            />
          </label>
          <div className="row"><span>上次更新</span><output>{lastUpdate ? backupDate(lastUpdate) : "—"}</output></div>
          <div className="row"><span>下次更新</span><output>{cardUpdate?.autoUpdate && cardUpdate.nextCheckAt ? backupDate(cardUpdate.nextCheckAt) : "—"}</output></div>
        </div>
        {cardUpdateNotice && <p className={`notice${cardUpdate?.lastError && !cardUpdate.isRunning ? " is-error" : ""}`} role="status">{cardUpdateNotice}</p>}
      </section>

      <NtfySettingsPanel />

      <section aria-labelledby="settings-backup-title">
        <header><h2 id="settings-backup-title">备份与恢复</h2></header>
        <div className="group">
          <div className="row">
            <span>导出备份<small>牌组、收藏、想要的卡与置顶</small></span>
            <button className="button" type="button" disabled={isBusy} onClick={() => void exportBackup()}><Icon name="download" />导出</button>
          </div>
          <div className="row">
            <span>恢复备份<small>与现有资料合并</small></span>
            <button className="button" type="button" disabled={isBusy} onClick={() => fileInput.current?.click()}><Icon name="upload" />选择文件</button>
            <input ref={fileInput} className="sr-only" type="file" accept="application/json,.json" aria-label="选择备份文件" onChange={(event) => void chooseBackup(event.target.files?.[0])} />
          </div>
          {pendingBackup && pendingStats && (
            <div className="row row--stacked" aria-live="polite">
              <span>{backupDate(pendingBackup.exportedAt)}<small>{pendingStats.decks} 副牌组 · {pendingStats.collectionKinds} 种收藏 · {pendingStats.wantedKinds} 种想要 · {pendingStats.pinned} 个置顶</small></span>
              <div>
                <button className="button" type="button" disabled={isBusy} onClick={() => setPendingBackup(null)}>取消</button>
                <button className="button button--prominent" type="button" disabled={isBusy} onClick={() => void restoreBackup()}>恢复</button>
              </div>
            </div>
          )}
        </div>
        {notice && <p className="notice" role="status">{notice}</p>}
      </section>

      <section aria-labelledby="settings-about-title">
        <header><h2 id="settings-about-title">关于</h2></header>
        <div className="group">
          <div className="row"><span>版本</span><output>{version}</output></div>
        </div>
      </section>
    </div>
  );
}
