"use strict";

const SAVE_VERSION = 3;

function serializeSave(state = saveState, indent) {
  return JSON.stringify(state, (_key, value) => value instanceof Set ? [...value] : value, indent);
}

function decodeSave(text) {
  let raw;
  try { raw = JSON.parse(text); }
  catch (_) { return { error: "Файл не содержит корректный JSON." }; }
  if (!raw || !Number.isInteger(raw.version)) return { error: "Это не сохранение «Шахты»." };
  if (![1, 2, SAVE_VERSION].includes(raw.version) || (raw.balanceVersion !== undefined && raw.balanceVersion !== CONFIG.balanceVersion)) {
    return { error: "Версия сохранения не поддерживается этой сборкой." };
  }
  try {
    const data = validateSave(raw);
    if (data) return { raw, data };
  } catch (_) { /* У повреждённого сейва могут быть произвольные поля. */ }
  return { error: "Структура сохранения повреждена или не относится к «Шахте»." };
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
      : raw.artifacts === undefined || raw.stats.artifactBreaks === undefined ? ".pre-artifacts-backup" : "";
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

  return { save, load, clear, hasStorage, get blocked() { return blocked; }, get migrated() { return migrated; } };
})();

function restoreRunStats(state, extraStones = [], legacy = false) {
  const restored = newRunStats();
  const stones = [...state.showcase, ...(state.best ? [state.best] : []), ...(state.finds?.stones || []), ...extraStones];
  const specimens = [...new Map(stones.map(stone => [`${stone.type}:${stone.seed}:${stone.weight}`, stone])).values()];
  restored.foundTypes = new Set([...state.museum, ...Object.keys(state.museumRecords), ...stones.map(stone => stone.type)]);
  // Для старого сейва известна лишь нижняя граница дохода и числа находок.
  for (const id of restored.foundTypes) restored.byRarity[mineralsById[id].rarity] += Math.max(1, specimens.filter(stone => stone.type === id).length);
  let invested = 0;
  for (const [id, level] of Object.entries(state.skills)) {
    const old = CONFIG.legacyBalance.skills[id];
    for (let i = 0; i < level; i++) invested += legacy ? Math.round(old.base * Math.pow(old.growth, i)) : skillCost(id, i);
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

function validateRunStats(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const counters = ["breaks", "coinsEarned", "cuts", "perfectCuts", "maxDepth", "museumCount"];
  if (!counters.every(key => Number.isSafeInteger(raw[key]) && raw[key] >= 0) || raw.maxDepth < 1 || raw.perfectCuts > raw.cuts || raw.museumCount > CONFIG.minerals.length
    || typeof raw.shelfFirst !== "boolean" || !Number.isFinite(raw.bestWeight) || raw.bestWeight < 0) return null;
  if (!raw.byRarity || typeof raw.byRarity !== "object" || Array.isArray(raw.byRarity) || !rarityOrder.every(rarity => Number.isSafeInteger(raw.byRarity[rarity]) && raw.byRarity[rarity] >= 0)) return null;
  const foundTypes = raw.foundTypes instanceof Set ? [...raw.foundTypes] : raw.foundTypes;
  if (!Array.isArray(foundTypes) || foundTypes.length > CONFIG.minerals.length || new Set(foundTypes).size !== foundTypes.length || !foundTypes.every(id => typeof id === "string" && Object.hasOwn(mineralsById, id))) return null;
  const artifactStats = { artifactsFound: raw.artifactsFound === undefined ? 0 : raw.artifactsFound,
    artifactBreaks: raw.artifactBreaks === undefined ? Math.min(CONFIG.artifactGuarantee, raw.breaks) : raw.artifactBreaks,
    artifactCount: raw.artifactCount === undefined ? 0 : raw.artifactCount, maxArtifactLevel: raw.maxArtifactLevel === undefined ? 0 : raw.maxArtifactLevel,
    echoHits: raw.echoHits === undefined ? 0 : raw.echoHits };
  if (!Object.values(artifactStats).every(value => Number.isSafeInteger(value) && value >= 0) || artifactStats.artifactBreaks > CONFIG.artifactGuarantee
    || artifactStats.artifactCount > CONFIG.artifacts.length || artifactStats.maxArtifactLevel > 5 || artifactStats.echoHits >= artifactsById.echo.value(1)) return null;
  return { breaks: raw.breaks, coinsEarned: raw.coinsEarned, byRarity: Object.fromEntries(rarityOrder.map(rarity => [rarity, raw.byRarity[rarity]])), foundTypes: new Set(foundTypes),
    cuts: raw.cuts, perfectCuts: raw.perfectCuts, maxDepth: raw.maxDepth, shelfFirst: raw.shelfFirst, museumCount: raw.museumCount, bestWeight: raw.bestWeight, ...artifactStats };
}

function legacyRockHits(depth) {
  const old = CONFIG.legacyBalance;
  return Math.min(old.maxHits, old.baseHits + old.hitsPerDepth * (depth - 1));
}

function legacyDepthLimit(skills) {
  return Object.entries(CONFIG.legacyBalance.skills).reduce((limit, [id, config]) => skills[id] > 0 ? Math.max(limit, config.depth || 1) : limit, 1);
}

function validateSave(raw) {
  if (raw && (raw.version === 1 || raw.version === 2)) return migrateLegacySave(raw);
  if (!raw || raw.version !== SAVE_VERSION || !Number.isSafeInteger(raw.coins) || raw.coins < 0 || !raw.skills || typeof raw.skills !== "object" || Array.isArray(raw.skills)) return null;
  const legacy = raw.balanceVersion === undefined;
  const treeHintSeen = raw.treeHintSeen === undefined ? false : raw.treeHintSeen;
  if ((!legacy && raw.balanceVersion !== CONFIG.balanceVersion) || typeof treeHintSeen !== "boolean") return null;
  const savedSkills = Object.fromEntries(Object.entries(CONFIG.skills).map(([id, config]) => [id, raw.skills[id] === undefined && ["jeweler", "collector"].includes(config.branch) ? 0 : raw.skills[id]]));
  for (const [id, config] of Object.entries(CONFIG.skills)) {
    const level = savedSkills[id], max = legacy ? CONFIG.legacyBalance.skills[id].max ?? config.max : config.max;
    if (!Number.isInteger(level) || level < 0 || level > max || (level > 0 && !meetsSkillRequirement(id, savedSkills, legacy) && (legacy || !meetsSkillRequirement(id, savedSkills, true)))) return null;
  }
  const skills = { ...savedSkills };
  if (legacy) skills.patron *= CONFIG.skills.patron.max / CONFIG.legacyBalance.skills.patron.max;
  const artifacts = raw.artifacts === undefined ? {} : raw.artifacts;
  if (!artifacts || typeof artifacts !== "object" || Array.isArray(artifacts) || !Object.entries(artifacts).every(([id, level]) =>
    Object.hasOwn(artifactsById, id) && Number.isInteger(level) && level >= 1 && level <= artifactsById[id].max)) return null;
  const pendingArtifact = raw.pendingArtifact === undefined ? null : raw.pendingArtifact, unseenArtifacts = raw.unseenArtifacts === undefined ? false : raw.unseenArtifacts;
  if ((pendingArtifact !== null && (typeof pendingArtifact !== "string" || !Object.hasOwn(artifactsById, pendingArtifact))) || typeof unseenArtifacts !== "boolean") return null;
  const cuts = raw.cuts === undefined ? 0 : raw.cuts, perfectCuts = raw.perfectCuts === undefined ? 0 : raw.perfectCuts;
  if (!Number.isSafeInteger(cuts) || cuts < 0 || !Number.isSafeInteger(perfectCuts) || perfectCuts < 0 || perfectCuts > cuts) return null;
  const museum = raw.museum === undefined ? [] : raw.museum;
  if (!Array.isArray(museum) || museum.length > CONFIG.minerals.length || !museum.every(id => typeof id === "string" && Object.hasOwn(mineralsById, id)) || new Set(museum).size !== museum.length || (museum.length > 0 && !skills.mineralCatalog)) return null;
  const museumRecords = raw.museumRecords === undefined ? {} : raw.museumRecords;
  if (!museumRecords || typeof museumRecords !== "object" || Array.isArray(museumRecords) || !Object.entries(museumRecords).every(([id, weight]) => Object.hasOwn(mineralsById, id) && Number.isFinite(weight) && weight >= (CONFIG.legacyBalance.minWeights[id] ?? mineralsById[id].minW) && weight <= maxStoneWeight(mineralsById[id]) + 1e-10)) return null;
  const museumMilestones = raw.museumMilestones === undefined ? CONFIG.museumMilestones.filter(milestone => museum.length >= milestone.count).map(milestone => milestone.count) : raw.museumMilestones;
  if (!Array.isArray(museumMilestones) || new Set(museumMilestones).size !== museumMilestones.length || !museumMilestones.every(count => CONFIG.museumMilestones.some(milestone => milestone.count === count && museum.length >= count))) return null;
  if (!Array.isArray(raw.showcase) || raw.showcase.length > CONFIG.minerals.length || !raw.showcase.every(validStone) || new Set(raw.showcase.map(stone => stone.type)).size !== raw.showcase.length || (raw.best !== null && !validStone(raw.best))) return null;
  if (!Number.isSafeInteger(raw.depth) || raw.depth < 1 || !Number.isInteger(raw.depthBreaks) || raw.depthBreaks < 0 || raw.depthBreaks > CONFIG.breaksPerDepth) return null;
  const restoredStats = recomputeStats({ ...raw, skills, museum, artifacts, achievements: new Set() });
  if (raw.showcase.length > restoredStats.showcaseSlots || raw.depth > (legacy ? legacyDepthLimit(savedSkills) : restoredStats.maxDepth)) return null;
  if (!Number.isSafeInteger(raw.totalBreaks) || raw.totalBreaks < 0 || !Number.isInteger(raw.epicBreaks) || raw.epicBreaks < 0 || raw.epicBreaks >= 120 || !Number.isInteger(raw.veinBreaks) || raw.veinBreaks < 0 || raw.veinBreaks >= 25) return null;
  if (typeof raw.autoSell !== "boolean" || (raw.autoSell && !restoredStats.autoSellUnlocked)) return null;
  const savedRock = raw.rock, savedHits = legacy ? legacyRockHits(raw.depth) : restoredStats.maxHits;
  if (!savedRock || !Number.isInteger(savedRock.hp) || savedRock.hp < 0 || savedRock.hp > savedHits || !Number.isInteger(savedRock.seed) || savedRock.seed < 0 || savedRock.seed > 4294967295 || savedRock.crackStage !== crackStageFor(savedRock.hp, savedHits)) return null;
  const hp = legacy ? Math.ceil(savedRock.hp * restoredStats.maxHits / savedHits) : savedRock.hp;
  const rock = { hp, seed: savedRock.seed, crackStage: crackStageFor(hp, restoredStats.maxHits) };
  if (pendingArtifact && rock.hp !== 0) return null;
  const finds = raw.finds;
  if (finds !== null && (!finds || !Array.isArray(finds.stones) || finds.stones.length < 1 || finds.stones.length > 3 || !finds.stones.every(validStone) || !Number.isInteger(finds.index) || finds.index < 0 || finds.index >= finds.stones.length || rock.hp !== 0)) return null;
  if (raw.showcase.some(stone => stone.cut?.phase === "cutting") || raw.best?.cut?.phase === "cutting") return null;
  const stones = [...raw.showcase, ...(raw.best ? [raw.best] : []), ...(finds ? finds.stones : [])];
  if (stones.some(stone => stone.cut && (!restoredStats.cuttingUnlocked || (stone.cut.retryUsed && !restoredStats.cutRetryUnlocked)))) return null;
  if (finds && finds.stones.some((stone, index) => stone.cut?.phase === "cutting" && index !== finds.index)) return null;
  const runStats = raw.stats === undefined ? restoreRunStats({ ...raw, skills: savedSkills, cuts, perfectCuts, museum, museumRecords, artifacts }, [], legacy) : validateRunStats(raw.stats);
  if (!runStats) return null;
  const artifactLevels = Object.values(artifacts), totalArtifactLevels = artifactLevels.reduce((sum, level) => sum + level, 0);
  if (raw.stats?.artifactsFound === undefined) runStats.artifactsFound = totalArtifactLevels;
  if (raw.stats?.artifactCount === undefined) runStats.artifactCount = artifactLevels.length;
  if (raw.stats?.maxArtifactLevel === undefined) runStats.maxArtifactLevel = Math.max(0, ...artifactLevels);
  if (runStats.artifactsFound < totalArtifactLevels || runStats.artifactCount !== artifactLevels.length || runStats.maxArtifactLevel !== Math.max(0, ...artifactLevels)
    || runStats.artifactBreaks > raw.totalBreaks || runStats.echoHits >= (restoredStats.echoEvery || 1)) return null;
  const achievementIds = raw.achievements instanceof Set ? [...raw.achievements] : raw.achievements === undefined ? [] : raw.achievements;
  const unseenAchievements = raw.unseenAchievements === undefined ? false : raw.unseenAchievements;
  if (!Array.isArray(achievementIds) || achievementIds.length > CONFIG.achievements.length || new Set(achievementIds).size !== achievementIds.length || typeof unseenAchievements !== "boolean"
    || !achievementIds.every(id => typeof id === "string" && Object.hasOwn(achievementsById, id) && achievementsById[id].check(runStats))) return null;
  return {
    version: SAVE_VERSION, balanceVersion: CONFIG.balanceVersion, treeHintSeen, coins: raw.coins,
    skills,
    depth: raw.depth, depthBreaks: raw.depthBreaks, totalBreaks: raw.totalBreaks, epicBreaks: raw.epicBreaks, veinBreaks: raw.veinBreaks,
    rock: { hp: rock.hp, seed: rock.seed, crackStage: rock.crackStage },
    showcase: raw.showcase.map(copyStone), autoSell: raw.autoSell, best: raw.best ? copyStone(raw.best) : null,
    finds: finds ? { stones: finds.stones.map(copyStone), index: finds.index } : null, cuts, perfectCuts,
    museum: [...museum], museumRecords: { ...museumRecords }, museumMilestones: [...museumMilestones],
    artifacts: { ...artifacts }, pendingArtifact, unseenArtifacts,
    stats: runStats, achievements: new Set(achievementIds), unseenAchievements
  };
}

function migrateLegacySave(raw) {
  if (!Number.isSafeInteger(raw.coins) || raw.coins < 0 || !Array.isArray(raw.inventory) || raw.inventory.length > 30 || !raw.inventory.every(validStone) || (raw.best !== null && !validStone(raw.best))) return null;
  const restored = newSaveState();
  delete restored.balanceVersion;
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
      const kept = config.skill ? Math.min(level, CONFIG.skills[config.skill].max) : 0;
      if (config.skill) restored.skills[config.skill] = kept;
      refund(config.base, config.growth, kept, level);
    }
  } else {
    if (!raw.skills || typeof raw.skills !== "object" || Array.isArray(raw.skills)) return null;
    for (const [id, level] of Object.entries(raw.skills)) {
      if (!validLevel(level) || (!Object.hasOwn(CONFIG.skills, id) && id !== "backpack")) return null;
      if (id === "backpack") { refund(120, 1.8, 0, level); continue; }
      const config = CONFIG.legacyBalance.skills[id], kept = Math.min(level, config.max ?? CONFIG.skills[id].max);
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
    const oldRock = raw.rock, maxHits = legacyRockHits(raw.depth);
    if (!oldRock || !Number.isInteger(oldRock.hp) || oldRock.hp < 0 || oldRock.hp > maxHits || !Number.isInteger(oldRock.seed) || oldRock.seed < 0 || oldRock.seed > 4294967295) return null;
    restored.rock = { hp: oldRock.hp, seed: oldRock.seed, crackStage: crackStageFor(oldRock.hp, maxHits) };
  }
  restored.best = raw.best ? copyStone(raw.best) : null;
  const multiplier = recomputeStats(restored).saleMultiplier;
  for (const stone of raw.inventory) {
    creditCoins(stonePrice(stone, multiplier, 0), restored);
    if (!restored.best || stonePrice(stone, multiplier, 0) > stonePrice(restored.best, multiplier, 0) || (stonePrice(stone, multiplier, 0) === stonePrice(restored.best, multiplier, 0) && stone.weight > restored.best.weight)) {
      restored.best = copyStone(stone);
    }
  }
  restored.stats = restoreRunStats(restored, raw.inventory, true);
  return validateSave(restored);
}
