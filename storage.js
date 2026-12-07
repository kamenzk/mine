"use strict";

const SAVE_VERSION = 4;

function serializeSave(state = saveState, indent) {
  return JSON.stringify(state, (_key, value) => value instanceof Set ? [...value] : value, indent);
}

function decodeSave(text) {
  let raw;
  try { raw = JSON.parse(text); }
  catch (_) { return { error: "save.badJson" }; }
  if (!raw || !Number.isInteger(raw.version)) return { error: "save.notAMineSave" };
  if (![1, 2, 3, SAVE_VERSION].includes(raw.version) || !supportedBalance(raw.balanceVersion)) {
    return { error: "save.unsupportedVersion" };
  }
  try {
    const data = validateSave(raw);
    if (data) return { raw, data };
  } catch (_) { /* У повреждённого сейва могут быть произвольные поля. */ }
  return { error: "save.invalidStructure" };
}

function supportedBalance(version) {
  return version === undefined || [1, 2, 3, CONFIG.balanceVersion].includes(version);
}

const MineStorage = (() => {
  // Ключ не меняется: под ним уже лежат сейвы всех предыдущих версий.
  const KEY = "mine.save.v1";
  let disk, memory = null, blocked = false, migrated = false;

  function hasStorage() {
    if (disk === undefined) {
      try {
        const local = window.localStorage, probe = KEY + ".probe";
        memory = local.getItem(KEY);
        local.setItem(probe, "1");
        local.removeItem(probe);
        disk = local;
      } catch (_) { disk = null; }
    }
    return disk !== null;
  }

  function load() {
    hasStorage();
    if (memory === null) return null;
    const { raw, data } = decodeSave(memory);
    if (blocked) return data ?? null; // Повторное чтение из памяти не снимает защиту оригинала.
    const suffix = !data ? ".backup" : raw.version !== SAVE_VERSION ? `.v${raw.version}-backup`
      : raw.balanceVersion === undefined ? ".pre-balance-backup"
      : raw.stats === undefined ? ".pre-achievements-backup"
      : raw.artifacts === undefined || raw.stats.artifactBreaks === undefined ? ".pre-artifacts-backup"
      : raw.balanceVersion !== CONFIG.balanceVersion ? `.balance-${raw.balanceVersion}-backup` : "";
    if (suffix && disk) {
      try {
        let backupKey = KEY + suffix;
        const previous = disk.getItem(backupKey);
        if (previous !== null && previous !== memory) backupKey += "." + Date.now();
        if (previous !== memory) disk.setItem(backupKey, memory);
      } catch (_) { disk = null; } // Без копии не перезаписываем оригинал.
    }
    blocked = !data;
    migrated = !!data && !!suffix;
    return data ?? null;
  }

  function save(data, replace = false) {
    hasStorage();
    memory = serializeSave(data);
    if (replace === true) blocked = false;
    if (!disk || blocked) return false;
    try { disk.setItem(KEY, memory); return true; }
    catch (_) { disk = null; return false; }
  }

  function clear() {
    hasStorage();
    memory = null; blocked = false; migrated = false;
    try { disk?.removeItem(KEY); }
    catch (_) { disk = null; }
  }

  return { save, load, clear, hasStorage, serializeSave, decodeSave, get blocked() { return blocked; }, get migrated() { return migrated; } };
})();

