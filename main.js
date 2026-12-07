    "use strict";

    const ui = {
      game: document.getElementById("game"), stage: document.getElementById("stage"), scene: document.getElementById("scene"), shade: document.getElementById("screen-shade"),
      header: document.querySelector(".header"), dock: document.querySelector(".dock"),
      coins: document.getElementById("coins"), wallet: document.getElementById("wallet"), best: document.getElementById("best"),
      prestigeHud: document.getElementById("prestige-hud"), openPrestige: document.getElementById("open-prestige"), prestigeHudPreview: document.getElementById("prestige-hud-preview"),
      prestigeOverlay: document.getElementById("prestige-overlay"), prestigeContent: document.getElementById("prestige-content"), prestigeDialogPreview: document.getElementById("prestige-dialog-preview"),
      prestigeStart: document.getElementById("prestige-start"), confirmPrestige: document.getElementById("confirm-prestige"), cancelPrestige: document.getElementById("cancel-prestige"),
      prestigeCollapse: document.getElementById("prestige-collapse"), prestigeShards: document.getElementById("prestige-shards"), prestigeCaption: document.getElementById("prestige-collapse-caption"),
      openWorkshop: document.getElementById("open-workshop"), workshopHudWallet: document.getElementById("workshop-hud-wallet"), workshopOverlay: document.getElementById("workshop-overlay"),
      workshopGrid: document.getElementById("workshop-grid"), workshopWallet: document.getElementById("workshop-wallet"), closeWorkshop: document.getElementById("close-workshop"),
      sound: document.getElementById("sound-toggle"), soundVolume: document.getElementById("sound-volume"), soundLevel: document.getElementById("sound-level"), music: document.getElementById("music-toggle"),
      settingsOverlay: document.getElementById("settings-overlay"), openSettings: document.getElementById("open-settings"), closeSettings: document.getElementById("close-settings"),
      language: document.getElementById("settings-language"),
      debugPanel: document.getElementById("balance-debug"), debugCoins: document.getElementById("debug-coins"), debugStones: document.getElementById("debug-stones"), debugPrice: document.getElementById("debug-price"),
      debugNodes: document.getElementById("debug-nodes"), debugDepth: document.getElementById("debug-depth"), debugZaboi: document.getElementById("debug-zaboi"), debugEta: document.getElementById("debug-eta"), debugOwned: document.getElementById("debug-owned"),
      debugRun: document.getElementById("debug-run"), debugAssumptions: document.getElementById("debug-assumptions"), debugResult: document.getElementById("debug-result"),
      debugBuild: document.getElementById("debug-build"), debugMode: document.getElementById("debug-mode"), debugSaveTime: document.getElementById("debug-save-time"),
      debugPlatform: document.getElementById("debug-platform"), debugPlayer: document.getElementById("debug-player"), debugCloud: document.getElementById("debug-cloud"),
      debugFile: document.getElementById("debug-save-file"), debugReport: document.getElementById("debug-report-text"), settingsBuild: document.getElementById("settings-build"),
      showcaseChip: document.getElementById("showcase-chip"), showcaseCount: document.getElementById("showcase-count"), showcaseBonus: document.getElementById("showcase-bonus"),
      museumChip: document.getElementById("museum-chip"), museumCount: document.getElementById("museum-count"), museumBonus: document.getElementById("museum-bonus"),
      openMuseum: document.getElementById("open-museum"), museumOverlay: document.getElementById("museum-overlay"), museumGrid: document.getElementById("museum-grid"),
      museumTitle: document.getElementById("museum-title"), museumPanelBonus: document.getElementById("museum-panel-bonus"), museumLocked: document.getElementById("museum-locked"),
      museumProgress: document.getElementById("museum-progress"), museumFill: document.getElementById("museum-fill"), museumMilestones: document.getElementById("museum-milestones"),
      openArtifacts: document.getElementById("open-artifacts"), artifactDot: document.getElementById("artifact-dot"), artifactsOverlay: document.getElementById("artifacts-overlay"),
      artifactsTitle: document.getElementById("artifacts-title"), artifactsGrid: document.getElementById("artifacts-grid"),
      artifactFindOverlay: document.getElementById("artifact-find-overlay"), artifactChip: document.getElementById("artifact-find-chip"), artifactOrbit: document.getElementById("artifact-orbit"),
      artifactHalo: document.getElementById("artifact-halo"), artifactSymbol: document.getElementById("artifact-symbol"), artifactName: document.getElementById("artifact-find-name"),
      artifactDescription: document.getElementById("artifact-description"), artifactEffect: document.getElementById("artifact-effect"), artifactUpgrade: document.getElementById("artifact-upgrade"),
      artifactLevel: document.getElementById("artifact-find-level"), artifactLevels: document.getElementById("artifact-find-levels"), collectArtifact: document.getElementById("collect-artifact"), luckBanner: document.getElementById("luck-banner"),
      offlineOverlay: document.getElementById("offline-overlay"), offlineClaim: document.getElementById("offline-claim"), offlineTime: document.getElementById("offline-time"), offlinePower: document.getElementById("offline-power"),
      offlineStones: document.getElementById("offline-stones"), offlineCoins: document.getElementById("offline-coins"), offlineLimit: document.getElementById("offline-limit"), offlineCap: document.getElementById("offline-cap"),
      openAchievements: document.getElementById("open-achievements"), achievementDot: document.getElementById("achievement-dot"), achievementsOverlay: document.getElementById("achievements-overlay"),
      achievementCount: document.getElementById("achievement-count"), achievementProgress: document.getElementById("achievement-progress"), achievementFill: document.getElementById("achievement-fill"),
      achievementCategories: document.getElementById("achievement-categories"), achievementGrid: document.getElementById("achievement-grid"), achievementCategoryHead: document.getElementById("achievement-category-head"),
      achievementCategoryTitle: document.getElementById("achievement-category-title"), achievementCategoryProgress: document.getElementById("achievement-category-progress"), achievementCategoryBonus: document.getElementById("achievement-category-bonus"),
      achievementTotalBonus: document.getElementById("achievement-total-bonus"), achievementToasts: document.getElementById("achievement-toasts"),
      autosell: document.getElementById("autosell-toggle"), openTree: document.getElementById("open-tree"), treeDot: document.getElementById("tree-dot"),
      treeOverlay: document.getElementById("tree-overlay"), treeCoins: document.getElementById("tree-coins"), treeSummary: document.getElementById("tree-summary"),
      treeHint: document.getElementById("tree-hint"),
      treeNodes: document.getElementById("tree-nodes"), treeLines: document.getElementById("tree-lines"), treeLabels: document.getElementById("tree-labels"),
      treeHeader: document.getElementById("tree-header"), treeWorld: document.getElementById("tree-world"), treeScroll: document.getElementById("tree-scroll"), treeZoom: document.getElementById("tree-zoom"),
      skillLayer: document.getElementById("skill-sheet-layer"), skillSheet: document.getElementById("skill-sheet"), skillShade: document.getElementById("skill-shade"), skillClose: document.getElementById("close-skill"),
      skillIcon: document.getElementById("skill-sheet-icon"), skillBranch: document.getElementById("skill-branch"), skillName: document.getElementById("skill-name"), skillStatus: document.getElementById("skill-status"),
      skillDescription: document.getElementById("skill-description"), skillEffectLabel: document.getElementById("skill-effect-label"), skillEffectValues: document.getElementById("skill-effect-values"),
      skillCurrent: document.getElementById("skill-effect-current"), skillNext: document.getElementById("skill-effect-next"), skillNextValue: document.getElementById("skill-next-value"), skillArrow: document.getElementById("skill-effect-arrow"),
      skillLevel: document.getElementById("skill-level"), skillLevels: document.getElementById("skill-levels"), skillActions: document.getElementById("skill-actions"),
      skillBuy: document.getElementById("skill-buy"), skillBuyMax: document.getElementById("skill-buy-max"), skillBuyNote: document.getElementById("skill-buy-note"), skillLockedReason: document.getElementById("skill-locked-reason"),
      showcaseOverlay: document.getElementById("showcase-overlay"), showcaseSlots: document.getElementById("showcase-slots"),
      showcasePanelBonus: document.getElementById("showcase-panel-bonus"), showcaseNote: document.getElementById("showcase-note"),
      findOverlay: document.getElementById("find-overlay"), findCard: document.getElementById("find-card"), findStone: document.getElementById("find-stone"),
      findName: document.getElementById("find-name"), findRarity: document.getElementById("find-rarity"), findWeight: document.getElementById("find-weight"),
      findPrice: document.getElementById("find-price"), findCounter: document.getElementById("find-counter"), findSell: document.getElementById("find-sell"),
      findShowcase: document.getElementById("find-showcase"), findReason: document.getElementById("find-reason"), findEdge: document.getElementById("find-edge"),
      findMuseum: document.getElementById("find-museum"), findMuseumLabel: document.getElementById("find-museum-label"), findMuseumHint: document.getElementById("find-museum-hint"),
      findActions: document.getElementById("find-actions"), milestoneBanner: document.getElementById("milestone-banner"), depthBanner: document.getElementById("depth-banner"),
      mythicFlash: document.getElementById("mythic-flash"), mythicRays: document.getElementById("mythic-rays"), mythicBanner: document.getElementById("mythic-banner"),
      findPrimary: document.getElementById("find-primary"), findCut: document.getElementById("find-cut"), findCutFee: document.getElementById("find-cut-fee"),
      findRedo: document.getElementById("find-redo"), findRedoFee: document.getElementById("find-redo-fee"),
      cutTitle: document.getElementById("cut-title"), cutControls: document.getElementById("cut-controls"), cutStop: document.getElementById("cut-stop"),
      cutMeter: document.getElementById("cut-meter"), cutPrompt: document.getElementById("cut-prompt"), cutHelp: document.getElementById("cut-help"),
      cutResult: document.getElementById("cut-result"), cutSummary: document.getElementById("cut-summary"),
      cutStats: document.getElementById("cut-stats"), cutCount: document.getElementById("cut-count"), perfectCutCount: document.getElementById("perfect-cut-count"),
      zaboiPicker: document.getElementById("zaboi-picker"), depth: document.getElementById("depth-label"), health: document.getElementById("rock-health"), healthCount: document.getElementById("health-count"),
      zaboiLabel: document.getElementById("zaboi-label"),
      miningDetail: document.getElementById("mining-detail"), drillStatus: document.getElementById("drill-status"),
      drillLabel: document.getElementById("drill-label"), drillFill: document.getElementById("drill-fill"), drillOffline: document.getElementById("drill-offline"),
      toast: document.getElementById("toast"), announcement: document.getElementById("announcement"), storageWarning: document.getElementById("storage-warning")
    };
    const sceneCtx = ui.scene.getContext("2d");
    const skillNodes = new Map();
    const nodeLayout = new Map();
    const showcaseCanvases = new Map();
    const museumCanvases = new Map();
    const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
    const motionStyle = getComputedStyle(document.documentElement);
    const motionMs = name => parseFloat(motionStyle.getPropertyValue(name));
    const transitionSeconds = motionMs("--dur-slow") / 1000;
    const screens = [ui.findOverlay, ui.treeOverlay, ui.showcaseOverlay, ui.museumOverlay, ui.achievementsOverlay, ui.artifactsOverlay, ui.workshopOverlay, ui.prestigeOverlay, ui.settingsOverlay, ui.artifactFindOverlay, ui.offlineOverlay];
    const visualMotions = new Map();
    let reduceMotion = motionPreference.matches;
    let findGhost = null, hudSnapshot = null, prestigeCollapsing = false;
    let treeConnections = [], treeLineCtx = null, treeLineElapsed = transitionSeconds;
    let lastAutosave = null, storageWarningShown = false, awaySince = null, offlineOpener = null;
    const localSave = MineStorage.load(), hadLocal = !!localSave, localSavedAt = localSave?.lastSeen ?? 0;
    let saveState = localSave ?? newSaveState();
    if (syncLanguagePreference()) localizePage();
    let cloudSyncEnabled = false, forceCloudSave = false, cloudReloading = false;
    let stats = recomputeStats();
    let debugSession = newDebugSession();
    const numberTweens = new Map();
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    let sceneWidth = 1, sceneHeight = 1;
    let boulder = null, cave = null, caveTransition = null, zaboiTransition = null, vignette = null, mist = null, dustImage = null;
    let clock = 0, lastTime = null, drillElapsed = 0, drillElapsed2 = stats.drillPeriod / 2, drillHit = 0, drillHit2 = 0, impact = 0, impactStrength = 1, screenShake = 0, toastRemaining = 0;
    let respawnRemaining = saveState.rock.hp === 0 ? CONFIG.respawnDelay : 0, spawnRemaining = 0.26, breakFlash = 0, zoomRemaining = 0, depthBanner = 0;
    let particles = [], swings = [], dustClouds = [], ripples = [], rarePulse = null;
    let crackVisual = saveState.rock.crackStage, parallax = { x: 0, y: 0 }, parallaxTarget = { x: 0, y: 0 };
    let fpsSample = { time: 0, frames: 0 }, lowFx = false;
    let treeView = { x: 0, y: 0, s: 1 }, treeTween = null, treeSize = { width: 1, height: 1 };
    const treePointers = new Map();
    let treeGesture = null, lastTreeTap = null, selectedSkill = null, sheetDrag = null;
    let find = null;
    let artifactOrigin = null, artifactFlight = null, luckRemaining = 0;
    let museumOpener = null, milestoneRemaining = 0, mythicRemaining = 0;
    let achievementCategory = CONFIG.achievementCategories[0].id, achievementToastDelay = 0, achievementToastSpace = 0;
    const achievementToastQueue = [], activeAchievementToasts = [];
    let frameId = 0, resizeFrame = 0;
    const chipPath = polygon([{ x: -1, y: -0.35 }, { x: 0.3, y: -0.7 }, { x: 1, y: 0.4 }, { x: -0.45, y: 0.7 }]);
    const cutFacetPath = polygon([{ x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }]);
    const dustRandom = seededRandom(35071);
    const motes = Array.from({ length: 16 }, () => ({ x: dustRandom(), y: dustRandom(), speed: 0.004 + dustRandom() * 0.008, phase: dustRandom() * Math.PI * 2, size: 0.7 + dustRandom(), alpha: 0.10 + dustRandom() * 0.16 }));

    function persistSave(replace = false, forceCloud = false) {
      if (cloudReloading) return;
      // Не оплачиваем уже прошедшее время повторно после восстановления часов.
      saveState.lastSeen = Math.max(saveState.lastSeen ?? 0, awaySince ?? Date.now());
      if (MineStorage.save(saveState, replace === true)) {
        lastAutosave = new Date();
        if (DEBUG) updateAutosaveTime();
      }
      warnIfStorageUnavailable();
      forceCloudSave ||= forceCloud;
      if (cloudSyncEnabled && (forceCloudSave || performance.now() >= firstCloudSaveAt)) {
        MinePlatform.saveCloud(saveState, forceCloudSave);
        forceCloudSave = false;
      }
    }

    function enableCloudSync() {
      cloudSyncEnabled = true;
      if (forceCloudSave) persistSave();
      else setTimeout(persistSave, Math.max(0, firstCloudSaveAt - performance.now()));
    }

    function restoreCloudSave(state) {
      const savedLocally = MineStorage.save(state, true);
      try {
        const key = "mine.cloud-reloaded";
        if (savedLocally && !sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          cloudReloading = true;
          location.reload();
          return;
        }
      } catch (_) { cloudReloading = false; }
      const since = state.lastSeen;
      applySaveState(state);
      offerOfflineReward(since);
      forceCloudSave = false;
      enableCloudSync();
    }

    function syncLanguagePreference() {
      ui.language.value = saveState.settings.lang;
      return setMineLanguage(saveState.settings.lang, MinePlatform.lang);
    }

    function refreshGameLocale() {
      localizePage(); refreshMessages();
      for (const button of ui.zaboiPicker.children) {
        button.querySelector(".face-name").lastChild.data = CONFIG.zaboi[button.dataset.zaboi].name;
      }
      numberTweens.forEach(tween => { tween.pending = true; });
      updateControls(); updateBestDisplay();
      window.MineExpedition?.render();
      for (const [screen, selector, render] of [
        [ui.settingsOverlay, ".settings-autosell input", renderAutoSellSettings],
        [ui.showcaseOverlay, ".showcase-sell", renderShowcase],
        [ui.artifactsOverlay, "[data-upgrade-artifact]", renderArtifacts],
        [ui.workshopOverlay, "[data-workshop]", renderWorkshop]
      ]) {
        if (screen.hidden) continue;
        const controls = [...screen.querySelectorAll(selector)];
        const focus = controls.indexOf(document.activeElement), opener = controls.indexOf(offlineOpener);
        render();
        if (focus >= 0 || opener >= 0) {
          const replacements = screen.querySelectorAll(selector);
          if (focus >= 0) replacements[focus]?.focus({ preventScroll: true });
          if (opener >= 0) offlineOpener = replacements[opener];
        }
      }
      if (!ui.museumOverlay.hidden) renderMuseum();
      if (!ui.achievementsOverlay.hidden) renderAchievements();
      if (findGhost) { cancelVisual(findGhost); findGhost.remove(); findGhost = null; }
      if (find) { renderFindDetails(find.stone, find.cutSpeed); renderFindPanel(false); }
      refreshArtifactFind?.();
      if (!ui.offlineOverlay.hidden) {
        const reward = calculateOfflineReward(saveState, stats);
        if (reward) renderOfflineReward(reward);
      }
      // Closing panels may only have a snapshot in the old language left.
      for (const screen of screens) if (screen.hidden && screen.classList.contains("is-closing")) visualMotions.get(screen.firstElementChild)?.finish();
      if (ui.skillLayer.classList.contains("is-closing")) visualMotions.get(ui.skillSheet)?.finish();
      activeAchievementToasts.forEach(({ el, entry }) => renderAchievementToast(el, entry));
      positionAchievementToasts(); window.MineTutorial?.refresh();
    }

    async function initPlatform() {
      if (!await MinePlatform.init()) return;
      if (syncLanguagePreference()) refreshGameLocale();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        MinePlatform.ready();
        MinePlatform.gameplayStart();
      }));
      const cloud = await MinePlatform.loadCloud();
      if (MinePlatform.status.error) return; // После неудачного чтения облако могло остаться новее.
      if (cloud && !hadLocal) { restoreCloudSave(cloud.state); return; }
      if (!cloud || cloud.savedAt <= localSavedAt + 5 * 60000) { enableCloudSync(); return; }

      const keepKey = "mine.cloud-keep";
      try { if (sessionStorage.getItem(keepKey)) { enableCloudSync(); return; } }
      catch (_) { /* Баннер всё равно можно скрыть до перезагрузки. */ }
      const banner = document.getElementById("cloud-banner");
      const [load, keep] = banner.querySelectorAll("button");
      load.addEventListener("click", () => { banner.hidden = true; restoreCloudSave(cloud.state); });
      keep.addEventListener("click", () => {
        banner.hidden = true;
        try { sessionStorage.setItem(keepKey, "1"); } catch (_) { /* Хранилище сессии недоступно. */ }
        ui.scene.focus({ preventScroll: true });
        enableCloudSync();
      });
      banner.hidden = false;
    }

    function saveDeparture() {
      MinePlatform.gameplayStop();
      // Фоновые таймеры и pagehide не должны сдвигать начало отсутствия.
      awaySince ??= Date.now();
      persistSave(false, true);
    }

    function resumePage() {
      if (document.hidden) return;
      MinePlatform.gameplayStart();
      if (awaySince === null) return;
      const since = Math.max(awaySince, saveState.lastSeen ?? 0), now = Date.now();
      awaySince = null;
      if (now - since > CONFIG.offline.hiddenMinMs) offerOfflineReward(since, now);
      persistSave();
    }

    function resetProgress() {
      if (!confirm(t("settings.confirmReset"))) return;
      MineStorage.clear(); lastAutosave = null;
      applySaveState(newSaveState());
      persistSave();
      ui.scene.focus({ preventScroll: true });
      showToast(() => t("settings.resetDone"));
    }

    function applySaveState(state, keepScreen = null) {
      find?.animation?.cancel(); find?.clone?.remove(); find = null;
      if (artifactFlight) { cancelVisual(artifactFlight.clone); artifactFlight.clone.remove(); artifactFlight = null; }
      artifactOrigin = null; ui.artifactsGrid.replaceChildren();
      [...visualMotions.keys()].forEach(cancelVisual);
      document.querySelectorAll(".coin-flight").forEach(el => el.remove()); offlineOpener = null;
      findGhost?.remove(); findGhost = null;
      window.MineExpedition?.reset();
      screens.forEach(el => { if (el !== keepScreen) closeScreen(el); });
      if (keepScreen !== ui.prestigeOverlay && prestigeCollapsing) {
        prestigeCollapsing = false; ui.prestigeShards.replaceChildren();
      }
      museumCanvases.clear(); ui.museumGrid.replaceChildren();
      achievementToastQueue.length = 0; activeAchievementToasts.length = 0; ui.achievementToasts.replaceChildren(); achievementToastDelay = 0;
      achievementCategory = CONFIG.achievementCategories[0].id; ui.achievementGrid.replaceChildren();
      saveState = state;
      const localeChanged = syncLanguagePreference();
      forceCloudSave = true;
      applyAudioSettings();
      stats = recomputeStats();
      debugSession = newDebugSession();
      ui.debugResult.replaceChildren(); ui.treeHint.hidden = true;
      particles = []; swings = []; dustClouds = []; ripples = []; rarePulse = null;
      clock = 0; drillElapsed = 0; drillElapsed2 = stats.drillPeriod / 2; drillHit = 0; drillHit2 = 0; impact = 0; screenShake = 0;
      respawnRemaining = state.rock.hp === 0 ? CONFIG.respawnDelay : 0; spawnRemaining = 0.26; breakFlash = 0; zoomRemaining = 0; depthBanner = 0;
      crackVisual = state.rock.crackStage;
      caveTransition = zaboiTransition = null;
      if (keepScreen !== ui.prestigeOverlay) numberTweens.clear();
      animateCoins();
      milestoneRemaining = 0; ui.milestoneBanner.classList.remove("visible"); ui.milestoneBanner.textContent = "";
      luckRemaining = 0; ui.luckBanner.classList.remove("visible"); ui.luckBanner.textContent = "";
      ui.depthBanner.classList.remove("visible"); ui.depthBanner.textContent = ""; hudSnapshot = null;
      mythicRemaining = 0; ui.mythicBanner.classList.remove("visible"); ui.mythicBanner.textContent = "";
      checkAchievements();
      syncModalState(); resize(); updateControls(); renderShowcase(); updateBestDisplay();
      if (saveState.finds) showNextFind();
      else if (saveState.pendingArtifact) showArtifactFind();
      offerOfflineReward();
      if (localeChanged) refreshGameLocale();
      else window.MineTutorial?.refresh();
      if (DEBUG) { updateAutosaveTime(); updateBalanceDebug(); }
    }
    function update(dt) {
      if (worldPaused()) return;
      dt = Math.min(0.05, Math.max(0, dt));
      clock += dt;
      impact = Math.max(0, impact - dt);
      screenShake = Math.max(0, screenShake - dt);
      breakFlash = Math.max(0, breakFlash - dt);
      zoomRemaining = Math.max(0, zoomRemaining - dt);
      spawnRemaining = Math.max(0, spawnRemaining - dt);
      drillHit = Math.max(0, drillHit - dt);
      drillHit2 = Math.max(0, drillHit2 - dt);
      const switching = !!zaboiTransition;
      if (switching) {
        zaboiTransition.elapsed += dt;
        if (zaboiTransition.elapsed >= CONFIG.zaboiSwitchSeconds - 1e-9) { zaboiTransition = null; updateHealth(); }
      }
      if (respawnRemaining > 0) {
        respawnRemaining = Math.max(0, respawnRemaining - dt);
        if (respawnRemaining === 0) {
          saveState.rock = freshRock(stats.maxHits);
          spawnRemaining = 0.26;
          crackVisual = 0;
          rebuildBoulder();
          updateHealth();
        }
      }
      particles.forEach(particle => {
        particle.age += dt; particle.x += particle.vx * dt; particle.y += particle.vy * dt;
        particle.vy += 480 * dt; particle.angle += particle.spin * dt;
      });
      particles = particles.filter(particle => particle.age < particle.life);
      swings.forEach(swing => { swing.age += dt; });
      swings = swings.filter(swing => swing.age < 0.1);
      dustClouds.forEach(cloud => { cloud.age += dt; });
      dustClouds = dustClouds.filter(cloud => cloud.age < 0.4);
      ripples.forEach(ripple => { ripple.age += dt; });
      ripples = ripples.filter(ripple => ripple.age < ripple.life);
      const hp = saveState.rock.hp, fraction = hp / Math.max(1, stats.maxHits), stage = saveState.rock.crackStage, bounds = [0.60, 0.35, 0.15];
      const stageStart = stage === 0 ? 1 : bounds[Math.min(2, stage - 1)], stageEnd = bounds[Math.min(2, stage)];
      const crackTarget = stage >= 3 ? 3 : Math.min(3, stage + Math.max(0, Math.min(1, (stageStart - fraction) / (stageStart - stageEnd))));
      crackVisual += (crackTarget - crackVisual) * Math.min(1, dt * 10);
      if (reduceMotion || lowFx) { parallaxTarget.x = 0; parallaxTarget.y = 0; }
      const follow = Math.min(1, dt * 9);
      parallax.x += (parallaxTarget.x - parallax.x) * follow;
      parallax.y += (parallaxTarget.y - parallax.y) * follow;
      if (rarePulse) { rarePulse.elapsed += dt; if (rarePulse.elapsed >= 0.7) rarePulse = null; }
      if (!switching && stats.drillEnabled && saveState.rock.hp > 0) {
        drillElapsed += dt;
        if (stats.drillCount > 1) drillElapsed2 += dt;
        if (drillElapsed >= stats.drillPeriod) { drillElapsed %= stats.drillPeriod; autoStrike(0); }
        if (stats.drillCount > 1 && !worldPaused() && saveState.rock.hp > 0 && drillElapsed2 >= stats.drillPeriod) { drillElapsed2 %= stats.drillPeriod; autoStrike(1); }
      }
      const nextDrill = stats.drillCount > 1 ? Math.max(drillElapsed, drillElapsed2) : drillElapsed;
      const drillFill = `scaleX(${stats.drillEnabled ? nextDrill / stats.drillPeriod : 0})`;
      if (ui.drillFill.style.transform !== drillFill) ui.drillFill.style.transform = drillFill;
    }

    function updateUI(dt) {
      updateAchievementToasts(dt);
      if (!ui.offlineOverlay.hidden) return;
      if (DEBUG) {
        debugSession.seconds += dt; debugSession.refresh += dt;
        if (debugSession.refresh >= 1) { debugSession.refresh %= 1; updateBalanceDebug(); }
      }
      if (treeTween && !ui.treeOverlay.hidden) {
        const tween = treeTween;
        tween.elapsed += dt;
        const t = reduceMotion ? 1 : Math.min(1, tween.elapsed / tween.duration), amount = springEase(t);
        applyTreeView({ x: tween.from.x + (tween.to.x - tween.from.x) * amount, y: tween.from.y + (tween.to.y - tween.from.y) * amount,
          s: tween.from.s + (tween.to.s - tween.from.s) * amount });
        if (t === 1) treeTween = null;
      }
      if (toastRemaining > 0) {
        toastRemaining = Math.max(0, toastRemaining - dt);
        if (toastRemaining === 0) ui.toast.classList.remove("visible");
      }
      if (luckRemaining > 0) {
        luckRemaining = Math.max(0, luckRemaining - dt);
        if (luckRemaining === 0) ui.luckBanner.classList.remove("visible");
      }
      if (milestoneRemaining > 0) {
        milestoneRemaining = Math.max(0, milestoneRemaining - dt);
        if (milestoneRemaining === 0) ui.milestoneBanner.classList.remove("visible");
      }
      if (mythicRemaining > 0) {
        mythicRemaining = Math.max(0, mythicRemaining - dt);
        if (mythicRemaining === 0) ui.mythicBanner.classList.remove("visible");
      }
      if (depthBanner > 0) {
        // К этому моменту звук раскола уже освободил источники.
        if (depthBanner > 1.2 && depthBanner - dt <= 1.2) MineAudio.play("depth");
        depthBanner = Math.max(0, depthBanner - dt);
        if (depthBanner === 0) ui.depthBanner.classList.remove("visible");
      }
      if (!ui.treeOverlay.hidden && treeLineElapsed < transitionSeconds) {
        treeLineElapsed = reduceMotion ? transitionSeconds : Math.min(transitionSeconds, treeLineElapsed + dt);
        drawTreeLines();
      }
      if (find?.voidDots && !reduceMotion) find.voidElapsed += dt;
      if (find && find.action) {
        find.elapsed += dt;
        if (find.elapsed >= find.duration) finishFindAction();
      } else if (find?.stone.cut?.phase === "cutting") {
        find.cutElapsed += dt;
        find.marker = cutMarkerAt(find.cutElapsed, stats, find.cutSpeed);
        drawCutMeter(); renderFindStone();
      } else if (find?.stone.cut?.phase === "result" && find.cutResultElapsed < 0.85) {
        find.cutResultElapsed = Math.min(0.85, find.cutResultElapsed + dt);
        renderFindStone();
      } else if (find?.voidDots && !reduceMotion) renderFindStone();
    }

    function easeOut(t) { return 1 - (1 - t) ** 3; }

    function springEase(t) {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      const damping = 8, frequency = 9;
      return 1 - Math.exp(-damping * t) * (Math.cos(frequency * t) + damping / frequency * Math.sin(frequency * t));
    }

    function tweenNumber(from, to, ms, render) {
      numberTweens.set(render, { from, to, value: from, ms, start: performance.now(), pending: true });
    }

    function setNumberTarget(to, render, refresh = false) {
      const tween = numberTweens.get(render);
      if (!tween || tween.to !== to) tweenNumber(tween?.value ?? to, to, motionMs("--dur"), render);
      else if (refresh) tween.pending = true;
    }

    function renderNumbers(now) {
      for (const [render, tween] of numberTweens) {
        if (!tween.pending) continue;
        const t = reduceMotion || tween.from === tween.to ? 1 : Math.min(1, Math.max(0, (now - tween.start) / tween.ms));
        tween.value = t === 1 ? tween.to : tween.from + (tween.to - tween.from) * springEase(t);
        tween.pending = t < 1;
        if (!tween.pending) tween.from = tween.to;
        render(tween.value);
      }
    }

    function trackFps(dt) {
      if (lowFx || reduceMotion || clock < 1 || dt <= 0) return;
      fpsSample.time += dt; fpsSample.frames++;
      if (fpsSample.time < 2) return;
      if (fpsSample.frames / fpsSample.time < 45) { lowFx = true; document.documentElement.classList.add("low-fx"); }
      fpsSample = { time: 0, frames: 0 };
    }

    function startFrame() {
      if (!document.hidden && !frameId) frameId = requestAnimationFrame(frame);
    }

    function frame(now) {
      frameId = 0;
      if (document.hidden) return;
      startFrame();
      const dt = lastTime === null ? 0 : Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      updateUI(dt);
      const paused = worldPaused();
      if (!paused) trackFps(dt);
      if (!paused) update(dt);
      const movingCave = !!caveTransition;
      if (caveTransition && (caveTransition.elapsed += dt) >= transitionSeconds) caveTransition = null;
      if (!paused || movingCave) renderScene();
      renderNumbers(now);
    }


    MineAudio.init();
    applyAudioSettings();
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "click"]) document.addEventListener(type, handleOverlayInput, true);
    ui.sound.addEventListener("overlaypress", () => {
      saveState.audio.enabled = !saveState.audio.enabled;
      applyAudioSettings(); persistSave();
    });
    ui.soundVolume.addEventListener("input", () => {
      saveState.audio.volume = ui.soundVolume.valueAsNumber / 100;
      applyAudioSettings();
    });
    ui.soundVolume.addEventListener("change", () => persistSave());
    ui.music.addEventListener("change", () => {
      saveState.audio.music = ui.music.checked;
      applyAudioSettings(); persistSave();
    });
    ui.language.addEventListener("change", () => {
      saveState.settings.lang = ui.language.value;
      if (syncLanguagePreference()) refreshGameLocale();
      persistSave(false, true);
    });
    window.addEventListener("languagechange", () => {
      if (syncLanguagePreference()) refreshGameLocale();
    });
    function playUIAction(event) {
      if (event.target.closest?.("button:not(:disabled, [data-action-sound], .skill-node), summary")) MineAudio.play("ui");
    }
    document.addEventListener("click", playUIAction, true);
    document.addEventListener("overlaypress", playUIAction, true);
    document.addEventListener("scroll", event => {
      if (event.target.closest?.(".overlay")) positionAchievementToasts();
    }, true);

    selfCheck();
    {
      const { tutorial, ...oldSave } = newSaveState();
      const resumed = validateSave({ ...oldSave, tutorial: { step: 2, done: false } })?.tutorial;
      console.assert(tutorial.step === 0 && !tutorial.done && validateSave(oldSave)?.tutorial.done
        && resumed?.step === 2 && !resumed.done, "Состояние обучения создаётся, мигрирует и восстанавливается");
    }
    if (DEBUG) enableDebug();
    const spec = CONFIG.simulation;
    ui.debugAssumptions.textContent = `Мягкая порода, ${spec.tapsPerSecond} тапа/с; ${spec.decisionSeconds} с на решение + ${CONFIG.saleAnimationSeconds} с анимации каждой продажи; ${spec.purchaseSeconds} с на узел; ${spec.artifactSeconds} с на сбор реликвии. Покупается самая дешёвая открытая цель. Все камни продаются вручную; автопродажа, огранка, витрина и музей не используются. Seed ${spec.seed}. Сроки rare/epic зависят от RNG.`;
    ui.debugRun.addEventListener("overlaypress", () => {
      ui.debugRun.disabled = true;
      try { renderBalanceSimulation(simulateBalance(spec.extendedSeconds)); }
      catch (error) { ui.debugResult.textContent = "Ошибка прогона: " + error.message; recordError("Баланс", error); }
      finally { ui.debugRun.disabled = false; }
    });
    document.getElementById("debug-export").addEventListener("overlaypress", exportSave);
    document.getElementById("debug-import").addEventListener("overlaypress", () => ui.debugFile.click());
    ui.debugFile.addEventListener("change", importSave);
    document.getElementById("debug-copy").addEventListener("overlaypress", copyReport);
    document.getElementById("debug-offline").addEventListener("overlaypress", () => {
      if (!stats.drillEnabled) { showToast("Сначала купи бур.", "", true); return; }
      const now = Date.now();
      offerOfflineReward(now - 4 * HOUR_MS, now); persistSave();
    });
    document.getElementById("debug-prestige").addEventListener("overlaypress", () => {
      if (!DEBUG || ui.settingsOverlay.hidden || ui.settingsOverlay.inert) return;
      const { coinThreshold, depth } = CONFIG.prestige;
      saveState.runStats.coins = Math.max(saveState.runStats.coins, coinThreshold);
      saveState.runStats.maxDepth = Math.max(saveState.runStats.maxDepth, depth);
      updatePrestigeUI(); persistSave();
      ui.debugPanel.open = false;
      closeSettings();
      ui.openPrestige.focus({ preventScroll: true });
    });
    ui.offlineClaim.addEventListener("overlaypress", collectOfflineReward);
    let buildTaps = 0;
    setMessage(ui.settingsBuild, () => t("settings.build", { version: VERSION, date: BUILD_DATE }));
    ui.settingsBuild.addEventListener("overlaypress", () => {
      if (++buildTaps === 5) { buildTaps = 0; enableDebug(true); }
    });
    ui.openSettings.addEventListener("click", openSettings);
    ui.closeSettings.addEventListener("overlaypress", closeSettings);
    renderSkillTree();
    renderZaboiPicker();
    ui.museumProgress.setAttribute("aria-valuemax", CONFIG.minerals.length);
    ui.museumMilestones.innerHTML = CONFIG.museumMilestones.map(milestone => `<span data-count="${milestone.count}" style="left:${100 * milestone.count / CONFIG.minerals.length}%"><b>${milestone.count}</b><small></small></span>`).join("");
    CONFIG.museumMilestones.forEach((milestone, index) => setMessage(ui.museumMilestones.children[index].lastElementChild, () => museumMilestoneEffect(milestone)));
    checkAchievements();
    updateControls();
    renderShowcase();
    updateBestDisplay();
    animateCoins();
    resize();
    if (saveState.finds) showNextFind();
    else if (saveState.pendingArtifact) showArtifactFind();
    const startedAt = Date.now();
    const autosaveMs = 5000, firstCloudSaveAt = performance.now() + autosaveMs;
    offerOfflineReward(saveState.lastSeen, startedAt);
    window.MineTutorial?.refresh();
    if (document.hidden) awaySince = startedAt;
    persistSave();
    if (MineStorage.blocked && MineStorage.hasStorage()) showToast(() => t("save.blocked"));

    ui.scene.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      const rect = ui.scene.getBoundingClientRect();
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      if (strike(point)) event.preventDefault();
    });
    ui.scene.addEventListener("keydown", event => {
      if ((event.code === "Space" || event.code === "Enter") && !event.repeat) { event.preventDefault(); strike(); }
    });
    ui.scene.addEventListener("contextmenu", event => event.preventDefault());
    ui.openTree.addEventListener("click", () => {
      openSkillTree();
      if (!ui.treeOverlay.hidden && window.MineTutorial?.notify("tree")) persistSave();
    });
    document.getElementById("museum-tree").addEventListener("overlaypress", openSkillTree);
    document.getElementById("close-tree").addEventListener("overlaypress", closeSkillTree);
    ui.treeScroll.addEventListener("pointerdown", beginTreePointer);
    ui.treeScroll.addEventListener("pointermove", moveTreePointer);
    ui.treeScroll.addEventListener("pointerup", event => endTreePointer(event));
    ui.treeScroll.addEventListener("pointercancel", event => endTreePointer(event, true));
    ui.treeScroll.addEventListener("lostpointercapture", event => endTreePointer(event, true));
    ui.treeNodes.addEventListener("focusin", revealFocusedTreeNode);
    ui.treeScroll.addEventListener("contextmenu", event => event.preventDefault());
    ui.treeScroll.addEventListener("wheel", event => {
      event.preventDefault();
      if (!event.deltaY) return;
      const rect = ui.treeScroll.getBoundingClientRect();
      zoomSkillTree(event.deltaY < 0 ? 1.12 : 1 / 1.12, { x: event.clientX - rect.left - treeSize.width / 2, y: event.clientY - rect.top - treeSize.height / 2 });
    }, { passive: false });
    ui.treeOverlay.addEventListener("wheel", event => { if (event.ctrlKey) event.preventDefault(); }, { passive: false });
    document.getElementById("tree-zoom-in").addEventListener("overlaypress", () => zoomSkillTree(1.12));
    document.getElementById("tree-zoom-out").addEventListener("overlaypress", () => zoomSkillTree(1 / 1.12));
    document.getElementById("tree-zoom-reset").addEventListener("overlaypress", () => resetSkillTree());
    ui.skillClose.addEventListener("overlaypress", () => closeSkillSheet());
    ui.skillShade.addEventListener("overlaypress", () => closeSkillSheet());
    ui.skillBuy.addEventListener("overlaypress", () => buySkill(selectedSkill));
    ui.skillBuyMax.addEventListener("overlaypress", () => buySkill(selectedSkill, true));
    new MutationObserver(() => {
      if (!ui.skillLayer.hidden) lockOverlayInput();
      positionAchievementToasts();
    }).observe(ui.skillLayer, { attributes: true, attributeFilter: ["hidden"] });
    ui.skillSheet.addEventListener("pointerdown", beginSheetPointer);
    ui.skillSheet.addEventListener("pointermove", moveSheetPointer);
    ui.skillSheet.addEventListener("pointerup", endSheetPointer);
    ui.skillSheet.addEventListener("pointercancel", event => endSheetPointer(event, true));
    ui.skillSheet.addEventListener("lostpointercapture", event => endSheetPointer(event, true));
    ui.showcaseChip.addEventListener("click", openShowcase);
    document.getElementById("close-showcase").addEventListener("overlaypress", closeShowcase);
    ui.showcaseOverlay.addEventListener("overlaypress", event => { if (event.target === ui.showcaseOverlay) closeShowcase(); });
    ui.openMuseum.addEventListener("click", openMuseum);
    document.getElementById("tree-museum").addEventListener("overlaypress", openMuseum);
    ui.museumChip.addEventListener("click", openMuseum);
    document.getElementById("close-museum").addEventListener("overlaypress", closeMuseum);
    ui.openArtifacts.addEventListener("click", openArtifacts);
    document.getElementById("close-artifacts").addEventListener("overlaypress", closeArtifacts);
    ui.openWorkshop.addEventListener("click", openWorkshop);
    ui.closeWorkshop.addEventListener("overlaypress", closeWorkshop);
    ui.workshopGrid.addEventListener("overlaypress", buyWorkshop);
    ui.openPrestige.addEventListener("click", openPrestige);
    ui.cancelPrestige.addEventListener("overlaypress", cancelPrestige);
    ui.confirmPrestige.addEventListener("overlaypress", confirmPrestige);
    ui.artifactFindOverlay.addEventListener("overlaypress", collectArtifact);
    ui.openAchievements.addEventListener("click", openAchievements);
    document.getElementById("close-achievements").addEventListener("overlaypress", closeAchievements);
    ui.achievementCategories.addEventListener("overlaypress", event => {
      const button = event.target.closest("[data-category]");
      if (!button || button.dataset.category === achievementCategory) return;
      achievementCategory = button.dataset.category; renderAchievements(); ui.achievementGrid.scrollTop = 0;
      revealItems(ui.achievementGrid.children);
    });
    ui.findSell.addEventListener("overlaypress", () => chooseFind("sell"));
    ui.findShowcase.addEventListener("overlaypress", () => chooseFind("showcase"));
    ui.findMuseum.addEventListener("overlaypress", () => chooseFind("museum"));
    ui.findCut.addEventListener("overlaypress", () => startCut());
    ui.findRedo.addEventListener("overlaypress", () => startCut(true));
    ui.cutStop.addEventListener("overlaypress", finishCut);
    ui.findCard.addEventListener("pointerdown", event => {
      if (event.isPrimary && event.button === 0 && !event.target.closest("button") && find?.stone.cut?.phase === "cutting") { event.preventDefault(); finishCut(); }
    });
    ui.autosell.addEventListener("click", () => {
      if (!stats.autoSellUnlocked || worldPaused()) return;
      saveState.autoSell = !saveState.autoSell; updateControls(); persistSave();
    });
    document.addEventListener("keydown", event => {
      const modal = !ui.offlineOverlay.hidden ? ui.offlineOverlay : !ui.skillLayer.hidden ? ui.skillLayer : screens.find(el => !el.hidden);
      if (!modal) return;
      if ((modal === ui.offlineOverlay || modal === ui.prestigeOverlay || find || !ui.artifactFindOverlay.hidden) && event.repeat && (event.key === " " || event.key === "Enter")) { event.preventDefault(); return; }
      if (event.key === "Tab") {
        const controls = [...modal.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, textarea"),
          ...document.querySelectorAll(".tutorial-bubble:not([hidden]) button:not([hidden])")]
          .filter(el => el.getClientRects().length > 0 && !el.closest("[inert], details:not([open]) > :not(summary)"));
        if (!controls.length) { event.preventDefault(); return; }
        const index = controls.indexOf(document.activeElement);
        if (index === -1 || (event.shiftKey && index === 0) || (!event.shiftKey && index === controls.length - 1)) {
          event.preventDefault(); controls[event.shiftKey ? controls.length - 1 : 0].focus({ preventScroll: modal !== ui.prestigeOverlay && modal !== ui.workshopOverlay && modal !== ui.settingsOverlay });
        }
      } else if (event.key === "Escape") {
        event.preventDefault();
        if (modal === ui.prestigeOverlay) cancelPrestige();
        else if (modal === ui.workshopOverlay) closeWorkshop();
        else if (modal === ui.skillLayer) closeSkillSheet();
        else if (modal === ui.treeOverlay) closeSkillTree();
        else if (modal === ui.showcaseOverlay) closeShowcase();
        else if (modal === ui.museumOverlay) closeMuseum();
        else if (modal === ui.artifactsOverlay) closeArtifacts();
        else if (modal === ui.achievementsOverlay) closeAchievements();
        else if (modal === ui.settingsOverlay) closeSettings();
      } else if (modal === ui.offlineOverlay) return;
      else if (!ui.artifactFindOverlay.hidden && event.target !== ui.scene && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
        if (event.code === "Space" || event.code === "Enter") { event.preventDefault(); collectArtifact(); }
      } else if (find && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
        if (find.stone.cut?.phase === "cutting" && (event.code === "Space" || event.code === "Enter")) { event.preventDefault(); finishCut(); }
        if (event.code === "Digit1" || event.code === "Numpad1") { event.preventDefault(); chooseFind("sell"); }
        if (event.code === "Digit2" || event.code === "Numpad2") { event.preventDefault(); chooseFind("showcase"); }
        if (event.code === "Digit3" || event.code === "Numpad3") { event.preventDefault(); startCut(find.stone.cut?.phase === "result"); }
        if (event.code === "Digit4" || event.code === "Numpad4") { event.preventDefault(); chooseFind("museum"); }
      }
    });
    document.getElementById("full-reset").addEventListener("overlaypress", resetProgress);
    window.addEventListener("resize", scheduleResize);
    window.addEventListener("pointermove", event => {
      parallaxTarget.x = (event.clientX / window.innerWidth - 0.5) * -12;
      parallaxTarget.y = (event.clientY / window.innerHeight - 0.5) * -8;
    }, { passive: true });
    window.addEventListener("deviceorientation", event => {
      if (event.gamma == null || event.beta == null) return;
      parallaxTarget.x = Math.max(-6, Math.min(6, -event.gamma * 0.12));
      parallaxTarget.y = Math.max(-4, Math.min(4, (event.beta - 45) * 0.08));
    }, { passive: true });
    const sceneResize = new ResizeObserver(scheduleResize);
    sceneResize.observe(ui.scene); sceneResize.observe(ui.stage);
    new ResizeObserver(scaleSkillTree).observe(ui.treeScroll);
    watchPixelRatio();
    motionPreference.addEventListener("change", event => {
      reduceMotion = event.matches;
      if (reduceMotion) {
        visualMotions.forEach(animation => animation.finish());
        if (treeTween) { applyTreeView(treeTween.to); treeTween = null; }
        caveTransition = rarePulse = null; particles = []; swings = []; dustClouds = []; ripples = []; screenShake = 0;
        crackVisual = saveState.rock.crackStage; parallax.x = parallax.y = parallaxTarget.x = parallaxTarget.y = 0;
        treeLineElapsed = transitionSeconds; drawTreeLines();
        if (find?.action) finishFindAction();
        if (artifactFlight) finishArtifactFlight();
      }
      renderFindStone(); renderScene();
    });
    setInterval(() => { if (!document.hidden && awaySince === null) persistSave(); }, autosaveMs);
    document.addEventListener("visibilitychange", () => {
      lastTime = null;
      if (document.hidden) {
        cancelAnimationFrame(frameId); cancelAnimationFrame(resizeFrame); frameId = resizeFrame = 0;
        MineAudio.suspend(); clearTreePointers(); if (sheetDrag) endSheetPointer({ pointerId: sheetDrag.id }, true); saveDeparture();
      } else { resumePage(); MineAudio.resume(); scheduleResize(); startFrame(); }
    });
    window.addEventListener("pagehide", saveDeparture);
    window.addEventListener("pageshow", resumePage);
    startFrame();
    initPlatform();

    async function registerServiceWorker() {
      if (!HOSTED || !isSecureContext || !("serviceWorker" in navigator)) return;
      try { await navigator.serviceWorker.register("./sw.js"); }
      catch (error) { recordError("Service Worker", error); }
    }
    registerServiceWorker();
