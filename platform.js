"use strict";

window.MinePlatform = (() => {
  const status = { authorized: false, savedAt: null, error: false };
  const platform = { available: false, lang: null, init, ready, gameplayStart, gameplayStop, loadCloud, saveCloud, status };
  let ysdk, player, initialization, playerReady, readySent = false, playing = false;
  let lastWrite = -Infinity, writing = false, pending;

  async function withTimeout(action) {
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Таймаут SDK")), 3000); });
    try { return await Promise.race([action(), timeout]); }
    finally { clearTimeout(timer); }
  }

  function init() {
    return initialization ??= initSDK();
  }

  async function initSDK() {
    if (!HOSTED || (!location.hostname.includes("yandex") && new URLSearchParams(location.search).get("ysdk") !== "1")) return false;
    let script;
    try {
      ysdk = await withTimeout(async () => {
        script = document.createElement("script");
        script.src = "/sdk.js";
        await new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = reject;
          document.head.append(script);
        });
        return window.YaGames?.init();
      });
    } catch (_) { return false; }
    finally { if (!ysdk) script?.remove(); }
    if (!ysdk) return false;
    platform.lang = ysdk.environment?.i18n?.lang ?? null;
    platform.available = true;
    playerReady = initPlayer();
    return true;
  }

  async function initPlayer() {
    try {
      player = await withTimeout(() => ysdk.getPlayer({ scopes: false }));
      status.authorized = player?.isAuthorized?.() === true;
      status.error = !player;
    } catch (_) { status.error = true; }
  }

  async function ready() {
    if (!ysdk || readySent) return;
    readySent = true;
    try { await ysdk.features?.LoadingAPI?.ready(); } catch (_) { /* SDK необязателен. */ }
  }

  async function gameplayStart() {
    if (!readySent || playing || document.hidden) return;
    playing = true;
    try { await ysdk.features?.GameplayAPI?.start(); } catch (_) { /* SDK необязателен. */ }
  }

  async function gameplayStop() {
    if (!playing) return;
    playing = false;
    try { await ysdk.features?.GameplayAPI?.stop(); } catch (_) { /* SDK необязателен. */ }
  }

  async function loadCloud() {
    if (!ysdk) return null;
    try {
      const cloud = await withTimeout(async () => {
        await playerReady;
        return player?.getData(["save", "savedAt"]);
      });
      if (!player) return null;
      status.error = false;
      if (typeof cloud?.save !== "string") return null;
      const { raw, data } = MineStorage.decodeSave(cloud.save);
      if (!data || raw.balanceVersion !== CONFIG.balanceVersion) return null;
      const savedAt = Number.isSafeInteger(cloud.savedAt) && cloud.savedAt > 0 ? cloud.savedAt : data.lastSeen ?? 0;
      status.savedAt = savedAt || null;
      return { state: data, savedAt };
    } catch (_) { status.error = true; return null; }
  }

  async function saveCloud(state, force = false) {
    if (!player || (!force && (writing || performance.now() - lastWrite < 30000))) return;
    try {
      pending = { save: MineStorage.serializeSave(state), savedAt: state.lastSeen || Date.now() };
    } catch (_) { status.error = true; return; }
    if (writing) return;
    writing = true;
    // Не отправляем два снимка одновременно, чтобы старый не затёр новый.
    while (pending) {
      const snapshot = pending;
      pending = null;
      lastWrite = performance.now();
      try {
        await player.setData(snapshot, true);
        status.savedAt = snapshot.savedAt;
        status.error = false;
      } catch (_) { status.error = true; lastWrite = -Infinity; }
    }
    writing = false;
  }

  return platform;
})();