function restoreLifetimeStats(state, extraStones = []) {
  const restored = newLifetimeStats();
  const stones = [...state.showcase, ...(state.best ? [state.best] : []), ...(state.finds?.stones || []), ...extraStones];
  const specimens = [...new Map(stones.map(stone => [`${stone.type}:${stone.seed}:${stone.weight}`, stone])).values()];
  restored.foundTypes = new Set([...state.museum, ...Object.keys(state.museumRecords), ...stones.map(stone => stone.type)]);
  // Для старого сейва известна лишь нижняя граница дохода и числа находок.
  for (const id of restored.foundTypes) restored.byRarity[mineralsById[id].rarity] += Math.max(1, specimens.filter(stone => stone.type === id).length);
  const balance = state.balanceVersion === 1 ? CONFIG.legacyBalance.v1 : CONFIG;
  let invested = 0;
  for (const [id, level] of Object.entries(state.skills)) {
    const old = CONFIG.legacyBalance.skills[id];
    for (let i = 0; i < level; i++) invested += state.balanceVersion === undefined ? Math.round(old.base * Math.pow(old.growth, i)) : skillCostAt(balance.skills[id], i, balance.earlySkillGrowth, Math.round);
  }
  restored.coinsEarned = Math.min(Number.MAX_SAFE_INTEGER, state.coins + invested);
  restored.breaks = state.totalBreaks; restored.cuts = state.cuts; restored.perfectCuts = state.perfectCuts;
  restored.maxDepth = state.depth; restored.shelfFirst = state.showcase.length > 0; restored.museumCount = state.museum.length;
  restored.bestWeight = Math.max(0, ...stones.map(stone => stone.weight), ...Object.values(state.museumRecords));
  const levels = Object.values(state.artifacts || {});
  restored.artifactsFound = levels.reduce((sum, level) => sum + level, 0);
  restored.artifactCount = levels.length; restored.maxArtifactLevel = Math.max(0, ...levels);
  restored.artifactBreaks = Math.min(CONFIG.artifactGuarantee, state.totalBreaks);
  return restored;
}

function validateLifetimeStats(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const counters = ["breaks", "coinsEarned", "cuts", "perfectCuts", "maxDepth", "museumCount"];
  if (!counters.every(key => Number.isSafeInteger(raw[key]) && raw[key] >= 0) || raw.maxDepth < 1 || raw.perfectCuts > raw.cuts || raw.museumCount > CONFIG.minerals.length
    || typeof raw.shelfFirst !== "boolean" || !Number.isFinite(raw.bestWeight) || raw.bestWeight < 0) return null;
  if (!raw.byRarity || typeof raw.byRarity !== "object" || Array.isArray(raw.byRarity)) return null;
  const byRarity = Object.fromEntries(rarityOrder.map(rarity => [rarity, rarity === "mythic" && raw.byRarity[rarity] === undefined ? 0 : raw.byRarity[rarity]]));
  if (!Object.values(byRarity).every(count => Number.isSafeInteger(count) && count >= 0)) return null;
  const foundTypes = raw.foundTypes instanceof Set ? [...raw.foundTypes] : raw.foundTypes;
  if (!Array.isArray(foundTypes) || foundTypes.length > CONFIG.minerals.length || new Set(foundTypes).size !== foundTypes.length || !foundTypes.every(id => typeof id === "string" && Object.hasOwn(mineralsById, id))) return null;
  const artifactStats = { artifactsFound: raw.artifactsFound === undefined ? 0 : raw.artifactsFound,
    artifactBreaks: raw.artifactBreaks === undefined ? Math.min(CONFIG.artifactGuarantee, raw.breaks) : raw.artifactBreaks,
    artifactCount: raw.artifactCount === undefined ? 0 : raw.artifactCount, maxArtifactLevel: raw.maxArtifactLevel === undefined ? 0 : raw.maxArtifactLevel,
    echoHits: raw.echoHits === undefined ? 0 : raw.echoHits };
  if (!Object.values(artifactStats).every(value => Number.isSafeInteger(value) && value >= 0) || artifactStats.artifactBreaks > CONFIG.artifactGuarantee
    || artifactStats.artifactCount > CONFIG.artifacts.length || artifactStats.maxArtifactLevel > 5 || artifactStats.echoHits >= artifactsById.echo.value(1)) return null;
  return { breaks: raw.breaks, coinsEarned: raw.coinsEarned, byRarity, foundTypes: new Set(foundTypes),
    cuts: raw.cuts, perfectCuts: raw.perfectCuts, maxDepth: raw.maxDepth, shelfFirst: raw.shelfFirst, museumCount: raw.museumCount, bestWeight: raw.bestWeight, ...artifactStats };
}

function legacyRockHits(depth) {
  const old = CONFIG.legacyBalance;
  return Math.min(old.maxHits, old.baseHits + old.hitsPerDepth * (depth - 1));
}

