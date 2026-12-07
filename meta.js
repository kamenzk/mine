    "use strict";

    function newLifetimeStats() {
      return { breaks: 0, coinsEarned: 0, byRarity: Object.fromEntries(rarityOrder.map(rarity => [rarity, 0])), foundTypes: new Set(),
        cuts: 0, perfectCuts: 0, maxDepth: 1, shelfFirst: false, museumCount: 0, bestWeight: 0,
        artifactsFound: 0, artifactBreaks: 0, artifactCount: 0, maxArtifactLevel: 0, echoHits: 0 };
    }

    function completedAchievementCategories(state = saveState) {
      return CONFIG.achievementCategories.filter(category => (category.id === "economy" && state.legacyEconomyBonus)
        || achievementsByCategory[category.id].every(achievement => state.achievements?.has(achievement.id)));
    }

    function awardAchievements(state = saveState) {
      const completedBefore = new Set(completedAchievementCategories(state).map(category => category.id)), unlocked = [];
      let changed, incomeMultiplier;
      // Награды тоже являются доходом; повторный проход закрывает цепочки без рекурсии.
      do {
        changed = false;
        for (const achievement of CONFIG.achievements) {
          if (state.achievements.has(achievement.id) || !achievement.check(state.stats, state.prestigeCount)) continue;
          state.achievements.add(achievement.id);
          // Стартовая глубина и сам престиж не пополняют кошелёк до первого раскола.
          const deferred = state.prestigeCount > 0 && !state.runBreaks && (achievement.prestige || achievement.category === "depth");
          incomeMultiplier ??= recomputeStats(state).incomeMultiplier;
          const coins = coinIncome(achievement.reward, incomeMultiplier);
          if (deferred) state.pendingAchievementCoins += achievement.reward;
          else creditCoins(coins, state);
          unlocked.push({ ...achievement, coins, deferred }); changed = true;
        }
      } while (changed);
      if (unlocked.length) state.unseenAchievements = true;
      return { unlocked, categories: completedAchievementCategories(state).filter(category => !completedBefore.has(category.id)) };
    }

    function checkAchievements() {
      const result = awardAchievements();
      if (result.unlocked.length) {
        stats = recomputeStats(); animateCoins(); updateAchievementBadge();
        if (!ui.achievementsOverlay.hidden) renderAchievements();
        result.unlocked.forEach(achievement => {
          const category = CONFIG.achievementCategories.find(category => category.id === achievement.category);
          queueAchievementToast({ title: () => achievementsById[achievement.id].name, reward: achievement.coins, deferred: achievement.deferred, icon: category.icon, color: category.color });
        });
        result.categories.forEach(category => queueAchievementToast({ title: () => t("achievements.completed", { name: category.name }), icon: category.icon, color: "#7de3bd", category: true }));
      }
      return result;
    }

    function exhibitBonus(collection, perType, boost) {
      return collection.reduce((bonus, id) => bonus + CONFIG.museumBonus[mineralsById[id].rarity] + perType, 0) * (1 + boost);
    }

    function prestigeForecast({ coins, maxDepth }) {
      const { depth, coins: rewardUnit, coinThreshold, depthStep } = CONFIG.prestige;
      const exponent = 0.3, coinTier = Math.floor((coins / rewardUnit) ** exponent);
      const depthTier = Math.floor(maxDepth / depthStep), reward = Math.max(1, coinTier * 2 + depthTier);
      return { eligible: maxDepth >= depth || coins >= coinThreshold, reward,
        coins, coinFloor: coinTier ** (1 / exponent) * rewardUnit, nextCoins: (coinTier + 1) ** (1 / exponent) * rewardUnit, coinReward: (coinTier + 1) * 2 + depthTier,
        maxDepth, depthFloor: depthTier * depthStep, nextDepth: (depthTier + 1) * depthStep, depthReward: coinTier * 2 + depthTier + 1 };
    }

    function newPrestigeRun(state, random = Math.random) {
      const { eligible, reward } = prestigeForecast(state.runStats);
      if (!eligible) return null;
      const reset = newSaveState(random);
      const next = { ...state, crystals: Math.min(Number.MAX_SAFE_INTEGER, state.crystals + reward),
        prestigeCount: Math.min(Number.MAX_SAFE_INTEGER, state.prestigeCount + 1), runBreaks: 0,
        lastSeen: null, offlineMs: 0, saleHistory: reset.saleHistory, skills: reset.skills, zaboi: reset.zaboi, autoSell: false,
        depthBreaks: 0, epicBreaks: 0, veinBreaks: 0, finds: null, pendingArtifact: null };
      const start = recomputeStats(next);
      if (state.museum.length) next.museumCarry = { count: state.museum.length, bonus: recomputeStats(state).collectionBonus };
      next.coins = start.permanent.earlyStart;
      next.depth = start.permanent.deepDescent;
      next.runStats = { coins: 0, maxDepth: next.depth };
      next.stats = { ...state.stats, maxDepth: Math.max(state.stats.maxDepth, next.depth) };
      next.achievements = new Set(state.achievements);
      next.rock = { ...reset.rock, hp: rockHitsFor(next.zaboi, start.permanent.sharpPick, next.depth) };
      return next;
    }

    function rollArtifact(state = saveState, random = Math.random) {
      if (state.pendingArtifact) return null;
      const guaranteed = state.stats.artifactsFound === 0 && state.stats.artifactBreaks >= CONFIG.artifactGuarantee;
      if (!guaranteed && random() >= CONFIG.artifactChance) return null;
      return CONFIG.artifacts[Math.floor(random() * CONFIG.artifacts.length)].id;
    }

    function recordFoundArtifact(id, state = saveState) {
      if (!Object.hasOwn(artifactsById, id)) return null;
      const artifact = artifactsById[id], previousLevel = state.artifacts[id] || 0, level = Math.min(artifact.max, previousLevel + 1);
      const dust = previousLevel === artifact.max ? 1 : 0;
      const coins = dust ? coinIncome(CONFIG.artifactDuplicateCoins, recomputeStats(state).incomeMultiplier) : 0;
      state.artifacts[id] = level;
      state.stats.artifactsFound = Math.min(Number.MAX_SAFE_INTEGER, state.stats.artifactsFound + 1);
      state.stats.artifactCount = Object.keys(state.artifacts).length;
      state.stats.maxArtifactLevel = Math.max(...Object.values(state.artifacts));
      if (previousLevel < artifact.max) state.unseenArtifacts = true;
      if (id === "echo") state.stats.echoHits = Math.min(state.stats.echoHits, artifact.value(level) - 1);
      if (coins) creditCoins(coins, state);
      if (dust) state.artifactDust = Math.min(Number.MAX_SAFE_INTEGER, state.artifactDust + dust);
      return { previousLevel, level, coins, dust };
    }

    function upgradeArtifactWithDust(id, state = saveState) {
      const artifact = Object.hasOwn(artifactsById, id) ? artifactsById[id] : null, level = state.artifacts[id] || 0;
      const cost = CONFIG.artifactDust.costs[level], live = state === saveState;
      if (!artifact || level < 1 || level >= artifact.max || cost === undefined || state.artifactDust < cost) {
        if (live) MineAudio.play("deny");
        return false;
      }
      state.artifactDust -= cost;
      state.artifacts[id] = level + 1;
      state.stats.maxArtifactLevel = Math.max(state.stats.maxArtifactLevel, level + 1);
      if (id === "echo") state.stats.echoHits = Math.min(state.stats.echoHits, artifact.value(level + 1) - 1);
      if (live) {
        const previousPeriod = stats.drillPeriod;
        stats = recomputeStats(); drillElapsed *= stats.drillPeriod / previousPeriod; drillElapsed2 *= stats.drillPeriod / previousPeriod;
        MineAudio.play("buy");
        checkAchievements(); updateControls(); updateBestDisplay(); renderArtifacts(); persistSave();
        flashGlow(ui.artifactsGrid.querySelector(`[data-artifact="${id}"]`));
      }
      return true;
    }

    function recordMuseumWeight(stone, state = saveState) {
      if (stone.weight > (state.museumRecords[stone.type] || 0)) state.museumRecords[stone.type] = stone.weight;
    }

    function donateToMuseum(stone, state = saveState) {
      const currentStats = recomputeStats(state);
      if (!currentStats.museumUnlocked || !validStone(stone) || stone.cut?.phase === "cutting" || state.museum.includes(stone.type)) return null;
      // Выплата считается до добавления нового бонуса и уже включает огранку, если она была.
      const refund = coinIncome(stonePrice(stone, currentStats.saleMultiplier, currentStats.achievementBonus) * currentStats.museumRefundRate, currentStats.incomeMultiplier);
      state.museum.push(stone.type);
      state.stats.museumCount = state.museum.length;
      recordMuseumWeight(stone, state);
      const milestones = CONFIG.museumMilestones.filter(milestone => state.museum.length >= milestone.count && !state.museumMilestones.includes(milestone.count));
      state.museumMilestones.push(...milestones.map(milestone => milestone.count));
      if (refund) creditCoins(refund, state);
      return { refund, milestones };
    }

    function showMuseumMilestone(milestone) {
      MineAudio.play("achievement");
      animateBanner(ui.milestoneBanner, () => t("museum.milestone", { count: milestone.count, effect: museumMilestoneEffect(milestone) }));
      milestoneRemaining = 1.5;
    }

    function museumMilestoneEffect(milestone) {
      return milestone.slots ? t("museum.slot", { count: milestone.slots }) : t("museum.priceMultiplier", { multiplier: effectFormatter.format(milestone.multiplier) });
    }

    function positionAchievementToasts() {
      if (!activeAchievementToasts.length && !achievementToastQueue.length) return;
      const top = Math.ceil(ui.header.getBoundingClientRect().bottom + 8);
      let bottom = (ui.prestigeHud.hidden ? ui.dock : ui.prestigeHud).getBoundingClientRect().top;
      const modal = ui.offlineOverlay.hidden ? screens.find(el => !el.hidden) : ui.offlineOverlay;
      if (modal) {
        const { left, right } = ui.achievementToasts.getBoundingClientRect();
        for (const control of modal.querySelectorAll("button, input, summary, textarea")) {
          if (control.closest("[inert]")) continue;
          const rect = control.getBoundingClientRect();
          if (rect.height && rect.bottom > top && rect.left < right && rect.right > left) bottom = Math.min(bottom, rect.top - 14);
        }
      }
      ui.achievementToasts.style.top = top + "px";
      achievementToastSpace = Math.max(0, Math.floor(bottom - top - 8));
      while (activeAchievementToasts.length && ui.achievementToasts.offsetHeight > achievementToastSpace) {
        const toast = activeAchievementToasts.pop();
        cancelVisual(toast.el); toast.el.remove(); achievementToastQueue.unshift(toast.entry);
      }
    }

    function queueAchievementToast(entry) {
      achievementToastQueue.push(entry);
      positionAchievementToasts(); advanceAchievementToast();
    }

    function renderAchievementToast(el, entry) {
      el.innerHTML = `<span class="achievement-icon" aria-hidden="true">${entry.icon}</span><div><span class="achievement-toast-label">${t(entry.category ? "achievements.permanentBonus" : "achievements.achievement")}</span><b>${entry.title()}</b>${entry.category ? "" : `<span class="achievement-toast-reward">+◈ ${formatNumber(entry.reward)}${entry.deferred ? t("achievements.deferred") : ""}</span>`}</div>`;
    }

    function advanceAchievementToast() {
      if (!achievementToastQueue.length || achievementToastDelay > 0 || activeAchievementToasts.length >= 3) return;
      if (ui.achievementToasts.offsetHeight + (activeAchievementToasts.length ? 84 : 76) > achievementToastSpace) return;
      const entry = achievementToastQueue[0], el = document.createElement("div");
      el.className = "achievement-toast" + (entry.category ? " category" : ""); el.style.setProperty("--achievement", entry.color);
      renderAchievementToast(el, entry);
      ui.achievementToasts.append(el);
      if (ui.achievementToasts.offsetHeight > achievementToastSpace) { el.remove(); achievementToastDelay = 0.25; return; }
      achievementToastQueue.shift();
      if (!entry.sounded) { MineAudio.play("achievement", { delay: 0.115 }); entry.sounded = true; }
      activeAchievementToasts.push({ el, entry, age: 0, leaving: false });
      animateVisual(el, [{ opacity: 0, transform: "translateY(8px)" }, panelShown], "--dur");
      achievementToastDelay = 0.15;
    }

    function updateAchievementToasts(dt) {
      achievementToastDelay = Math.max(0, achievementToastDelay - dt);
      [...activeAchievementToasts].forEach(toast => {
        if (toast.leaving) return;
        toast.age += dt;
        if (toast.age < 2.2) return;
        toast.leaving = true;
        animateVisual(toast.el, [panelShown, { opacity: 0, transform: "translateY(-8px)" }], "--dur-fast", 0, false, () => {
          toast.el.remove();
          const index = activeAchievementToasts.indexOf(toast);
          if (index !== -1) activeAchievementToasts.splice(index, 1);
          achievementToastDelay = 0.15;
        });
      });
      advanceAchievementToast();
    }

    function updateAchievementBadge() {
      ui.achievementDot.hidden = !saveState.unseenAchievements;
      ui.openAchievements.setAttribute("aria-label", t("achievements.status", { count: saveState.achievements.size, max: CONFIG.achievements.length,
        hint: saveState.unseenAchievements ? t("achievements.unseen") : "" }));
    }

    function updateArtifactBadge() {
      setNumberTarget(saveState.artifactDust, renderDustCount);
      ui.artifactDot.hidden = !saveState.unseenArtifacts;
      ui.openArtifacts.setAttribute("aria-label", t("artifacts.status", { count: saveState.stats.artifactCount, max: CONFIG.artifacts.length,
        hint: saveState.unseenArtifacts ? t("artifacts.new") : "" }));
    }

    function prestigePreview(progress) {
      const { reward, coins, coinFloor, nextCoins, coinReward, maxDepth, depthFloor, nextDepth, depthReward } = progress;
      const limit = CONFIG.skills.abyss.effects.depth;
      const exact = value => priceFormatter.format(value);
      const route = (label, value, from, to, nextReward) => {
        const text = `${label}: ${exact(value)} / ${exact(to)} → ◄ ${exact(nextReward)}`;
        const percent = (value - from) / (to - from);
        return `<div>${text}<div class="prestige-meter" role="progressbar" aria-label="${t("prestige.nextReward", { label })}" aria-valuemin="0" aria-valuemax="${to - from}" aria-valuenow="${value - from}" aria-valuetext="${text}"><div style="--fraction:${percent}"></div></div></div>`;
      };
      const canEarn = nextCoins <= Number.MAX_SAFE_INTEGER, canDescend = nextDepth <= limit;
      return `<b class="prestige-reward">${t("prestige.reward", { reward: exact(reward) })}</b><span class="prestige-next">${t(canEarn || canDescend ? "prestige.next" : "prestige.max")}</span><div class="prestige-routes">
        ${canDescend ? route(t("prestige.depth"), maxDepth, depthFloor, nextDepth, depthReward) : `<div>${t("prestige.maxDepth", { depth: exact(maxDepth) })}</div>`}
        ${canEarn ? route(t("hud.coins"), coins, Math.min(coins, Math.ceil(coinFloor)), Math.ceil(nextCoins), coinReward) : ""}</div>`;
    }

    function updatePrestigeUI() {
      const progress = prestigeForecast(saveState.runStats);
      ui.prestigeHud.hidden = !progress.eligible;
      if (progress.eligible) {
        ui.prestigeHudPreview.innerHTML = prestigePreview(progress);
        if (!ui.prestigeOverlay.hidden && !prestigeCollapsing) ui.prestigeDialogPreview.innerHTML = ui.prestigeHudPreview.innerHTML;
      }
      ui.openWorkshop.hidden = saveState.prestigeCount === 0;
      setNumberTarget(saveState.crystals, renderCrystals);
    }

    let lastCrystalsShown = -1, crystalPulseAt = 0;

    function renderCrystals(value) {
      const rounded = Math.round(value);
      setCounterText(ui.workshopHudWallet, `◄ ${formatNumber(value)}`);
      setCounterText(ui.workshopWallet, `◄ ${priceFormatter.format(rounded)}`);
      if (lastCrystalsShown >= 0 && rounded !== lastCrystalsShown && performance.now() - crystalPulseAt > 250) { bump(ui.workshopHudWallet); crystalPulseAt = performance.now(); }
      lastCrystalsShown = rounded;
    }

    function drawShowcaseStone(stone, canvas) {
      const ctx = sizeCanvas(canvas, 60, 60);
      drawStone(ctx, mineralsById[stone.type], stone, 30, 28, Math.min(52, stoneSize(stone.weight)));
    }

    function showcaseSellable(stone) {
      // Камни прошлых забегов дают бонус, но не продаются — иначе престиж приносит бесплатные монеты.
      return stone.run !== undefined ? stone.run === saveState.prestigeCount : saveState.prestigeCount === 0;
    }

    function renderShowcase() {
      showcaseCanvases.clear();
      const slots = saveState.showcase.map(stone => {
        const mineral = mineralsById[stone.type], rarity = CONFIG.rarities[mineral.rarity], price = formatNumber(stoneIncome(stone));
        const sellable = showcaseSellable(stone), card = document.createElement("div");
        card.className = "showcase-card"; card.dataset.rarity = mineral.rarity; card.style.setProperty("--rarity", rarity.color);
        card.innerHTML = `<canvas aria-hidden="true"></canvas><div class="showcase-card-info"><span class="showcase-card-name">${mineral.name}</span><span class="showcase-card-meta">${formatWeight(stone.weight)}</span><span class="showcase-card-bonus">${t("showcase.stoneBonus", { bonus: Math.round(CONFIG.showcaseBonus[mineral.rarity] * 100) })}</span></div>${sellable
          ? `<button class="showcase-sell" type="button" data-action-sound>${t("showcase.sell")}<br>◈ ${price}</button>`
          : `<button class="showcase-sell showcase-release" type="button" data-action-sound>${t("showcase.remove")}</button>`}`;
        const button = card.querySelector("button");
        button.setAttribute("aria-label", t(sellable ? "showcase.sellStone" : "showcase.removeStone", { name: mineral.name, price }));
        button.addEventListener("overlaypress", () => sellShowcaseStone(stone));
        showcaseCanvases.set(stone, card.querySelector("canvas"));
        return card;
      });
      while (slots.length < stats.showcaseSlots) {
        const empty = document.createElement("div");
        empty.className = "showcase-empty"; empty.innerHTML = `<b>${String(slots.length + 1).padStart(2, "0")}</b><span>${t("showcase.empty")}</span>`;
        slots.push(empty);
      }
      ui.showcaseSlots.replaceChildren(...slots);
      showcaseCanvases.forEach((canvas, stone) => drawShowcaseStone(stone, canvas));
    }

    function drawMuseumStone(mineral, canvas) {
      const stone = { type: mineral.id, weight: saveState.museumRecords[mineral.id] || mineral.minW, seed: 5903 + CONFIG.minerals.indexOf(mineral) * 137 };
      const ctx = sizeCanvas(canvas, 96, 96);
      drawStone(ctx, mineral, stone, 48, 44, 78, dpr, !saveState.museum.includes(mineral.id));
    }

    function renderMuseum() {
      museumCanvases.clear();
      const known = stats.museumUnlocked || saveState.prestigeCount > 0;
      const cards = CONFIG.minerals.map(mineral => {
        const donated = saveState.museum.includes(mineral.id), rarity = CONFIG.rarities[mineral.rarity];
        const found = known && (saveState.stats.foundTypes.has(mineral.id) || saveState.museumRecords[mineral.id]);
        const weight = known && saveState.museumRecords[mineral.id] ? formatWeight(saveState.museumRecords[mineral.id]) : "—";
        const card = document.createElement("article");
        card.className = "museum-card" + (donated ? "" : " missing");
        card.dataset.rarity = mineral.rarity; card.style.setProperty("--rarity", rarity.color);
        card.innerHTML = `<canvas aria-hidden="true"></canvas>${donated ? `<span class="museum-shine" aria-hidden="true"></span><span class="museum-check" aria-hidden="true">✓</span><span class="sr-only">${t("museum.donated")}</span>` : `<span class="museum-unfound">${t(found ? "museum.notDonated" : "museum.notFound")}</span>`}<h3>${mineral.name}</h3><p class="museum-rarity">${rarity.label}</p><p class="museum-record">${t("museum.bestSpecimen")}<br><b>${weight}</b></p>`;
        museumCanvases.set(mineral, card.querySelector("canvas"));
        return card;
      });
      ui.museumGrid.replaceChildren(...cards);
      museumCanvases.forEach((canvas, mineral) => drawMuseumStone(mineral, canvas));
    }

    const artifactDustCount = document.getElementById("artifact-dust-count");

    function renderDustCount(value) {
      setCounterText(artifactDustCount, t("artifacts.dust", { count: priceFormatter.format(Math.round(value)) }));
    }

    function updateArtifactDustDisplay() {
      artifactDustCount.title = t("artifacts.dustHint", { breaks: CONFIG.artifactDust.breaksPerDust, depth: CONFIG.artifactDust.minDepth });
      setNumberTarget(saveState.artifactDust, renderDustCount);
      for (const button of ui.artifactsGrid.querySelectorAll("[data-upgrade-artifact]")) {
        const level = saveState.artifacts[button.dataset.upgradeArtifact];
        button.setAttribute("aria-disabled", saveState.artifactDust < CONFIG.artifactDust.costs[level]);
      }
    }

    function renderArtifacts() {
      ui.artifactsTitle.textContent = t("artifacts.title", { count: saveState.stats.artifactCount, max: CONFIG.artifacts.length });
      ui.artifactsGrid.replaceChildren(...CONFIG.artifacts.map(artifact => {
        const level = saveState.artifacts[artifact.id] || 0, maxed = level === artifact.max, card = document.createElement("article");
        const cost = CONFIG.artifactDust.costs[level];
        card.className = "artifact-card" + (!level ? " missing" : maxed ? " maxed" : ""); card.dataset.artifact = artifact.id;
        card.style.setProperty("--artifact", artifact.color);
        card.innerHTML = level ? `<span class="artifact-card-symbol" aria-hidden="true">${artifact.symbol}</span>${maxed ? `<span class="artifact-max">${t("action.max")}</span>` : ""}
          <h3>${artifact.name}</h3><p class="artifact-card-description">${artifact.description}</p>
          <div class="artifact-dots" role="img" aria-label="${t("skill.levelOf", { level, max: artifact.max })}">${Array.from({ length: artifact.max }, (_, index) => `<span class="${index < level ? "filled" : ""}" aria-hidden="true"></span>`).join("")}</div>
          <p class="artifact-card-value">${artifact.format(artifact.value(level))}</p>${maxed ? "" : `
          <button class="artifact-upgrade-button" type="button" data-upgrade-artifact="${artifact.id}" data-action-sound aria-label="${t("artifacts.upgradeInfo", { name: artifact.name, cost })}">${t("artifacts.upgradeAction", { cost })}</button>`}`
          : `<span class="artifact-silhouette" aria-hidden="true"></span><h3>???</h3><p class="museum-record">${t("museum.notFound")}</p>`;
        return card;
      }));
      updateArtifactDustDisplay();
    }

    document.getElementById("artifacts-grid").addEventListener("overlaypress", event => {
      const button = event.target.closest("[data-upgrade-artifact]");
      if (!button) return;
      event.stopPropagation();
      const { upgradeArtifact: id } = button.dataset, focused = document.activeElement === button;
      if (upgradeArtifactWithDust(id) && focused) {
        (ui.artifactsGrid.querySelector(`[data-upgrade-artifact="${id}"]`) ?? document.getElementById("close-artifacts")).focus({ preventScroll: true });
      }
    });

    function renderArtifactFind(artifact, previousLevel, duplicateCoins) {
      const level = Math.min(artifact.max, previousLevel + 1), maxed = previousLevel === artifact.max;
      ui.artifactName.textContent = artifact.name; ui.artifactDescription.textContent = artifact.description;
      ui.artifactEffect.textContent = artifact.format(artifact.value(level));
      ui.artifactChip.hidden = previousLevel === 0; ui.artifactChip.textContent = t(maxed ? "artifacts.duplicateMax" : "artifacts.upgrade");
      ui.artifactUpgrade.hidden = previousLevel === 0;
      ui.artifactUpgrade.textContent = maxed ? t("artifacts.duplicateCoins", { coins: formatNumber(duplicateCoins) })
        : t("artifacts.change", { before: artifact.format(artifact.value(previousLevel)), after: artifact.format(artifact.value(level)) });
      if (maxed) {
        const dust = document.createElement("small");
        dust.textContent = t("artifacts.oneDust"); ui.artifactUpgrade.append(dust);
      }
      ui.artifactLevel.textContent = t("artifacts.level", { level, max: artifact.max });
      ui.artifactLevels.setAttribute("aria-valuetext", t("skill.countOf", { count: level, max: artifact.max }));
    }

    let refreshArtifactFind;
    function showArtifactFind() {
      if (!saveState.pendingArtifact || find || saveState.finds || !ui.artifactFindOverlay.hidden) return false;
      MineAudio.play("artifact");
      const artifact = artifactsById[saveState.pendingArtifact], previousLevel = saveState.artifacts[artifact.id] || 0;
      const level = Math.min(artifact.max, previousLevel + 1), maxed = previousLevel === artifact.max;
      const duplicateCoins = coinIncome(CONFIG.artifactDuplicateCoins, stats.incomeMultiplier);
      ui.artifactFindOverlay.firstElementChild.style.setProperty("--artifact", artifact.color);
      ui.artifactSymbol.textContent = artifact.symbol; ui.artifactSymbol.style.opacity = "";
      refreshArtifactFind = () => renderArtifactFind(artifact, previousLevel, duplicateCoins);
      refreshArtifactFind();
      ui.artifactLevels.replaceChildren(...Array.from({ length: artifact.max }, (_, index) => {
        const segment = document.createElement("span"); segment.className = "skill-level-segment" + (index < level ? " filled" : ""); segment.setAttribute("aria-hidden", "true"); return segment;
      }));
      ui.artifactLevels.setAttribute("aria-valuenow", level); ui.artifactLevels.setAttribute("aria-valuemax", artifact.max);
      openScreen(ui.artifactFindOverlay); ui.collectArtifact.focus({ preventScroll: true });
      announce(() => t("artifacts.found", { name: artifact.name, effect: artifact.format(artifact.value(level)), level, max: artifact.max,
        duplicate: maxed ? t("artifacts.duplicateReward", { coins: formatNumber(duplicateCoins) }) : "" }));
      return true;
    }

    function collectArtifact() {
      if (ui.artifactFindOverlay.hidden || !saveState.pendingArtifact || artifactFlight) return;
      const artifact = artifactsById[saveState.pendingArtifact], origin = ui.artifactSymbol.getBoundingClientRect();
      const target = ui.openArtifacts.querySelector(".artifact-glyph").getBoundingClientRect(), previousPeriod = stats.drillPeriod;
      const reward = recordFoundArtifact(artifact.id); saveState.pendingArtifact = null; artifactOrigin = null;
      MineAudio.play(reward.coins ? "coin" : "ui");
      if (reward.dust) updateArtifactDustDisplay();
      stats = recomputeStats(); drillElapsed *= stats.drillPeriod / previousPeriod; drillElapsed2 *= stats.drillPeriod / previousPeriod;
      checkAchievements(); animateCoins(); updateControls(); updateBestDisplay(); persistSave();
      if (!reduceMotion) {
        const clone = document.createElement("span"); clone.className = "artifact-symbol flight-clone"; clone.textContent = artifact.symbol; clone.setAttribute("aria-hidden", "true");
        clone.style.setProperty("--artifact", artifact.color);
        Object.assign(clone.style, { left: origin.left + "px", top: origin.top + "px", width: origin.width + "px", height: origin.height + "px",
          fontSize: 144 * origin.width / ui.artifactSymbol.offsetWidth + "px" });
        document.body.append(clone); artifactFlight = { clone };
        cancelVisual(ui.artifactSymbol); ui.artifactSymbol.style.opacity = "0";
        closeScreen(ui.artifactFindOverlay);
        const dx = target.left + target.width / 2 - origin.left - origin.width / 2, dy = target.top + target.height / 2 - origin.top - origin.height / 2;
        animateVisual(clone, [{ opacity: 1, transform: "none" }, { opacity: 1, transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 30}px) scale(0.55)`, offset: 0.55 },
          { opacity: 0.2, transform: `translate(${dx}px, ${dy}px) scale(0.12)` }], 540, 0, false, finishArtifactFlight);
      } else {
        closeScreen(ui.artifactFindOverlay); pulseChip(ui.openArtifacts); ui.scene.focus({ preventScroll: true });
      }
      announce(() => t("artifacts.collected", { name: artifact.name, level: reward.level, max: artifact.max,
        reward: reward.coins ? t("artifacts.collectReward", { coins: formatNumber(reward.coins), dust: reward.dust }) : "" }));
    }

    function finishArtifactFlight() {
      if (!artifactFlight) return;
      cancelVisual(artifactFlight.clone); artifactFlight.clone.remove(); artifactFlight = null;
      pulseChip(ui.openArtifacts); syncModalState(); ui.scene.focus({ preventScroll: true });
    }

    function renderAchievements() {
      const completed = new Set(completedAchievementCategories().map(category => category.id));
      const category = CONFIG.achievementCategories.find(category => category.id === achievementCategory), entries = achievementsByCategory[category.id];
      const earned = entries.filter(achievement => saveState.achievements.has(achievement.id)).length;
      ui.achievementCount.textContent = `${saveState.achievements.size} / ${CONFIG.achievements.length}`;
      ui.achievementFill.style.transform = `scaleX(${saveState.achievements.size / CONFIG.achievements.length})`;
      ui.achievementProgress.setAttribute("aria-valuemax", CONFIG.achievements.length);
      ui.achievementProgress.setAttribute("aria-valuenow", saveState.achievements.size);
      ui.achievementProgress.setAttribute("aria-valuetext", t("skill.countOf", { count: saveState.achievements.size, max: CONFIG.achievements.length }));
      if (!ui.achievementCategories.children.length) {
        ui.achievementCategories.replaceChildren(...CONFIG.achievementCategories.map(category => {
          const button = document.createElement("button");
          button.type = "button"; button.className = "achievement-category"; button.dataset.category = category.id;
          button.setAttribute("aria-controls", "achievement-grid"); button.style.setProperty("--achievement", category.color);
          button.innerHTML = "<span></span><small></small>";
          setMessage(button.firstElementChild, () => category.name);
          return button;
        }));
      }
      [...ui.achievementCategories.children].forEach(button => {
        const id = button.dataset.category, entries = achievementsByCategory[id], done = completed.has(id);
        button.setAttribute("aria-pressed", String(id === category.id)); button.classList.toggle("completed", done);
        button.querySelector("small").textContent = done ? "✓ +2%" : `${entries.filter(achievement => saveState.achievements.has(achievement.id)).length} / ${entries.length}`;
      });
      ui.achievementCategoryHead.style.setProperty("--achievement", category.color);
      ui.achievementCategoryTitle.textContent = category.name;
      ui.achievementCategoryProgress.textContent = t("achievements.progress", { count: earned, max: entries.length });
      ui.achievementCategoryBonus.classList.toggle("completed", completed.has(category.id));
      ui.achievementCategoryBonus.textContent = t(completed.has(category.id) ? "achievements.bonusEarned" : "achievements.categoryBonus");
      ui.achievementTotalBonus.textContent = t("achievements.totalBonus", { bonus: Math.round(stats.achievementBonus * 100) });
      ui.achievementGrid.replaceChildren(...entries.map(achievement => {
        const obtained = saveState.achievements.has(achievement.id), secret = achievement.hidden && !obtained;
        const [current, goal] = achievement.progress(saveState.stats, saveState.prestigeCount), card = document.createElement("article");
        const numbers = `${priceFormatter.format(Math.floor(current)).replace(/\s/g, " ")} / ${priceFormatter.format(goal).replace(/\s/g, " ")}`;
        card.className = "achievement-card" + (obtained ? " earned" : secret ? " secret" : ""); card.dataset.achievement = achievement.id;
        card.style.setProperty("--achievement", category.color);
        card.innerHTML = `<span class="achievement-icon" aria-hidden="true">${secret ? '<span class="node-icon is-lock"></span>' : category.icon}</span>${obtained ? '<span class="achievement-check" aria-hidden="true">✓</span>' : ""}<h3>${secret ? "???" : achievement.name}</h3>${secret ? "" : `<p class="achievement-description">${achievement.description}</p><div role="progressbar" aria-label="${achievement.name}" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(current, goal)}" aria-valuetext="${numbers}"><div class="achievement-track"><div class="achievement-fill" style="transform: scaleX(${Math.min(1, current / goal)})"></div></div><span class="achievement-numbers">${numbers}</span></div>`}<div class="achievement-reward"><span>◈ ${secret ? "???" : formatNumber(achievement.reward)}</span>${obtained ? `<small>${t(achievement.legacyGoal && current < goal ? "achievements.earnedEarlier" : "achievements.earned")}</small>` : secret ? `<span class="sr-only">${t("achievements.secret")}</span>` : ""}</div>`;
        return card;
      }));
    }

    function sellShowcaseStone(stone) {
      if (ui.showcaseOverlay.hidden || !saveState.showcase.includes(stone)) return;
      const sellable = showcaseSellable(stone);
      let value = 0, lucky = false;
      if (sellable) {
        ({ value, lucky } = sellStone(stone));
        const origin = showcaseCanvases.get(stone);
        if (origin) flyCoins(origin);
      }
      MineAudio.play(sellable ? "coin" : "ui");
      saveState.showcase = saveState.showcase.filter(item => item !== stone);
      checkAchievements(); stats = recomputeStats();
      if (sellable) animateCoins();
      updateControls(); updateBestDisplay(); renderShowcase(); persistSave();
      if (lucky) showLuckySale();
      announce(() => sellable ? t("find.sold", { coins: formatNumber(value) }) : t("showcase.removed"));
    }

    function showcaseReason(stone) {
      if (saveState.showcase.some(item => item.type === stone.type)) return "showcase.duplicate";
      return saveState.showcase.length >= stats.showcaseSlots ? "showcase.full" : "";
    }

    function openShowcase() {
      if (find || saveState.pendingArtifact || artifactFlight || !ui.showcaseOverlay.hidden) return;
      updateControls(); renderShowcase(); openScreen(ui.showcaseOverlay);
      document.getElementById("close-showcase").focus({ preventScroll: true });
    }

    function closeShowcase() {
      closeScreen(ui.showcaseOverlay); ui.showcaseChip.focus({ preventScroll: true });
    }

    function openMuseum(event) {
      if (find || saveState.pendingArtifact || artifactFlight || !ui.museumOverlay.hidden) return;
      museumOpener = event?.currentTarget && ui.game.contains(event.currentTarget) ? event.currentTarget : ui.openMuseum;
      updateControls(); renderMuseum(); ui.museumGrid.scrollTop = 0; openScreen(ui.museumOverlay);
      document.getElementById("close-museum").focus({ preventScroll: true });
    }

    function closeMuseum() {
      closeScreen(ui.museumOverlay); (museumOpener || ui.openMuseum).focus({ preventScroll: true });
    }

    function openArtifacts() {
      if (find || saveState.pendingArtifact || artifactFlight || !ui.artifactsOverlay.hidden) return;
      saveState.unseenArtifacts = false; updateArtifactBadge(); renderArtifacts(); ui.artifactsGrid.scrollTop = 0;
      openScreen(ui.artifactsOverlay); document.getElementById("close-artifacts").focus({ preventScroll: true }); persistSave();
    }

    function closeArtifacts() {
      closeScreen(ui.artifactsOverlay); ui.openArtifacts.focus({ preventScroll: true });
    }

    function openPrestige() {
      if (worldPaused()) return;
      const progress = prestigeForecast(saveState.runStats);
      if (!progress.eligible) return;
      const { earlyStart, deepDescent } = stats.permanent;
      setMessage(ui.prestigeStart, () => t("prestige.start", { depth: deepDescent, coins: formatNumber(earlyStart) }));
      ui.prestigeDialogPreview.innerHTML = prestigePreview(progress);
      ui.prestigeContent.hidden = false; ui.prestigeCollapse.hidden = true;
      openScreen(ui.prestigeOverlay); ui.prestigeContent.parentElement.scrollTop = 0;
      ui.cancelPrestige.focus();
    }

    function cancelPrestige() {
      if (prestigeCollapsing || ui.prestigeOverlay.hidden || ui.prestigeOverlay.inert) return;
      closeScreen(ui.prestigeOverlay); ui.openPrestige.focus({ preventScroll: true });
    }

    function confirmPrestige() {
      if (prestigeCollapsing || ui.prestigeOverlay.hidden || ui.prestigeOverlay.inert) return;
      const next = newPrestigeRun(saveState);
      if (!next) return;
      const reward = next.crystals - saveState.crystals;
      prestigeCollapsing = true;
      ui.prestigeContent.hidden = true; ui.prestigeCollapse.hidden = false;
      setMessage(ui.prestigeCaption, () => t("prestige.collapse", { reward: priceFormatter.format(reward) }));
      ui.prestigeCollapse.focus({ preventScroll: true });
      // Подтверждение уже принято: даже перезагрузка во время обвала откроет новую шахту.
      applySaveState(next, ui.prestigeOverlay); persistSave();
      MineAudio.play("break");
      const duration = "--dur-slow", count = 10, spread = Math.min(215, ui.prestigeCollapse.clientWidth * 0.42);
      for (let i = 0; !reduceMotion && i < count; i++) {
        const shard = document.createElement("span"), angle = i / count * Math.PI * 2;
        const x = Math.cos(angle), y = Math.sin(angle), radius = 0.55 + Math.random() * 0.45, turn = i * 72;
        shard.className = "prestige-shard";
        shard.style.setProperty("--shard", ["#7856a7", "#50405f", "#a482bb", "#d0a970"][i % 4]);
        ui.prestigeShards.append(shard);
        animateVisual(shard, [
          { opacity: 1, transform: `translate(${x * 52 * radius}px, ${y * 52 * radius}px) rotate(${turn}deg) scale(${radius})` },
          { opacity: 1, offset: 0.34, transform: `translate(${x * spread * radius}px, ${y * 110}px) rotate(${turn + 80}deg) scale(${radius * 0.85})` },
          { opacity: 0, transform: `translate(${x * spread * radius}px, ${y * 72 + 155}px) rotate(${turn + 200}deg) scale(0.15)` }
        ], duration);
      }
      animateVisual(ui.prestigeShards, [{ opacity: 1 }, { opacity: 1 }], duration, 0, false, () => {
        ui.prestigeShards.replaceChildren(); prestigeCollapsing = false;
        closeScreen(ui.prestigeOverlay);
        showToast(() => t("prestige.newMine", { reward: priceFormatter.format(reward) }), "#ffe093");
        announce(() => t("prestige.done", { reward: priceFormatter.format(reward) }));
        ui.scene.focus({ preventScroll: true });
      });
    }

    function openAchievements() {
      if (find || saveState.pendingArtifact || artifactFlight || !ui.achievementsOverlay.hidden) return;
      saveState.unseenAchievements = false; updateAchievementBadge(); renderAchievements(); ui.achievementGrid.scrollTop = 0;
      openScreen(ui.achievementsOverlay); document.getElementById("close-achievements").focus({ preventScroll: true }); persistSave();
    }

    function closeAchievements() {
      closeScreen(ui.achievementsOverlay); ui.openAchievements.focus({ preventScroll: true });
    }
