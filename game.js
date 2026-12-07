    "use strict";

    function newSaveState(random = Math.random) {
      return {
        version: SAVE_VERSION, balanceVersion: CONFIG.balanceVersion, treeHintSeen: false, coins: 0,
        tutorial: { step: 0, done: false },
        crystals: 0, prestigeCount: 0, workshop: Object.fromEntries(Object.keys(CONFIG.workshop).map(id => [id, 0])),
        runStats: { coins: 0, maxDepth: 1 }, runBreaks: 0, pendingAchievementCoins: 0, legacyEconomyBonus: false,
        lastSeen: null, offlineMs: 0, saleHistory: Object.fromEntries(zaboiIds.map(id => [id, { prices: [], next: 0 }])),
        expedition: { day: "", best: 0 },
        skills: Object.fromEntries(Object.keys(CONFIG.skills).map(id => [id, 0])),
        zaboi: "soft", zaboiBreaks: Object.fromEntries(zaboiIds.map(id => [id, 0])),
        depth: 1, depthBreaks: 0, totalBreaks: 0, epicBreaks: 0, veinBreaks: 0,
        rock: freshRock(rockHitsFor("soft", 0, 1), random), showcase: [], autoSell: false, autoSellFilter: validateAutoSellFilter(), best: null, finds: null, cuts: 0, perfectCuts: 0,
        museum: [], museumRecords: {}, museumMilestones: [], museumCarry: null,
        artifacts: {}, pendingArtifact: null, unseenArtifacts: false, artifactDust: 0, dustBreaks: 0,
        stats: newLifetimeStats(), achievements: new Set(), unseenAchievements: false, audio: { ...CONFIG.audio.defaults },
        settings: { lang: "auto" }
      };
    }

    function freshRock(hits, random = Math.random) {
      return { hp: hits, seed: Math.floor(random() * 4294967296) >>> 0, crackStage: 0 };
    }

    function zaboiUnlocked(id, skills) {
      return typeof id === "string" && Object.hasOwn(CONFIG.zaboi, id) && (!CONFIG.zaboi[id].skill || skills[CONFIG.zaboi[id].skill] > 0);
    }

    function rockHitsFor(id, reduction, depth) {
      return Math.max(2, CONFIG.zaboi[id].hits + Math.min(8, Math.floor((depth - 1) / 3)) - reduction);
    }

    function breaksForDepth(depth) {
      return depth < CONFIG.veinMinDepth ? CONFIG.breaksPerDepth : CONFIG.deepBreaksPerDepth;
    }

    function veinInterval(depth) {
      return depth < CONFIG.veinMinDepth ? 0 : depth === CONFIG.veinMinDepth ? CONFIG.skills.core.effects.veinEvery : CONFIG.deepVeinEvery;
    }

    function crackStageFor(hp, maxHits) {
      // Последний целый сегмент всегда показывает глубокую трещину.
      if (hp <= Math.max(1, maxHits * 0.15)) return 3;
      if (hp <= maxHits * 0.35) return 2;
      if (hp <= maxHits * 0.60) return 1;
      return 0;
    }

    function applyRockDamage(rock, damage, maxHits) {
      rock.hp = Math.max(0, rock.hp - damage);
      rock.crackStage = Math.max(rock.crackStage, crackStageFor(rock.hp, maxHits));
      return rock.hp === 0;
    }

    function drillDamage(damage) {
      return Math.max(1, Math.floor(damage / 3));
    }

    function strikeRock(state = saveState, currentStats = recomputeStats(state), source = "tap") {
      if (state.rock.hp === 0) return { broken: false, echo: false };
      let echo = false;
      if (currentStats.echoEvery) {
        state.stats.echoHits++;
        echo = state.stats.echoHits >= currentStats.echoEvery;
        if (echo) state.stats.echoHits = 0;
      }
      const damage = source === "drill" ? drillDamage(currentStats.damage) : currentStats.damage;
      return { broken: applyRockDamage(state.rock, damage * (echo ? 2 : 1), currentStats.maxHits), echo };
    }

    function drillHitsPerBreak(current, echoHits) {
      if (!current.echoEvery) return Math.ceil(current.maxHits / drillDamage(current.damage));
      // Среднее по циклу Эха с учётом лишнего урона на добивающем ударе.
      const sample = { rock: null, stats: { echoHits } }, seen = new Map();
      let hits = 0, breaks = 0;
      for (; !seen.has(sample.stats.echoHits); breaks++) {
        seen.set(sample.stats.echoHits, { hits, breaks });
        sample.rock = { hp: current.maxHits, crackStage: 0 };
        do { hits++; } while (!strikeRock(sample, current, "drill").broken);
      }
      const start = seen.get(sample.stats.echoHits);
      return (hits - start.hits) / (breaks - start.breaks);
    }

    function calculateOfflineReward(state, current = recomputeStats(state)) {
      const { efficiency, maxMs, minMs } = CONFIG.offline;
      const elapsed = Math.min(state.offlineMs, maxMs), limit = current.offlineLimitHours * HOUR_MS;
      if (!current.drillEnabled || elapsed < minMs) return null;
      // Считаем темп на текущей глубине, не меняя породу, счётчики жил и прогресс забоя.
      const breakSeconds = drillHitsPerBreak(current, state.stats.echoHits) * current.drillPeriod / current.drillCount + CONFIG.respawnDelay;
      const breaks = Math.floor(Math.min(elapsed, limit) / 1000 * efficiency / breakSeconds);
      if (!breaks) return null;
      const regularStones = 1 + current.doubleChance;
      const veinShare = current.veinEvery ? 1 / current.veinEvery : 0;
      const stones = Math.floor(breaks * (regularStones + (CONFIG.veinStones - regularStones) * veinShare));
      const { prices } = state.saleHistory[current.zaboi];
      const price = prices.length ? prices.reduce((sum, value) => sum + value, 0) / prices.length : expectedStonePrice(current);
      return { elapsed, breaks, stones, coins: coinIncome(stones * price, current.incomeMultiplier), capped: elapsed >= limit };
    }

    function recordDustBreaks(state, breaks = 1) {
      const { minDepth, breaksPerDust } = CONFIG.artifactDust;
      if (state.depth < minDepth) return false;
      state.dustBreaks += breaks;
      if (state.dustBreaks < breaksPerDust) return false;
      const before = state.artifactDust;
      state.artifactDust = Math.min(Number.MAX_SAFE_INTEGER, before + Math.floor(state.dustBreaks / breaksPerDust));
      state.dustBreaks %= breaksPerDust;
      return state.artifactDust > before;
    }

    let lastDustSound = -Infinity;
    function notifyArtifactDust() {
      updateArtifactDustDisplay();
      const now = performance.now();
      if (now - lastDustSound < 2000) return;
      lastDustSound = now;
      MineAudio.play("ui");
    }

    function recordBreak(state = saveState, currentStats = recomputeStats(state)) {
      const result = { descended: false, epic: false, vein: false, starter: state.runBreaks < CONFIG.starterBreaks, dustEarned: recordDustBreaks(state) };
      if (state.totalBreaks < Number.MAX_SAFE_INTEGER) { state.totalBreaks++; state.zaboiBreaks[currentStats.zaboi]++; }
      state.runBreaks = Math.min(Number.MAX_SAFE_INTEGER, state.runBreaks + 1);
      if (state.pendingAchievementCoins) {
        result.achievementCoins = coinIncome(state.pendingAchievementCoins, currentStats.incomeMultiplier);
        creditCoins(result.achievementCoins, state);
        state.pendingAchievementCoins = 0;
      }
      const needed = breaksForDepth(state.depth);
      state.depthBreaks = Math.min(needed, state.depthBreaks + 1);
      if (state.depthBreaks === needed && state.depth < currentStats.maxDepth) {
        state.depth++;
        state.depthBreaks = 0;
        result.descended = true;
      }
      if (currentStats.epicEvery) {
        state.epicBreaks = (state.epicBreaks + 1) % currentStats.epicEvery;
        result.epic = state.epicBreaks === 0;
      }
      const veinEvery = state.skills.core ? veinInterval(state.depth) : 0;
      if (veinEvery && ++state.veinBreaks >= veinEvery) { state.veinBreaks -= veinEvery; result.vein = true; }
      state.stats.breaks = Math.min(Number.MAX_SAFE_INTEGER, Math.max(state.totalBreaks, state.stats.breaks + 1));
      state.stats.maxDepth = Math.max(state.stats.maxDepth, state.depth);
      state.runStats.maxDepth = Math.max(state.runStats.maxDepth, state.depth);
      if (state.stats.artifactsFound === 0) state.stats.artifactBreaks = Math.min(CONFIG.artifactGuarantee, state.stats.artifactBreaks + 1);
      return result;
    }

    function rollRarity(chances, roll) {
      if (chances.mythic > 0 && roll >= 1 - chances.mythic) return "mythic";
      let cumulative = 0;
      for (const rarity of rarityOrder) {
        if (rarity === "legendary") break;
        cumulative += chances[rarity];
        if (roll < cumulative) return rarity;
      }
      return "legendary";
    }

    function weightAt(mineral, roll, starter = false) {
      const floor = starter ? CONFIG.starterWeightFloor : 0;
      return mineral.minW + (mineral.maxW - mineral.minW) * (floor + (1 - floor) * Math.pow(roll, CONFIG.weightExponent));
    }

    function dropPool(rolledTier, { unlockedTier, depthTier }, minimumTier = 0) {
      const cappedTier = Math.min(rolledTier, depthTier);
      const tier = cappedTier > geologyTiers ? cappedTier : Math.min(Math.max(minimumTier, cappedTier), unlockedTier, depthTier);
      return mineralsByTier[tier - 1];
    }

    function generateStone(currentStats = stats, random = Math.random, minimumTier = 0, starter = false) {
      const rolledTier = rarityOrder.indexOf(rollRarity(currentStats.chances, random())) + 1;
      const pool = dropPool(rolledTier, currentStats, minimumTier);
      const mineral = pool[Math.floor(random() * pool.length)];
      const stone = { type: mineral.id, weight: weightAt(mineral, random(), starter), seed: Math.floor(random() * 4294967296) >>> 0, zaboi: currentStats.zaboi };
      if (currentStats.heavyChance > 0 && random() < currentStats.heavyChance) stone.weight *= CONFIG.heavyMultiplier;
      stone.weight *= currentStats.weightMultiplier;
      return stone;
    }

    function rawStoneValue(mineral, weight, zaboi, multiplier) {
      return weight * mineral.pricePerGram * CONFIG.zaboi[zaboi].price * multiplier;
    }

    function expectedStonePrice(current) {
      const weightMultiplier = current.weightMultiplier * (1 + current.heavyChance * (CONFIG.heavyMultiplier - 1));
      return (1 + current.luckySaleChance) * rarityOrder.reduce((expected, rarity, index) => {
        const chance = current.chances[rarity];
        if (!chance) return expected;
        const pool = dropPool(index + 1, current);
        const sum = pool.reduce((value, mineral) => {
          const weight = mineral.minW + (mineral.maxW - mineral.minW) / (1 + CONFIG.weightExponent);
          return value + Math.max(1, rawStoneValue(mineral, weight * weightMultiplier, current.zaboi, current.saleMultiplier));
        }, 0);
        return expected + chance * sum / pool.length;
      }, 0);
    }

    function stonePrice(stone, multiplier = stats.saleMultiplier, achievementBonus = stats.achievementBonus, mineral = mineralsById[stone.type]) {
      // Меняется только бонус достижений; прежние бонусы огранённой базы остаются зафиксированными.
      if (stone.cut?.phase === "result") return Math.max(1, Math.round(stone.cut.basePrice * stone.cut.multiplier * (1 + achievementBonus) / (1 + (stone.cut.baseAchievementBonus || 0))));
      return Math.max(1, Math.round(rawStoneValue(mineral, stone.weight, stone.zaboi ?? "soft", multiplier)));
    }

    function stoneIncome(stone, current = stats) {
      return coinIncome(stonePrice(stone, current.saleMultiplier, current.achievementBonus), current.incomeMultiplier);
    }

    function sellStone(stone, state = saveState, currentStats = recomputeStats(state), random = Math.random) {
      const lucky = currentStats.luckySaleChance > 0 && random() < currentStats.luckySaleChance;
      const basePrice = stonePrice(stone, currentStats.saleMultiplier, currentStats.achievementBonus), factor = lucky ? 2 : 1;
      const value = coinIncome(basePrice * factor, currentStats.incomeMultiplier);
      creditCoins(value, state);
      const history = state.saleHistory[stone.zaboi ?? "soft"];
      // Оффлайн берёт прежние цены без «Наследия» и применяет его текущий уровень один раз.
      history.prices[history.next] = Math.min(Number.MAX_SAFE_INTEGER, basePrice * factor);
      history.next = (history.next + 1) % CONFIG.offline.historySize;
      if (DEBUG && state === saveState) { debugSession.sales++; debugSession.value += value; }
      return { value, lucky };
    }

    function cutFee(stone, currentStats = stats) {
      return Math.round((stone.cut?.basePrice ?? stonePrice(stone, currentStats.saleMultiplier, currentStats.achievementBonus)) * currentStats.cutFeeRate);
    }

    function cutMarkerAt(elapsed, currentStats = stats, speed = 1) {
      const phase = elapsed * speed / currentStats.cutPassSeconds % 2;
      return phase <= 1 ? phase : 2 - phase;
    }

    function cutOutcome(position, currentStats = stats) {
      const distance = Math.abs(position - 0.5);
      const quality = distance <= currentStats.cutIdealHalfWidth + 1e-10 ? "perfect" : distance <= currentStats.cutZoneWidth / 2 + 1e-10 ? "good"
        : distance <= currentStats.cutZoneWidth / 2 + CONFIG.cutting.roughMargin + 1e-10 ? "rough" : "chip";
      return { quality, multiplier: currentStats.cutMultipliers[quality] };
    }

    function coinIncome(value, multiplier) {
      return Math.min(Number.MAX_SAFE_INTEGER, Math.round(value * multiplier));
    }

    function creditCoins(value, state = saveState) {
      state.coins = Math.min(Number.MAX_SAFE_INTEGER, state.coins + value);
      state.stats.coinsEarned = Math.min(Number.MAX_SAFE_INTEGER, state.stats.coinsEarned + value);
      state.runStats.coins = Math.min(Number.MAX_SAFE_INTEGER, state.runStats.coins + value);
    }

    function recordFoundStone(stone, state = saveState) {
      const rarity = mineralsById[stone.type].rarity;
      state.stats.byRarity[rarity] = Math.min(Number.MAX_SAFE_INTEGER, state.stats.byRarity[rarity] + 1);
      state.stats.foundTypes.add(stone.type);
      state.stats.bestWeight = Math.max(state.stats.bestWeight, stone.weight);
    }

    function copyStone(stone) {
      const copy = { type: stone.type, weight: stone.weight, seed: stone.seed };
      if (stone.zaboi !== undefined) copy.zaboi = stone.zaboi;
      if (stone.run !== undefined) copy.run = stone.run;
      if (stone.cut) copy.cut = { phase: stone.cut.phase, basePrice: stone.cut.basePrice, quality: stone.cut.quality, multiplier: stone.cut.multiplier, retryUsed: stone.cut.retryUsed, position: stone.cut.position };
      if (stone.cut?.baseAchievementBonus !== undefined) copy.cut.baseAchievementBonus = stone.cut.baseAchievementBonus;
      return copy;
    }

    function validCut(cut, tasteLevel = CONFIG.workshop.jewelerTaste.max) {
      if (!cut || !["cutting", "result"].includes(cut.phase) || !Number.isSafeInteger(cut.basePrice) || cut.basePrice < 1 || typeof cut.retryUsed !== "boolean") return false;
      if (cut.baseAchievementBonus !== undefined && (!Number.isFinite(cut.baseAchievementBonus) || cut.baseAchievementBonus < 0 || cut.baseAchievementBonus > 0.1)) return false;
      if (cut.phase === "cutting") return cut.quality === null && cut.multiplier === 1 && cut.position === null;
      if (typeof cut.quality !== "string" || !Object.hasOwn(CONFIG.cutting.results, cut.quality) || !Number.isFinite(cut.position) || cut.position < 0 || cut.position > 1 || !Number.isFinite(cut.multiplier)) return false;
      const result = CONFIG.cutting.results[cut.quality];
      const matches = value => {
        for (let level = 0; level <= tasteLevel; level++) {
          if (Math.abs(value * (1 + CONFIG.workshop.jewelerTaste.value(level)) - cut.multiplier) < 1e-10) return true;
          // Уже завершённая огранка сохраняет прежние +10% за уровень.
          if (level <= 5 && Math.abs(value * (1 + 0.1 * level) - cut.multiplier) < 1e-10) return true;
        }
        return false;
      };
      if (cut.quality === "chip") return matches(result.multiplier) || matches(CONFIG.cutting.schemeChipMultiplier);
      const scheme = CONFIG.skills.diamondScheme, bonus = scheme.effects[cut.quality === "perfect" ? "cutPerfect" : "cutGood"] || 0;
      const bonuses = [bonus, ...(CONFIG.legacyBalance.cutBonuses[cut.quality] ?? [])];
      const seal = artifactsById["jeweler-seal"], artifactLevels = cut.quality === "perfect" ? seal.max : 0;
      return Array.from({ length: artifactLevels + 1 }, (_, artifactLevel) => result.multiplier * (1 + (artifactLevel ? seal.value(artifactLevel) : 0)))
        .some(base => Array.from({ length: scheme.max + 1 }, (_, level) => level).some(level => bonuses.some(value => matches(base + value * level))));
    }

    function maxStoneWeight(mineral, zaboi = "crystal") {
      const pocket = artifactsById["heavy-pocket"];
      const maxWeight = Math.max(mineral.maxW, CONFIG.legacyBalance.maxWeights[mineral.id] ?? 0);
      return maxWeight * CONFIG.heavyMultiplier * (CONFIG.zaboi[zaboi].weight * (1 + pocket.value(pocket.max)));
    }

    function validStone(stone, tasteLevel) {
      const mineral = typeof stone?.type === "string" && Object.hasOwn(mineralsById, stone.type) && mineralsById[stone.type];
      if (!mineral || (stone.zaboi !== undefined && (typeof stone.zaboi !== "string" || !Object.hasOwn(CONFIG.zaboi, stone.zaboi)))) return false;
      const zaboi = stone.zaboi ?? "soft";
      const minWeight = zaboi === "soft" ? CONFIG.legacyBalance.minWeights[mineral.id] ?? mineral.minW : mineral.minW * CONFIG.zaboi[zaboi].weight;
      return Number.isFinite(stone.weight) && stone.weight >= minWeight && stone.weight <= maxStoneWeight(mineral, zaboi) + 1e-10
        && Number.isInteger(stone.seed) && stone.seed >= 0 && stone.seed <= 4294967295
        && (stone.run === undefined || (Number.isSafeInteger(stone.run) && stone.run >= 0))
        && (stone.cut === undefined || validCut(stone.cut, tasteLevel));
    }

    function offerOfflineReward(since = null, now = Date.now()) {
      const elapsed = since === null ? 0 : now - since;
      if (stats.drillEnabled && elapsed >= CONFIG.offline.minMs) {
        saveState.offlineMs = Math.min(CONFIG.offline.maxMs, saveState.offlineMs + elapsed);
      }
      const reward = calculateOfflineReward(saveState, stats);
      if (!reward) { saveState.offlineMs = 0; return false; }
      renderOfflineReward(reward);
      if (ui.offlineOverlay.hidden) {
        offlineOpener = document.activeElement;
        openScreen(ui.offlineOverlay); ui.offlineOverlay.scrollTop = 0;
        ui.offlineClaim.focus({ preventScroll: true });
      }
      return true;
    }

    function renderOfflineReward(reward) {
      const minutes = Math.floor(reward.elapsed / 60000), hours = Math.floor(minutes / 60);
      ui.offlineTime.textContent = [hours >= 24 && t("unit.days", { value: Math.floor(hours / 24) }),
        hours % 24 && t("unit.hours", { value: hours % 24 }), minutes % 60 && t("unit.minutes", { value: minutes % 60 })].filter(Boolean).join(" ");
      ui.offlinePower.textContent = t("offline.power", { face: CONFIG.zaboi[stats.zaboi].name, efficiency: effectPercent(CONFIG.offline.efficiency) });
      ui.offlineStones.textContent = t("offline.stones", { count: formatNumber(reward.stones) });
      ui.offlineCoins.textContent = `◈ ${priceFormatter.format(reward.coins)}`;
      ui.offlineLimit.textContent = t("offline.limit", { hours: stats.offlineLimitHours });
      ui.offlineCap.textContent = reward.capped ? t("offline.cap") : "";
      ui.offlineCap.hidden = !reward.capped;
    }

    function flyCoins(anchor) {
      if (reduceMotion || document.hidden) return;
      const origin = anchor.getBoundingClientRect(), target = ui.wallet.querySelector(".coin-symbol").getBoundingClientRect();
      const x = origin.left + origin.width / 2, y = origin.top + origin.height / 2;
      const dx = target.left + target.width / 2 - x, dy = target.top + target.height / 2 - y;
      document.querySelectorAll(".coin-flight").forEach(coin => coin.remove());
      for (let i = 0; i < 3; i++) {
        const coin = document.createElement("span");
        coin.className = "flight-clone coin-flight"; coin.textContent = "◈"; coin.setAttribute("aria-hidden", "true");
        coin.style.cssText = `left:${x}px;top:${y}px;--coin-x:${dx}px;--coin-y:${dy}px;--arc-x:${dx * .45 + (i - 1) * 16}px;--arc-y:${dy * .45 - 16}px;--delay:${i * 22}ms`;
        const remove = () => coin.remove();
        coin.addEventListener("animationend", remove, { once: true });
        coin.addEventListener("animationcancel", remove, { once: true });
        document.body.append(coin);
      }
    }

    function collectOfflineReward() {
      if (ui.offlineOverlay.hidden) return;
      const reward = calculateOfflineReward(saveState, stats);
      if (!reward) return;
      flyCoins(ui.offlineCoins); MineAudio.play("coin");
      const incomeBefore = saveState.stats.coinsEarned;
      saveState.offlineMs = 0;
      creditCoins(reward.coins);
      saveState.stats.breaks = Math.min(Number.MAX_SAFE_INTEGER, saveState.stats.breaks + reward.breaks);
      if (recordDustBreaks(saveState, reward.breaks)) notifyArtifactDust();
      closeScreen(ui.offlineOverlay);
      const achievements = checkAchievements();
      debugSession.income += saveState.stats.coinsEarned - incomeBefore;
      persistSave();
      animateCoins(); updateControls(); updateBestDisplay();
      if (find) renderFindPanel(false);
      if (achievements.categories.length && !ui.showcaseOverlay.hidden) renderShowcase();
      offlineOpener?.focus({ preventScroll: true });
      if (document.activeElement === document.body) {
        const underlying = screens.find(el => !el.hidden);
        const button = underlying === ui.prestigeOverlay ? ui.cancelPrestige
          : [...(underlying?.querySelectorAll("button:not(:disabled)") ?? [])].find(el => el.getClientRects().length && !el.closest("[inert]"));
        (button ?? ui.scene).focus({ preventScroll: true });
      }
      offlineOpener = null;
      announce(() => t("offline.reward", { coins: formatNumber(reward.coins), breaks: formatNumber(reward.breaks) }));
    }

    function zaboiLockHint(face) {
      return t("hud.unlockFace", { name: CONFIG.skills[face.skill].name, cost: formatNumber(skillCost(face.skill, 0)) });
    }

    function switchZaboi(id) {
      if (worldPaused() || zaboiTransition || id === saveState.zaboi || !Object.hasOwn(CONFIG.zaboi, id)) return false;
      const face = CONFIG.zaboi[id];
      if (!zaboiUnlocked(id, saveState.skills)) { MineAudio.play("deny"); showToast(() => zaboiLockHint(face)); return false; }
      MineAudio.play("ui");
      const previousZaboi = saveState.zaboi;
      zaboiTransition = { previous: saveState.rock.hp > 0 ? boulder : null, cracks: saveState.rock.crackStage, elapsed: 0 };
      saveState.zaboi = id; stats = recomputeStats(); saveState.rock = freshRock(stats.maxHits);
      respawnRemaining = spawnRemaining = impact = breakFlash = 0;
      rebuildBoulder(); transitionCave(saveState.depth, previousZaboi); updateControls(); persistSave();
      return true;
    }

    function startCut(retry = false) {
      if (!find || find.action || !saveState.finds || !stats.cuttingUnlocked) return false;
      const previous = find.stone.cut;
      if (retry ? !stats.cutRetryUnlocked || previous?.phase !== "result" || previous.retryUsed : !!previous) return false;
      const fee = cutFee(find.stone);
      if (saveState.coins < fee) { MineAudio.play("deny"); return false; }
      MineAudio.play("ui");
      const basePrice = previous?.basePrice ?? stonePrice(find.stone);
      saveState.coins -= fee;
      find.stone.cut = { phase: "cutting", basePrice, quality: null, multiplier: 1, retryUsed: retry, position: null, baseAchievementBonus: previous ? (previous.baseAchievementBonus || 0) : stats.achievementBonus };
      find.cutSpeed = CONFIG.cutting.raritySpeed[mineralsById[find.stone.type].rarity] || 1;
      find.cutElapsed = 0; find.marker = 0; find.cutResultElapsed = 1; find.cutSparks = [];
      // Уже оплаченная попытка восстанавливается после перезагрузки без повторной пошлины.
      persistSave(); animateCoins(); updateControls(); renderFindPanel(); drawFindStone();
      ui.cutStop.focus({ preventScroll: true });
      announce(() => t("find.cutting", { fee: formatNumber(fee) }));
      return true;
    }

    function finishCut() {
      if (!find || find.action || find.stone.cut?.phase !== "cutting") return false;
      const result = cutOutcome(find.marker), cut = find.stone.cut;
      MineAudio.play("cut_" + result.quality);
      cut.phase = "result"; cut.quality = result.quality; cut.multiplier = result.multiplier; cut.position = find.marker;
      saveState.cuts = Math.min(Number.MAX_SAFE_INTEGER, saveState.cuts + 1);
      if (result.quality === "perfect") saveState.perfectCuts = Math.min(Number.MAX_SAFE_INTEGER, saveState.perfectCuts + 1);
      saveState.stats.cuts = saveState.cuts; saveState.stats.perfectCuts = saveState.perfectCuts;
      checkAchievements();
      find.cutResultElapsed = 0;
      const count = result.quality === "perfect" ? 28 : result.quality === "good" ? 10 : 0;
      find.cutSparks = Array.from({ length: reduceMotion ? 0 : count }, () => ({ angle: Math.random() * Math.PI * 2, speed: 40 + Math.random() * 95, size: 1.2 + Math.random() * 2,
        spin: Math.random() * 8, color: Math.random() < 0.5 ? "#ffffff" : CONFIG.cutting.results[result.quality].color }));
      persistSave(); updateControls(); renderFindPanel(); drawFindStone();
      if (result.quality === "perfect" && !reduceMotion) {
        flashEdge("#ffe09360");
      }
      ui.findSell.focus({ preventScroll: true });
      const price = stoneIncome(find.stone), museum = stats.museumUnlocked;
      announce(() => t("find.cutAnnounce", { quality: CONFIG.cutting.results[result.quality].label,
        multiplier: cutMultiplierFormatter.format(result.multiplier), price: formatNumber(price), museum: museum ? t("find.keyMuseum") : "" }));
      return true;
    }

    function renderFindDetails(stone, cutSpeed) {
      const mineral = mineralsById[stone.type];
      ui.findName.textContent = mineral.name; ui.findRarity.textContent = CONFIG.rarities[mineral.rarity].label;
      if (cutSpeed !== 1) {
        const speed = document.createElement("small"); speed.className = "find-cut-speed"; speed.textContent = t("find.speed", { speed: cutSpeed });
        ui.findRarity.append(" ", speed);
      }
      ui.findWeight.textContent = formatWeight(stone.weight);
    }

    function showNextFind() {
      const queue = saveState.finds;
      if (!queue) {
        find = null; closeScreen(ui.findOverlay);
        updateHealth();
        if (saveState.pendingArtifact) showArtifactFind(); else ui.scene.focus({ preventScroll: true });
        return;
      }
      const stone = queue.stones[queue.index], mineral = mineralsById[stone.type], rarity = CONFIG.rarities[mineral.rarity];
      const cutSpeed = CONFIG.cutting.raritySpeed[mineral.rarity] || 1;
      snapshotFindPanel();
      recordMuseumWeight(stone);
      find = { stone, action: null, elapsed: 0, duration: 0, clone: null, animation: null, museumDonation: null, cutSpeed, cutElapsed: 0, marker: stone.cut?.position ?? 0, cutResultElapsed: 1, cutSparks: [], voidElapsed: 0 };
      cancelVisual(ui.findStone);
      ui.findCard.classList.remove("selling", "donating"); ui.findStone.style.opacity = ""; ui.findStone.style.transform = "";
      ui.findCard.style.setProperty("--rarity", rarity.color);
      ui.findCard.dataset.rarity = mineral.rarity;
      renderFindDetails(stone, cutSpeed);
      renderFindPanel(false);
      ui.findCounter.hidden = queue.stones.length === 1;
      ui.findCounter.textContent = `${queue.index + 1} / ${queue.stones.length}`;
       drawFindStone(); openScreen(ui.findOverlay);
       window.MineTutorial?.notify("find");
      if (!stone.cut) {
        MineAudio.play(mineral.rarity, { delay: 0.065 });
        flashRarity(mineral.rarity, ui.findStone);
        if (mineral.rarity === "legendary") animateVisual(document.getElementById("find-aura"), [{ opacity: 0.5, transform: "scale(0.85)" }, { opacity: 0, transform: "scale(1.15)" }], "--dur-slow");
      }
      updateHealth();
      (stone.cut?.phase === "cutting" ? ui.cutStop : ui.findSell).focus({ preventScroll: true });
      const cutting = stone.cut?.phase === "cutting", price = stoneIncome(stone), canCut = stats.cuttingUnlocked && !stone.cut, museum = stats.museumUnlocked;
      announce(() => cutting ? t("find.resumedCut") : t("find.announce", { name: mineral.name, weight: formatWeight(stone.weight),
        price: formatNumber(price), cut: canCut ? t("find.keyCut") : "", museum: museum ? t("find.keyMuseumNew") : "" }));
    }

    function chooseFind(action) {
      if (!find || find.action || find.stone.cut?.phase === "cutting" || !saveState.finds || !["sell", "showcase", "museum"].includes(action)) return;
      const stone = find.stone;
      if (action === "showcase" && showcaseReason(stone)) return;
      let value;
      if (action === "sell") {
        const sale = sellStone(stone); value = sale.value;
        animateCoins(); flyCoins(ui.findSell); if (sale.lucky) showLuckySale();
      }
      else if (action === "showcase") { const shown = copyStone(stone); shown.run = saveState.prestigeCount; saveState.showcase.push(shown); saveState.stats.shelfFirst = true; stats = recomputeStats(); }
      else {
        find.museumDonation = donateToMuseum(stone);
        if (!find.museumDonation) return;
        stats = recomputeStats();
        if (find.museumDonation.refund) animateCoins();
      }
      MineAudio.play(action === "sell" ? "coin" : action);
      checkAchievements();
      // Решение и награда сохраняются вместе до анимации: перезагрузка не дублирует находку.
      saveState.finds.index++;
      if (saveState.finds.index === saveState.finds.stones.length) saveState.finds = null;
      find.action = action; find.elapsed = 0; find.duration = action === "sell" ? CONFIG.saleAnimationSeconds : action === "museum" ? 0.42 : 0.32;
      ui.findSell.disabled = true; ui.findShowcase.disabled = true; ui.findMuseum.disabled = true; ui.findCut.disabled = true; ui.findRedo.disabled = true; ui.cutStop.disabled = true;
      if (action === "sell") {
        flashGlow(ui.findCard, "--dur-fast");
        ui.findCard.classList.add("selling");
        const style = getComputedStyle(ui.findStone), start = { opacity: style.opacity, transform: style.transform };
        ui.findStone.style.opacity = "0"; ui.findStone.style.transform = "translateY(-120px) scale(0.82)";
        animateVisual(ui.findStone, [start, { opacity: 0, transform: "translateY(-120px) scale(0.82)" }], 200);
      }
      else {
        if (action === "museum") ui.findCard.classList.add("donating");
        if (!reduceMotion) {
          const origin = ui.findStone.getBoundingClientRect(), target = (action === "museum" ? ui.museumChip : ui.showcaseChip).getBoundingClientRect();
          const clone = document.createElement("canvas");
          clone.className = "flight-clone"; clone.width = ui.findStone.width; clone.height = ui.findStone.height;
          clone.style.left = origin.left + "px"; clone.style.top = origin.top + "px";
          clone.style.width = origin.width + "px"; clone.style.height = origin.height + "px";
          clone.getContext("2d").drawImage(ui.findStone, 0, 0); document.body.append(clone);
          const dx = target.left + target.width / 2 - origin.left - origin.width / 2;
          const dy = target.top + target.height / 2 - origin.top - origin.height / 2;
          find.clone = clone;
          clone.style.transform = `translate(${dx}px, ${dy}px) scale(0.12)`; clone.style.opacity = "0.7";
          find.animation = animateVisual(clone, [{ transform: "translate(0, 0) scale(1)", opacity: 1 }, { transform: clone.style.transform, opacity: 0.7 }], find.duration * 1000);
        }
        cancelVisual(ui.findStone);
        ui.findStone.style.opacity = "0";
      }
       if (action === "sell") window.MineTutorial?.notify("sold");
       updateControls(); updateBestDisplay(); persistSave();
      const mineral = mineralsById[stone.type], bonus = Math.round(stats.showcaseBonus * 100), refund = find.museumDonation?.refund;
      announce(() => action === "sell" ? t("find.sold", { coins: formatNumber(value) })
        : action === "showcase" ? t("find.displayed", { name: mineral.name, bonus })
        : t("find.donated", { name: mineral.name, refund: refund ? t("find.refund", { coins: formatNumber(refund) }) : "" }));
      if (reduceMotion) finishFindAction();
    }

    function finishFindAction() {
      if (!find || !find.action) return;
      const { action, stone, museumDonation } = find;
      if (find.clone) { cancelVisual(find.clone); find.clone.remove(); }
      if (action === "showcase") {
        flashGlow(ui.showcaseChip);
      }
      showNextFind();
      if (action === "museum") {
        flashGlow(ui.museumChip);
        flashEdge("#ffe09350");
        const mineral = mineralsById[stone.type];
        showToast(() => t("find.donationToast", { name: mineral.name.toUpperCase() }), CONFIG.rarities[mineral.rarity].color);
        if (museumDonation.milestones.length) showMuseumMilestone(museumDonation.milestones[museumDonation.milestones.length - 1]);
      }
    }

    function strike(point = { x: sceneWidth / 2, y: sceneHeight * 0.49 }, source = "tap") {
      if (!boulder || worldPaused() || zaboiTransition || saveState.rock.hp === 0) return false;
      const scene = scenePose(), pose = rockPose(), cx = sceneWidth / 2, cy = sceneHeight * 0.49;
      const hit = { x: cx + (point.x - cx - scene.x) / scene.scale, y: cy + (point.y - cy - scene.y) / scene.scale };
      const local = { x: (hit.x - cx - pose.x) / pose.scale, y: (hit.y - cy - pose.y) / pose.scale };
      if (!isInside(local, boulder.points)) return false;
      const progress = 1 - saveState.rock.hp / stats.maxHits, previousCrack = saveState.rock.crackStage;
      const { broken, echo } = strikeRock(saveState, stats, source);
      // Добивающий удар уже входит в звук раскола.
      if (broken) MineAudio.play("break");
      else {
        const strength = Math.min(1, 0.6 + 0.4 * progress + (echo ? 0.16 : 0)) * (source === "drill" ? 0.72 : 1);
        MineAudio.play("tap", { strength });
        if (saveState.rock.crackStage > previousCrack) MineAudio.play("chip", { delay: 0.012 });
      }
      if (!reduceMotion) {
        impact = 0.14; impactStrength = 0.6 + progress * 2;
        if (source === "tap") screenShake = Math.max(screenShake, 0.08);
        swings.push({ ...hit, angle: -0.3 + Math.random() * 0.6, age: 0, color: source === "drill" ? "#78efff" : "#f1faff" });
        if (echo) swings.push({ ...hit, angle: 0.8, age: 0, color: artifactsById.echo.color });
        if (swings.length > 12) swings.splice(0, swings.length - 12);
        ripples.push({ x: hit.x, y: hit.y, age: 0, life: broken ? 0.45 : 0.3, color: source === "drill" ? "#78efff" : broken ? "#c9faff" : "#f1faff" });
        if (ripples.length > 8) ripples.shift();
        const count = Math.round((broken ? 12 + Math.random() * 5 : 5 + Math.min(3, Math.floor(progress * 4))) * (lowFx ? 0.55 : 1));
        for (let i = 0; i < count; i++) {
          const origin = broken ? { x: cx + (Math.random() - 0.5) * boulder.size * 0.6, y: cy + (Math.random() - 0.5) * boulder.size * 0.4 } : hit;
          particles.push({ ...origin, vx: (Math.random() - 0.5) * (broken ? 370 : 230), vy: -60 - Math.random() * 170, size: 2 + Math.random() * (broken ? 7 : 4), angle: Math.random() * 6, spin: (Math.random() - 0.5) * 14, age: 0, life: (broken ? 0.32 : 0.22) + Math.random() * 0.1 });
        }
        const particleCap = lowFx ? 56 : 96;
        if (particles.length > particleCap) particles.splice(0, particles.length - particleCap);
        if (dustClouds.length >= 12) dustClouds.shift();
        dustClouds.push(broken ? { x: cx, y: cy + boulder.size * 0.25, age: 0, scale: 1 } : { ...hit, age: 0, scale: 0.32 });
      }
      if (broken) {
        if (!reduceMotion) { screenShake = 0.12; breakFlash = zoomRemaining = 0.15; }
        respawnRemaining = CONFIG.respawnDelay;
        const previousDepth = saveState.depth;
        const result = recordBreak(saveState, stats);
        if (result.dustEarned) notifyArtifactDust();
        checkAchievements();
        if (result.achievementCoins) animateCoins();
        if (result.descended) {
          stats = recomputeStats();
          transitionCave(previousDepth);
          depthBanner = 1.5;
          const depth = saveState.depth;
          animateBanner(ui.depthBanner, () => t("hud.depth", { depth }));
          updateBestDisplay();
        }
        releaseStones(result, point);
        renderScene();
      }
      updateHealth();
      return true;
    }

    function makeDrops(result, currentStats = stats, random = Math.random) {
      const count = result.vein ? CONFIG.veinStones : random() < currentStats.doubleChance ? 2 : 1;
      return Array.from({ length: count }, (_, index) => generateStone(currentStats, random, result.epic && index === 0 ? 3 : 0, result.starter));
    }

    function releaseStones(result, point = { x: sceneWidth / 2, y: sceneHeight * 0.49 }) {
      const drops = makeDrops(result);
      const autoSell = stats.autoSellUnlocked && saveState.autoSell, automatic = [], manual = [];
      const artifactId = rollArtifact();
      if (artifactId) {
        saveState.pendingArtifact = artifactId;
        const rect = ui.scene.getBoundingClientRect(); artifactOrigin = { x: rect.left + point.x, y: rect.top + point.y };
      }
      drops.forEach(stone => {
        recordFoundStone(stone); checkAchievements();
        recordMuseumWeight(stone);
        if (!saveState.best || stonePrice(stone) > stonePrice(saveState.best) || (stonePrice(stone) === stonePrice(saveState.best) && stone.weight > saveState.best.weight)) saveState.best = copyStone(stone);
        const rarity = mineralsById[stone.type].rarity;
        if (rarity !== "common" && (!rarePulse || rarityOrder.indexOf(rarity) >= rarityOrder.indexOf(rarePulse.rarity))) rarePulse = { rarity, elapsed: 0 };
        (autoSell && saveState.autoSellFilter[rarity] ? automatic : manual).push(stone);
      });
      const bestRarity = !manual.length && rarityOrder[Math.max(...automatic.map(stone => rarityOrder.indexOf(mineralsById[stone.type].rarity)))];
      if (automatic.length) {
        const sales = automatic.map(stone => sellStone(stone, saveState, stats));
        checkAchievements(); animateCoins();
        if (bestRarity) {
          const value = sales.reduce((sum, sale) => sum + sale.value, 0);
          flashRarity(bestRarity, ui.scene);
          if (sales.some(sale => sale.lucky)) showLuckySale();
          announce(() => t("find.autoSold", { count: automatic.length, coins: formatNumber(value) }));
        }
      }
       if (manual.length) {
         saveState.finds = { stones: manual, index: 0 };
         showNextFind();
       } else window.MineTutorial?.notify("find");
      updateControls(); updateBestDisplay(); persistSave();
      if (!saveState.finds && saveState.pendingArtifact) showArtifactFind();
      if (bestRarity) MineAudio.play(bestRarity, { delay: 0.065 });
      if (automatic.length) MineAudio.play("coin", { delay: 0.19 });
      return drops;
    }

    function drillTarget(index = 0) {
      const angle = clock * 0.9 - 1.8 + index * Math.PI;
      return { x: Math.cos(angle) * boulder.size * 0.28, y: Math.sin(angle) * boulder.size * 0.21 };
    }

    function autoStrike(index = 0) {
      if (!boulder || saveState.rock.hp === 0) return;
      if (strike(projectRockPoint(drillTarget(index)), "drill")) {
        if (index === 0) drillHit = 0.18; else drillHit2 = 0.18;
      }
    }