function legacyDepthLimit(skills) {
  return Object.entries(CONFIG.legacyBalance.skills).reduce((limit, [id, config]) => skills[id] > 0 ? Math.max(limit, config.depth || 1) : limit, 1);
}

function previousSkillMax(id) {
  return CONFIG.legacyBalance.v1.skills[id]?.max ?? CONFIG.skills[id].max;
}

function validateAudioSettings(audio) {
  const defaults = CONFIG.audio.defaults;
  return {
    enabled: typeof audio?.enabled === "boolean" ? audio.enabled : defaults.enabled,
    volume: Number.isFinite(audio?.volume) ? Math.max(0, Math.min(1, audio.volume)) : defaults.volume,
    music: typeof audio?.music === "boolean" ? audio.music : defaults.music
  };
}

function validateAutoSellFilter(filter) {
  return Object.fromEntries(rarityOrder.map(id => [id, typeof filter?.[id] === "boolean" ? filter[id] : true]));
}

function validateSaleRing(raw) {
  const { prices, next } = raw ?? {}, size = CONFIG.offline.historySize;
  return Array.isArray(prices) && prices.length <= size && prices.every(price => Number.isSafeInteger(price) && price > 0)
    && Number.isInteger(next) && next >= 0 && next < size && (prices.length === size || next === prices.length)
    ? { prices: [...prices], next } : { prices: [], next: 0 };
}

function validateSave(raw) {
  if (raw && (raw.version === 1 || raw.version === 2)) return migrateLegacySave(raw);
  if (!raw || ![3, SAVE_VERSION].includes(raw.version) || !Number.isSafeInteger(raw.coins) || raw.coins < 0 || !raw.skills || typeof raw.skills !== "object" || Array.isArray(raw.skills)) return null;
  const legacy = raw.balanceVersion === undefined, preFaces = legacy || [1, 2].includes(raw.balanceVersion);
  const prePrestige = raw.version === 3;
  const crystals = prePrestige ? 0 : raw.crystals, prestigeCount = prePrestige ? 0 : raw.prestigeCount;
  if (![crystals, prestigeCount].every(value => Number.isSafeInteger(value) && value >= 0) || (!prestigeCount && crystals)) return null;
  const expedition = raw.expedition === undefined ? { day: "", best: 0 } : raw.expedition;
  if (!expedition || typeof expedition !== "object" || Array.isArray(expedition)
    || !Number.isSafeInteger(expedition.best) || expedition.best < 0 || typeof expedition.day !== "string") return null;
  if (expedition.day) {
    const date = new Date(`${expedition.day}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expedition.day) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== expedition.day) return null;
  }
  const workshopNodes = Object.entries(CONFIG.workshop), savedWorkshop = raw.workshop;
  if (!prePrestige && (!savedWorkshop || typeof savedWorkshop !== "object" || Array.isArray(savedWorkshop)
    || Object.keys(savedWorkshop).length !== workshopNodes.length)) return null;
  const workshop = Object.fromEntries(workshopNodes.map(([id]) => [id, prePrestige ? 0 : savedWorkshop[id]]));
  if (!workshopNodes.every(([id, node]) => Number.isInteger(workshop[id]) && workshop[id] >= 0 && workshop[id] <= (prestigeCount ? node.max : 0))) return null;
  const treeHintSeen = raw.treeHintSeen === undefined ? false : raw.treeHintSeen;
  if (!supportedBalance(raw.balanceVersion) || typeof treeHintSeen !== "boolean") return null;
  const savedSkills = Object.fromEntries(Object.entries(CONFIG.skills).map(([id, config]) => [id, raw.skills[id] === undefined && (["nightShift", "abyss", "master", "deepVein", "foreman"].includes(id) || ["jeweler", "collector", "zaboi"].includes(config.branch)) ? 0 : raw.skills[id]]));
  for (const [id, config] of Object.entries(CONFIG.skills)) {
    const old = CONFIG.legacyBalance.skills[id], v1 = CONFIG.legacyBalance.v1.skills[id];
    const level = savedSkills[id], max = legacy ? old ? old.max ?? previousSkillMax(id) : 0
      : raw.balanceVersion === 1 ? v1 ? previousSkillMax(id) : 0 : preFaces && (id === "abyss" || config.branch === "zaboi") ? 0 : config.max;
    if (!Number.isInteger(level) || level < 0 || level > max) return null;
    if (!level) continue;
    // Два прежних обхода остаются валидными и после повторного сохранения, без выдачи предшественников.
    const allowed = legacy ? !old.requires || savedSkills[old.requires] >= 1
      : meetsSkillRequirement(id, savedSkills) || (v1?.requires && savedSkills[v1.requires] >= (v1.requiresLevel || 1));
    if (!allowed) return null;
  }
  const skills = { ...savedSkills };
  if (legacy) skills.patron = Math.round(skills.patron * CONFIG.skills.patron.max / CONFIG.legacyBalance.skills.patron.max);
  const zaboi = raw.zaboi === undefined ? "soft" : raw.zaboi;
  if (!zaboiUnlocked(zaboi, skills)) return null;
  const artifacts = raw.artifacts === undefined ? {} : raw.artifacts;
  if (!artifacts || typeof artifacts !== "object" || Array.isArray(artifacts) || !Object.entries(artifacts).every(([id, level]) =>
    Object.hasOwn(artifactsById, id) && Number.isInteger(level) && level >= 1 && level <= artifactsById[id].max)) return null;
  const pendingArtifact = raw.pendingArtifact === undefined ? null : raw.pendingArtifact, unseenArtifacts = raw.unseenArtifacts === undefined ? false : raw.unseenArtifacts;
  if ((pendingArtifact !== null && (typeof pendingArtifact !== "string" || !Object.hasOwn(artifactsById, pendingArtifact))) || typeof unseenArtifacts !== "boolean") return null;
  const { artifactDust = 0, dustBreaks = 0 } = raw;
  if (!Number.isSafeInteger(artifactDust) || artifactDust < 0 || !Number.isInteger(dustBreaks) || dustBreaks < 0 || dustBreaks >= CONFIG.artifactDust.breaksPerDust) return null;
  const cuts = raw.cuts === undefined ? 0 : raw.cuts, perfectCuts = raw.perfectCuts === undefined ? 0 : raw.perfectCuts;
  if (!Number.isSafeInteger(cuts) || cuts < 0 || !Number.isSafeInteger(perfectCuts) || perfectCuts < 0 || perfectCuts > cuts) return null;
  const museum = raw.museum === undefined ? [] : raw.museum;
  if (!Array.isArray(museum) || museum.length > CONFIG.minerals.length || !museum.every(id => typeof id === "string" && Object.hasOwn(mineralsById, id)) || new Set(museum).size !== museum.length || (museum.length > 0 && !skills.mineralCatalog && !prestigeCount)) return null;
  const museumRecords = raw.museumRecords === undefined ? {} : raw.museumRecords;
  if (!museumRecords || typeof museumRecords !== "object" || Array.isArray(museumRecords) || !Object.entries(museumRecords).every(([id, weight]) => Object.hasOwn(mineralsById, id) && Number.isFinite(weight) && weight >= (CONFIG.legacyBalance.minWeights[id] ?? mineralsById[id].minW) && weight <= maxStoneWeight(mineralsById[id]) + 1e-10)) return null;
  const museumMilestones = raw.museumMilestones === undefined ? CONFIG.museumMilestones.filter(milestone => museum.length >= milestone.count).map(milestone => milestone.count) : raw.museumMilestones;
  if (!Array.isArray(museumMilestones) || new Set(museumMilestones).size !== museumMilestones.length || !museumMilestones.every(count => CONFIG.museumMilestones.some(milestone => milestone.count === count && museum.length >= count))) return null;
  const museumCarry = prePrestige || raw.museumCarry === undefined ? null : raw.museumCarry;
  if (museumCarry !== null) {
    if (!prestigeCount || !Number.isInteger(museumCarry.count) || museumCarry.count < 1 || museumCarry.count > museum.length || !Number.isFinite(museumCarry.bonus)) return null;
    const exhibits = museum.slice(0, museumCarry.count), { appraiser, patron } = CONFIG.skills;
    const maxPerType = Math.max(CONFIG.legacyBalance.museumPerTypeMax, appraiser.effects.museumPerType * appraiser.max);
    if (museumCarry.bonus < Math.min(CONFIG.museumCollectionCap, exhibitBonus(exhibits, 0, 0)) || museumCarry.bonus > exhibitBonus(exhibits, maxPerType, patron.effects.museumBoost * patron.max) + 1e-10) return null;
  }
  const validSpecimen = stone => validStone(stone, workshop.jewelerTaste);
  if (!Array.isArray(raw.showcase) || raw.showcase.length > CONFIG.minerals.length || !raw.showcase.every(validSpecimen) || new Set(raw.showcase.map(stone => stone.type)).size !== raw.showcase.length || (raw.best !== null && !validSpecimen(raw.best))) return null;
  const terminalDepth = CONFIG.skills.abyss.effects.depth;
  if (!Number.isSafeInteger(raw.depth) || raw.depth < 1 || !Number.isInteger(raw.depthBreaks) || raw.depthBreaks < 0
    || raw.depthBreaks > (preFaces ? CONFIG.breaksPerDepth : breaksForDepth(raw.depth)) || (!preFaces && raw.depth > terminalDepth)) return null;
  const depth = Math.min(raw.depth, terminalDepth);
  const restoredStats = recomputeStats({ ...raw, depth, skills, museum, museumCarry, artifacts, workshop, achievements: new Set(), legacyEconomyBonus: false });
  // Купленное раньше Ядро не отнимает уже достигнутую глубину, но не открывает следующий спуск.
  const depthLimit = legacy ? legacyDepthLimit(savedSkills) : !prestigeCount && skills.core && (preFaces || raw.stats?.maxDepth >= depth) ? (preFaces ? Infinity : terminalDepth) : restoredStats.maxDepth;
  const formerSlots = prestigeCount ? CONFIG.skills.shelves.max - skills.shelves : 0;
  if (raw.showcase.length > restoredStats.showcaseSlots + formerSlots || raw.depth > depthLimit) return null;
  // Старый счётчик жилы может быть выше нового интервала: остаток уйдёт в следующую жилу.
  if (!Number.isSafeInteger(raw.totalBreaks) || raw.totalBreaks < 0 || !Number.isInteger(raw.epicBreaks) || raw.epicBreaks < 0 || raw.epicBreaks >= CONFIG.skills.vein.effects.epicEvery
    || !Number.isInteger(raw.veinBreaks) || raw.veinBreaks < 0 || raw.veinBreaks >= CONFIG.skills.core.effects.veinEvery) return null;
  const zaboiBreaks = Object.fromEntries(zaboiIds.map(id => [id, raw.zaboiBreaks === undefined ? id === "soft" ? raw.totalBreaks : 0 : raw.zaboiBreaks?.[id]]));
  const breakCounts = Object.values(zaboiBreaks);
  if (!breakCounts.every(count => Number.isSafeInteger(count) && count >= 0) || breakCounts.reduce((sum, count) => sum + count, 0) !== raw.totalBreaks) return null;
  if (typeof raw.autoSell !== "boolean" || (raw.autoSell && !restoredStats.autoSellUnlocked)) return null;
  const savedRock = raw.rock, savedHits = legacy ? legacyRockHits(raw.depth) : preFaces ? raw.depth === 1 ? 4 : Math.min(30, 4 + raw.depth)
    : raw.balanceVersion === 3 ? rockHitsFor(zaboi, restoredStats.permanent.sharpPick, 1) : restoredStats.maxHits;
  if (!savedRock || !Number.isInteger(savedRock.hp) || savedRock.hp < 0 || savedRock.hp > savedHits || !Number.isInteger(savedRock.seed) || savedRock.seed < 0 || savedRock.seed > 4294967295 || savedRock.crackStage !== crackStageFor(savedRock.hp, savedHits)) return null;
  const hp = Math.ceil(savedRock.hp * restoredStats.maxHits / savedHits);
  const rock = { hp, seed: savedRock.seed, crackStage: crackStageFor(hp, restoredStats.maxHits) };
  if (pendingArtifact && rock.hp !== 0) return null;
  const finds = raw.finds;
  if (finds !== null && (!finds || !Array.isArray(finds.stones) || finds.stones.length < 1 || finds.stones.length > 3 || !finds.stones.every(validSpecimen) || !Number.isInteger(finds.index) || finds.index < 0 || finds.index >= finds.stones.length || rock.hp !== 0)) return null;
  if (raw.showcase.some(stone => stone.cut?.phase === "cutting") || raw.best?.cut?.phase === "cutting") return null;
  const stones = prestigeCount ? finds?.stones ?? [] : [...raw.showcase, ...(raw.best ? [raw.best] : []), ...(finds ? finds.stones : [])];
  if (stones.some(stone => !zaboiUnlocked(stone.zaboi ?? "soft", skills))) return null;
  if (stones.some(stone => stone.cut && (!restoredStats.cuttingUnlocked || (stone.cut.retryUsed && !restoredStats.cutRetryUnlocked)))) return null;
  if (finds && finds.stones.some((stone, index) => stone.cut?.phase === "cutting" && index !== finds.index)) return null;
  const lifetime = raw.stats === undefined ? restoreLifetimeStats({ ...raw, skills: savedSkills, cuts, perfectCuts, museum, museumRecords, artifacts }) : validateLifetimeStats(raw.stats);
  if (!lifetime) return null;
  lifetime.maxDepth = Math.max(lifetime.maxDepth, raw.depth);
  const artifactLevels = Object.values(artifacts), totalArtifactLevels = artifactLevels.reduce((sum, level) => sum + level, 0);
  if (raw.stats?.artifactsFound === undefined) lifetime.artifactsFound = totalArtifactLevels;
  if (raw.stats?.artifactCount === undefined) lifetime.artifactCount = artifactLevels.length;
  if (raw.stats?.maxArtifactLevel === undefined) lifetime.maxArtifactLevel = Math.max(0, ...artifactLevels);
  if (lifetime.artifactsFound < artifactLevels.length || lifetime.artifactCount !== artifactLevels.length || lifetime.maxArtifactLevel !== Math.max(0, ...artifactLevels)
    || lifetime.artifactBreaks > raw.totalBreaks || lifetime.echoHits >= (restoredStats.echoEvery || 1)) return null;
  const achievementIds = raw.achievements instanceof Set ? [...raw.achievements] : raw.achievements === undefined ? [] : raw.achievements;
  const unseenAchievements = raw.unseenAchievements === undefined ? false : raw.unseenAchievements;
  if (!Array.isArray(achievementIds) || achievementIds.length > CONFIG.achievements.length || new Set(achievementIds).size !== achievementIds.length || typeof unseenAchievements !== "boolean"
    || !achievementIds.every(id => {
      const achievement = typeof id === "string" && Object.hasOwn(achievementsById, id) && achievementsById[id];
      return achievement && (achievement.check(lifetime, prestigeCount) || (achievement.legacyGoal && museum.length >= achievement.legacyGoal));
    })) return null;
  const oldEconomyComplete = achievementsByCategory.economy.every(achievement => achievement.prestige || achievementIds.includes(achievement.id));
  const legacyEconomyBonus = prePrestige ? oldEconomyComplete : raw.legacyEconomyBonus;
  const runStats = prePrestige ? { coins: Math.max(lifetime.coinsEarned, raw.coins), maxDepth: lifetime.maxDepth } : raw.runStats;
  const runBreaks = prePrestige ? raw.totalBreaks : raw.runBreaks;
  const pendingAchievementCoins = prePrestige ? 0 : raw.pendingAchievementCoins;
  if (!runStats || !Number.isSafeInteger(runStats.coins) || runStats.coins < 0 || !Number.isSafeInteger(runStats.maxDepth) || runStats.maxDepth < depth
    || runStats.maxDepth > (prestigeCount ? terminalDepth : Math.max(terminalDepth, lifetime.maxDepth))
    || !Number.isSafeInteger(runBreaks) || runBreaks < 0 || runBreaks > raw.totalBreaks || (!prestigeCount && runBreaks !== raw.totalBreaks)
    || typeof legacyEconomyBonus !== "boolean" || (legacyEconomyBonus && !oldEconomyComplete)
    || !Number.isSafeInteger(pendingAchievementCoins) || pendingAchievementCoins < 0 || (pendingAchievementCoins > 0 && (!prestigeCount || runBreaks
      || pendingAchievementCoins > achievementIds.reduce((sum, id) => {
        const entry = achievementsById[id];
        return sum + (entry.prestige || entry.category === "depth" ? entry.reward : 0);
      }, 0)))) return null;
  const lastSeen = Number.isSafeInteger(raw.lastSeen) && raw.lastSeen >= 0 ? raw.lastSeen : null;
  const offlineMs = restoredStats.drillEnabled && Number.isSafeInteger(raw.offlineMs) && raw.offlineMs > 0 ? Math.min(CONFIG.offline.maxMs, raw.offlineMs) : 0;
  const saleHistory = Object.fromEntries(zaboiIds.map(id => [id, validateSaleRing(raw.saleHistory?.[id] ?? (id === "soft" ? raw.saleHistory : undefined))]));
  const { step, done } = raw.tutorial ?? {};
  const tutorial = Number.isInteger(step) && step >= 0 && step < CONFIG.tutorial.length && typeof done === "boolean"
    ? { step, done } : { step: 0, done: true };
  return {
    version: SAVE_VERSION, balanceVersion: CONFIG.balanceVersion, treeHintSeen, coins: raw.coins, tutorial,
    crystals, prestigeCount, workshop, runStats: { coins: runStats.coins, maxDepth: runStats.maxDepth }, runBreaks, pendingAchievementCoins, legacyEconomyBonus,
    lastSeen, offlineMs, saleHistory, expedition: { day: expedition.day, best: expedition.best },
    skills, zaboi, zaboiBreaks,
    depth, depthBreaks: raw.depthBreaks, totalBreaks: raw.totalBreaks, epicBreaks: raw.epicBreaks, veinBreaks: raw.veinBreaks,
    rock: { hp: rock.hp, seed: rock.seed, crackStage: rock.crackStage },
    showcase: raw.showcase.map(copyStone), autoSell: raw.autoSell, autoSellFilter: validateAutoSellFilter(raw.autoSellFilter), best: raw.best ? copyStone(raw.best) : null,
    finds: finds ? { stones: finds.stones.map(copyStone), index: finds.index } : null, cuts, perfectCuts,
    museum: [...museum], museumRecords: { ...museumRecords }, museumMilestones: [...museumMilestones], museumCarry: museumCarry && { count: museumCarry.count, bonus: museumCarry.bonus },
    artifacts: { ...artifacts }, pendingArtifact, unseenArtifacts, artifactDust, dustBreaks,
     stats: lifetime, achievements: new Set(achievementIds), unseenAchievements, audio: validateAudioSettings(raw.audio),
     settings: { lang: ["ru", "en"].includes(raw.settings?.lang) ? raw.settings.lang : "auto" }
  };
}

function migrateLegacySave(raw) {
  if (!Number.isSafeInteger(raw.coins) || raw.coins < 0 || !Array.isArray(raw.inventory) || raw.inventory.length > 30 || !raw.inventory.every(stone => validStone(stone, 0)) || (raw.best !== null && !validStone(raw.best, 0))) return null;
  const restored = newSaveState();
  restored.version = 3;
  delete restored.balanceVersion;
  delete restored.tutorial;
  restored.rock = freshRock(CONFIG.legacyBalance.baseHits);
  restored.coins = raw.coins;
  const refund = (base, growth, from, to) => {
    for (let level = from; level < to; level++) creditCoins(Math.round(base * Math.pow(growth, level)), restored);
  };
  const validLevel = level => Number.isInteger(level) && level >= 0 && level <= 96;
  if (raw.version === 1) {
    if (!raw.upgrades || typeof raw.upgrades !== "object" || Array.isArray(raw.upgrades)) return null;
    const legacy = [
      { old: "pickaxe", skill: "sharpen", base: 50, growth: 1.55 },
      { old: "luck", skill: "guide", base: 80, growth: 1.6 },
      { old: "backpack", base: 120, growth: 1.8 },
      { old: "drill", skill: "drill", base: 400, growth: 1.9 }
    ];
    for (const config of legacy) {
      const level = raw.upgrades[config.old];
      if (!validLevel(level) || (config.old === "backpack" && level > 10)) return null;
      const kept = config.skill ? Math.min(level, previousSkillMax(config.skill)) : 0;
      if (config.skill) restored.skills[config.skill] = kept;
      refund(config.base, config.growth, kept, level);
    }
  } else {
    if (!raw.skills || typeof raw.skills !== "object" || Array.isArray(raw.skills)) return null;
    for (const [id, level] of Object.entries(raw.skills)) {
      if (!validLevel(level) || (!Object.hasOwn(CONFIG.legacyBalance.skills, id) && id !== "backpack")) return null;
      if (id === "backpack") { refund(120, 1.8, 0, level); continue; }
      const config = CONFIG.legacyBalance.skills[id], kept = Math.min(level, config.max ?? previousSkillMax(id));
      restored.skills[id] = kept;
      refund(config.base, id === "drill" ? 1.9 : config.growth, kept, level);
    }
    // Новые промежуточные узлы не должны закрыть уже купленные старые навыки.
    const restorePrerequisite = id => {
      const previous = CONFIG.legacyBalance.skills[id].requires;
      if (previous) { restored.skills[previous] = Math.max(1, restored.skills[previous]); restorePrerequisite(previous); }
    };
    Object.keys(CONFIG.skills).forEach(id => { if (restored.skills[id]) restorePrerequisite(id); });
    if (!Number.isInteger(raw.depth) || raw.depth < 1 || raw.depth > legacyDepthLimit(restored.skills) || !Number.isInteger(raw.depthBreaks) || raw.depthBreaks < 0 || raw.depthBreaks > CONFIG.breaksPerDepth) return null;
    restored.depth = raw.depth; restored.depthBreaks = raw.depthBreaks;
    restored.totalBreaks = (raw.depth - 1) * CONFIG.breaksPerDepth + raw.depthBreaks;
    restored.zaboiBreaks.soft = restored.totalBreaks;
    const oldRock = raw.rock, maxHits = legacyRockHits(raw.depth);
    if (!oldRock || !Number.isInteger(oldRock.hp) || oldRock.hp < 0 || oldRock.hp > maxHits || !Number.isInteger(oldRock.seed) || oldRock.seed < 0 || oldRock.seed > 4294967295) return null;
    restored.rock = { hp: oldRock.hp, seed: oldRock.seed, crackStage: crackStageFor(oldRock.hp, maxHits) };
  }
  restored.best = raw.best ? copyStone(raw.best) : null;
  // При одноразовой продаже старого инвентаря сохраняем курс до ребаланса.
  const current = recomputeStats(restored), { steel, hammer } = restored.skills;
  const currentTool = 1 + CONFIG.skills.steel.effects.sale * steel + CONFIG.skills.hammer.effects.sale * hammer;
  const depthMultiplier = current.depthPart - current.depthBonus;
  const multiplier = current.saleMultiplier / (currentTool * current.depthPart) * depthMultiplier * (1 + 0.25 * steel + 0.2 * hammer) * (1 + current.depthBonus / 0.8) * 2;
  const oldStonePrice = stone => {
    const pricePerGram = CONFIG.legacyBalance.prices[stone.type];
    return stonePrice(stone, multiplier, 0, pricePerGram === undefined ? undefined : { pricePerGram });
  };
  for (const stone of raw.inventory) {
    const value = oldStonePrice(stone), best = restored.best ? oldStonePrice(restored.best) : 0;
    creditCoins(value, restored);
    if (value > best || (value === best && stone.weight > restored.best.weight)) {
      restored.best = copyStone(stone);
    }
  }
  restored.stats = restoreLifetimeStats(restored, raw.inventory);
  return validateSave(restored);
}
