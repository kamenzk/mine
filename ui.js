    "use strict";

    function initUpdateBanner() {
      if (!HOSTED) return;
      const banner = document.getElementById("update-banner");
      if (!banner) return;
      const button = banner.querySelector("button"), workers = navigator.serviceWorker;
      let checking = false;

      async function checkVersion() {
        if (!navigator.onLine) { banner.hidden = true; return; }
        if (checking) return;
        checking = true;
        try {
          const response = await fetch("./version.json", { cache: "no-store" });
          const version = response.ok ? (await response.json())?.version : null;
          banner.hidden = !navigator.onLine || typeof version !== "string" || !version || version === VERSION;
        } catch (_) { banner.hidden = true; }
        finally { checking = false; }
      }

      async function updateWorker() {
        const registration = await workers?.getRegistration();
        if (!registration) return;
        await registration.update();
        if (!registration.installing && !registration.waiting) return;
        registration.waiting?.postMessage({ type: "SKIP_WAITING" });
        await new Promise(resolve => workers.addEventListener("controllerchange", resolve, { once: true }));
      }

      button.addEventListener("click", async () => {
        button.disabled = true;
        persistSave();
        let timer;
        try {
          await Promise.race([updateWorker(), new Promise(resolve => { timer = setTimeout(resolve, 2000); })]);
        } catch (_) { /* Перезагружаем, даже если обновить воркер не удалось. */ }
        finally { clearTimeout(timer); location.reload(); }
      });

      workers?.addEventListener("controllerchange", checkVersion);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) checkVersion(); });
      window.addEventListener("focus", checkVersion);
      window.addEventListener("offline", checkVersion);
      setInterval(checkVersion, 60000);
      checkVersion();
    }
    document.addEventListener("DOMContentLoaded", initUpdateBanner);

    let overlayPress = null, suppressClick = false, lastCloseAt = -Infinity, pointerDownAfterClose = false;

    function lockOverlayInput() {
      suppressClick = true;
      overlayPress = null;
    }

    function noteOverlayClosed() {
      lastCloseAt = performance.now();
      pointerDownAfterClose = false;
    }

    function overlayPressTarget(el) {
      return el?.closest("button, #skill-shade, #artifact-find-overlay") ?? (el === ui.showcaseOverlay ? el : null);
    }

    function handleOverlayInput(event) {
      const { type, target, pointerId, clientX: x, clientY: y } = event;
      if (type === "click" && ((!pointerDownAfterClose && performance.now() - lastCloseAt < 600) || suppressClick)) {
        suppressClick = false;
        // Нативная активация с клавиатуры не продолжает жест указателя.
        if (!event.isTrusted || event.detail || event.pointerType) {
          event.preventDefault(); event.stopImmediatePropagation(); return;
        }
      }
      if (type === "pointerdown" || type === "click") {
        const button = target.closest?.(".overlay") && overlayPressTarget(target);
        if (type === "pointerdown") {
          suppressClick = false;
          pointerDownAfterClose = true;
          if (event.isPrimary && event.button === 0) overlayPress = button && !button.matches(":disabled, .skill-node") ? { button, pointerId, x, y } : null;
          return;
        }
        if (!button || button.matches(".skill-node")) return;
        event.preventDefault(); event.stopImmediatePropagation();
        // Keyboard and assistive tech still activate native buttons via click.
        if (!event.detail && !event.pointerType && !button.matches(":disabled")) button.dispatchEvent(new Event("overlaypress", { bubbles: true }));
        return;
      }
      if (!overlayPress || overlayPress.pointerId !== pointerId) return;
      const { button, x: startX, y: startY } = overlayPress;
      if (type === "pointermove" && Math.hypot(x - startX, y - startY) <= 12) return;
      overlayPress = null;
      if (type === "pointerup" && button.isConnected && !button.matches(":disabled") && !button.closest("[inert]")) button.dispatchEvent(new Event("overlaypress", { bubbles: true }));
    }

    function cancelVisual(el) {
      visualMotions.get(el)?.cancel();
      visualMotions.delete(el);
      el.classList.remove("reveal-in");
      el.style.willChange = "";
    }

    function animateVisual(el, frames, duration, delay = 0, spring = false, onFinish) {
      cancelVisual(el);
      if (reduceMotion) { onFinish?.(); return null; }
      el.style.willChange = frames.some(frame => frame.transform) ? "transform, opacity" : "opacity";
      const animation = el.animate(frames, {
        duration: typeof duration === "string" ? motionMs(duration) : duration,
        delay, easing: motionStyle.getPropertyValue(spring ? "--ease-spring" : "--ease-out").trim(), fill: "both"
      });
      visualMotions.set(el, animation);
      animation.finished.then(() => {
        if (visualMotions.get(el) !== animation) return;
        visualMotions.delete(el); el.style.willChange = "";
        onFinish?.(); animation.cancel();
      }).catch(() => {
        if (visualMotions.get(el) === animation) { visualMotions.delete(el); el.style.willChange = ""; }
      });
      return animation;
    }

    const panelHidden = { opacity: 0, transform: "translateY(12px) scale(.94)" }, panelShown = { opacity: 1, transform: "none" };

    function cascadeDelay(index) { return Math.min(index, 5) * 35; }

    function revealItem(el, index = 0) {
      if (!el || reduceMotion) return;
      cancelVisual(el);
      el.style.setProperty("--i", String(Math.min(index, 8)));
      el.classList.remove("reveal-in");
      void el.offsetWidth;
      el.classList.add("reveal-in");
      el.addEventListener("animationend", () => el.classList.remove("reveal-in"), { once: true });
    }

    function revealItems(items) {
      if (!reduceMotion) [...items].filter(item => item && !item.closest("[hidden]")).slice(0, 8).forEach(revealItem);
    }

    function revealContents(el) {
      if (reduceMotion) return;
      if (el === ui.artifactFindOverlay) {
        revealArtifactFind();
      } else if (el === ui.findOverlay) {
        revealItems([ui.findStone, ui.findCard.querySelector(".find-info"), ui.cutTitle, ui.cutHelp, ...ui.findCard.querySelectorAll("button")]);
        sweepSheen(ui.findCard);
      } else if (el === ui.treeOverlay) {
        revealItems([ui.treeWorld.querySelector(".tree-hub"), ui.treeNodes, ...ui.treeLabels.children]);
      } else {
        const container = el === ui.museumOverlay ? ui.museumGrid : el === ui.achievementsOverlay ? ui.achievementGrid
          : el === ui.artifactsOverlay ? ui.artifactsGrid : el === ui.workshopOverlay ? ui.workshopGrid
          : el === ui.showcaseOverlay ? ui.showcaseSlots : el === ui.prestigeOverlay ? ui.prestigeContent
          : el.querySelector(".expedition-content") ?? el.firstElementChild;
        revealItems(container.children);
      }
    }

    function sweepSheen(el) {
      if (reduceMotion || !el) return;
      let sheen = el.querySelector(":scope > .find-sheen");
      if (!sheen) { sheen = document.createElement("span"); sheen.className = "find-sheen"; sheen.setAttribute("aria-hidden", "true"); el.append(sheen); }
      cancelVisual(sheen);
      animateVisual(sheen, [
        { opacity: 0, transform: "translateX(-160%) skewX(-16deg)" },
        { opacity: .85, offset: 0.25 },
        { opacity: 0, offset: 0.6, transform: "translateX(320%) skewX(-16deg)" }
      ], "--dur-slow");
    }

    function revealArtifactFind() {
      const orbit = ui.artifactOrbit.getBoundingClientRect(), scene = ui.scene.getBoundingClientRect();
      const origin = artifactOrigin || { x: scene.left + sceneWidth / 2, y: scene.top + sceneHeight * 0.49 };
      const dx = origin.x - orbit.left - orbit.width / 2, dy = origin.y - orbit.top - orbit.height / 2;
      const start = `translate(${dx}px, ${dy}px) scale(0.005)`;
      animateVisual(ui.artifactHalo, [{ opacity: 0, transform: start }, panelShown], "--dur");
      animateVisual(ui.artifactSymbol, [{ opacity: 0, transform: "scale(0.9)" }, panelShown], "--dur", 35, true);
      ui.artifactOrbit.querySelectorAll(".artifact-ring").forEach((ring, index) => {
        animateVisual(ring, [{ opacity: 0.4, transform: "scale(.85)" }, { opacity: 0, transform: `scale(${1.15 + index * 0.2})` }], "--dur", cascadeDelay(index));
      });
      revealItems([ui.artifactChip, ui.artifactName, ui.artifactFindOverlay.querySelector(".artifact-kind"), ui.artifactDescription, ui.artifactEffect,
        ui.artifactUpgrade, ui.artifactFindOverlay.querySelector(".artifact-level-block"), ui.collectArtifact]);
    }

    function syncScreenShade() {
      const visible = screens.some(el => !el.hidden);
      if (ui.shade.classList.contains("visible") !== visible) {
        const opacity = getComputedStyle(ui.shade).opacity;
        ui.shade.classList.toggle("visible", visible);
         animateVisual(ui.shade, [{ opacity }, { opacity: visible ? 1 : 0 }], visible ? "--dur" : "--dur-fast");
      }
      document.body.classList.toggle("screen-open", visible || screens.some(el => el.classList.contains("is-closing")));
    }

    function openScreen(el) {
      lockOverlayInput();
      const panel = el.firstElementChild, leaving = el.classList.contains("is-closing");
      const start = leaving ? { opacity: getComputedStyle(panel).opacity, transform: getComputedStyle(panel).transform } : panelHidden;
      el.hidden = false; el.inert = false; el.setAttribute("aria-hidden", "false");
      el.classList.remove("is-closing"); el.classList.add("is-open");
      if (el !== ui.offlineOverlay) screens.forEach(other => {
        if (other !== el && other !== ui.offlineOverlay && !other.hidden) closeScreen(other);
      });
      if (el === ui.treeOverlay) { scaleSkillTree(); resetSkillTree(true); treeLineElapsed = reduceMotion ? transitionSeconds : 0; drawTreeLines(); }
      animateVisual(panel, [start, panelShown], "--dur-base", 0, true, positionAchievementToasts);
      revealContents(el); syncModalState();
    }

    function closeScreen(el) {
      if (el.hidden && !el.classList.contains("is-closing")) return;
      noteOverlayClosed();
      if (el === ui.treeOverlay) { closeSkillSheet(true, false); clearTreePointers(); treeTween = null; }
      const panel = el.firstElementChild, style = getComputedStyle(panel);
      const start = { opacity: style.opacity, transform: style.transform };
      if (el.contains(document.activeElement)) document.activeElement.blur();
      el.hidden = true; el.inert = true; el.setAttribute("aria-hidden", "true");
      el.classList.remove("is-open"); el.classList.add("is-closing");
      animateVisual(panel, [start, panelHidden], "--dur-fast", 0, false, () => {
        el.classList.remove("is-closing"); syncScreenShade();
      });
      syncModalState();
    }

    function openSettings() {
      if (worldPaused()) return;
      renderAutoSellSettings();
      openScreen(ui.settingsOverlay); ui.settingsOverlay.scrollTop = 0;
      ui.closeSettings.focus({ preventScroll: true });
    }

    function renderAutoSellSettings() {
      const section = document.createElement("fieldset");
      section.className = "settings-autosell"; section.disabled = !stats.autoSellUnlocked;
      section.innerHTML = `<legend>${t("settings.autoSellTitle")}</legend><p>${t("settings.autoSellRarities")}</p><div class="autosell-chips"></div>`;
      const chips = section.lastElementChild;
      for (const id of rarityOrder) {
        const { label, color } = CONFIG.rarities[id], chip = document.createElement("label"), input = document.createElement("input");
        chip.className = "autosell-chip"; chip.style.setProperty("--rarity", color);
        input.type = "checkbox"; input.checked = saveState.autoSellFilter[id];
        input.addEventListener("change", () => { saveState.autoSellFilter[id] = input.checked; persistSave(); });
        chip.append(input, label); chips.append(chip);
      }
      if (section.disabled) {
        const hint = document.createElement("p"); hint.className = "autosell-hint";
        hint.textContent = t("settings.unlockAutoSell");
        section.append(hint);
      }
      ui.settingsOverlay.querySelector(".settings-autosell")?.remove();
      ui.settingsOverlay.querySelector(".settings-saves").before(section);
    }

    function closeSettings() {
      closeScreen(ui.settingsOverlay); ui.openSettings.focus({ preventScroll: true });
    }

    document.getElementById("tutorial-restart").addEventListener("overlaypress", () => {
      closeSettings(); window.MineTutorial?.restart();
    });

    function snapshotFindPanel() {
      if (findGhost && !reduceMotion && !ui.findOverlay.hidden && Number(getComputedStyle(findGhost).opacity) > Number(getComputedStyle(ui.findCard).opacity)) return;
      if (findGhost) { cancelVisual(findGhost); findGhost.remove(); findGhost = null; }
      if (reduceMotion || ui.findOverlay.hidden) return;
      const rect = ui.findCard.getBoundingClientRect(), clone = ui.findCard.cloneNode(true);
      const sourceCanvases = ui.findCard.querySelectorAll("canvas");
      clone.querySelectorAll("canvas").forEach((canvas, index) => canvas.getContext("2d").drawImage(sourceCanvases[index], 0, 0));
      const sourceElements = ui.findCard.querySelectorAll("*");
      clone.querySelectorAll("*").forEach((el, index) => {
        el.removeAttribute("id"); el.style.willChange = "";
        if (visualMotions.has(sourceElements[index])) {
          const style = getComputedStyle(sourceElements[index]);
          el.style.opacity = style.opacity; el.style.transform = style.transform;
        }
      });
      clone.removeAttribute("id");
      clone.removeAttribute("role"); clone.removeAttribute("aria-modal"); clone.removeAttribute("aria-labelledby");
      clone.classList.add("screen-ghost"); clone.setAttribute("aria-hidden", "true"); clone.inert = true;
      Object.assign(clone.style, { left: rect.left + "px", top: rect.top + "px", width: ui.findCard.offsetWidth + "px", height: ui.findCard.offsetHeight + "px", opacity: "0", transform: `scale(${rect.width / ui.findCard.offsetWidth})`, willChange: "" });
      ui.findOverlay.append(clone); findGhost = clone;
      animateVisual(clone, [{ opacity: getComputedStyle(ui.findCard).opacity }, { opacity: 0 }], "--dur-fast", 0, false, () => {
        clone.remove(); if (findGhost === clone) findGhost = null;
      });
    }

    function bump(el) {
      if (!el || reduceMotion) return;
      animateVisual(el, [{ transform: "scale(1)" }, { transform: "scale(1.06)", offset: .35 }, { transform: "scale(1)" }], "--dur-base", 0, true);
    }

    function flashGlow(el, duration = "--dur", ring = false) {
      if (reduceMotion) return;
      let glow = el.querySelector(":scope > .micro-glow");
      if (!glow) { glow = document.createElement("span"); glow.className = "micro-glow"; glow.setAttribute("aria-hidden", "true"); el.append(glow); }
      animateVisual(glow, ring ? [{ opacity: .75, transform: "scale(.85)" }, { opacity: 0, transform: "scale(1.45)" }]
        : [{ opacity: 0 }, { opacity: .65, offset: 0.25 }, { opacity: 0 }], duration);
    }

    function pulseChip(el) {
      animateVisual(el.querySelector(".showcase-glyph"), [{ transform: "scale(1)", opacity: 0.8 }, { transform: "scale(1.16)", opacity: 1, offset: 0.4 }, { transform: "scale(1)", opacity: 1 }], 260);
      flashGlow(el, 260);
    }

    function flashEdge(color) {
      if (reduceMotion) return;
      ui.findEdge.style.setProperty("--flash", color);
      animateVisual(ui.findEdge, [{ opacity: 1 }, { opacity: 0 }], "--dur-slow");
    }

    function animateBanner(el, text) {
      setMessage(el, text); el.classList.add("visible");
    }

    function showLuckySale() {
      flashEdge("#ffe09377");
      animateBanner(ui.luckBanner, () => t("hud.luck")); luckRemaining = 1.5;
    }

    const drillPeriodFormatter = mineNumberFormat({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const cutMultiplierFormatter = mineNumberFormat({ minimumFractionDigits: 2, maximumFractionDigits: 2 });

    function formatWeight(grams) {
      const kg = grams >= 1000;
      const weight = grams < 1 ? effectFormatter.format(grams) : weightFormatter.format(kg ? grams / 1000 : grams);
      return t(kg ? "unit.kilograms" : "unit.grams", { value: weight });
    }

    function formatNumber(value) {
      if (!Number.isFinite(value)) return "∞";
      for (const [threshold, suffix] of [[1e12, "T"], [1e9, "B"], [1e6, "M"]]) {
        if (value >= threshold) return effectFormatter.format(value / threshold) + suffix;
      }
      return priceFormatter.format(Math.round(value));
    }

    function warnIfStorageUnavailable() {
      if (!storageWarningShown && !MineStorage.hasStorage()) {
        storageWarningShown = true;
        ui.storageWarning.hidden = false;
        setTimeout(() => { ui.storageWarning.hidden = true; }, 6500);
      }
    }

    function applyAudioSettings() {
      const { enabled, volume, music } = saveState.audio;
      MineAudio.setMusicEnabled(music);
      MineAudio.setMasterVolume(enabled ? volume : 0);
      ui.sound.setAttribute("aria-pressed", String(enabled));
      setMessage(ui.sound, () => t(enabled ? "settings.soundOn" : "settings.soundOff"));
      ui.soundVolume.value = Math.round(volume * 100);
      ui.soundLevel.value = ui.soundVolume.value + "%";
      ui.music.checked = music;
    }

    function showToast(text, color = "", debug = false) {
      setMessage(ui.toast, text);
      ui.toast.style.color = color;
      ui.toast.classList.toggle("debug-feedback", debug);
      ui.toast.classList.add("visible");
      toastRemaining = 1.8;
    }

    function announce(text) {
      setMessage(ui.announcement, text);
    }

    function animateCoins() {
      const credited = saveState.coins > (numberTweens.get(updateCoinDisplay)?.to ?? saveState.coins);
      setNumberTarget(saveState.coins, updateCoinDisplay);
      if (credited) bump(ui.wallet);
    }

    function setCounterText(el, text) {
      if (el.textContent !== text) el.textContent = text;
    }

    function updateCoinDisplay(value) {
      const text = formatNumber(value);
      setCounterText(ui.coins, text); setCounterText(ui.treeCoins, "◈ " + text);
    }

    let lastDepthShown = -1, depthPulseAt = 0, lastHealthShown = -1;

    function renderDepth(value) {
      const depth = Math.round(value);
      setCounterText(ui.depth, t("hud.depth", { depth: String(depth).padStart(2, "0") }));
      if (lastDepthShown >= 0 && depth !== lastDepthShown && performance.now() - depthPulseAt > 250) { bump(ui.depth); depthPulseAt = performance.now(); }
      lastDepthShown = depth;
    }

    function renderBest(value) {
      const best = saveState.best;
      setCounterText(ui.best, best ? t("hud.best", { name: mineralsById[best.type].name.toLowerCase(), weight: formatWeight(best.weight), price: formatNumber(value) }) : t("hud.noBest"));
    }

    function updateBestDisplay() {
      setNumberTarget(saveState.best ? stoneIncome(saveState.best) : 0, renderBest, true);
    }

    function renderZaboiPicker() {
      ui.zaboiPicker.replaceChildren(...zaboiIds.map(id => {
        const face = CONFIG.zaboi[id], button = document.createElement("button");
        button.type = "button"; button.className = "zaboi-chip"; button.dataset.zaboi = id; button.dataset.actionSound = "";
        button.style.setProperty("--face", face.color);
        button.innerHTML = `<span class="face-name"><svg class="face-icon" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true"><path d="${face.glyph}"/></svg><svg class="face-icon face-lock" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true"><rect x="2.4" y="5.3" width="7.2" height="5.6" rx="1.2"/><path d="M4 5.3V3.4a2 2 0 0 1 4 0v1.9"/></svg>${face.name}</span><small></small>`;
        button.addEventListener("click", () => switchZaboi(id));
        return button;
      }));
    }

    function updateControls(animateSkill = false) {
      updateAchievementBadge();
      updateArtifactBadge();
      updatePrestigeUI();
      window.MineExpedition?.updateDock();
      for (const button of ui.zaboiPicker.children) {
        const id = button.dataset.zaboi, face = CONFIG.zaboi[id], locked = !zaboiUnlocked(id, saveState.skills);
        const price = "×" + effectFormatter.format(face.price), hits = rockHitsFor(id, stats.permanent.sharpPick, saveState.depth);
        button.setAttribute("aria-pressed", String(id === saveState.zaboi));
        button.setAttribute("aria-disabled", String(locked));
        button.title = locked ? zaboiLockHint(face) : t("hud.faceDetail", { hits, price, weight: effectFormatter.format(face.weight) });
        button.setAttribute("aria-label", `${face.name}. ${button.title}`);
        button.querySelector("small").textContent = locked ? CONFIG.skills[face.skill].name : t("hud.faceStats", { hits, price });
      }
      ui.health.style.setProperty("--rock-color", CONFIG.zaboi[stats.zaboi].color);
      let available = false;
      skillNodes.forEach((button, id) => {
        const config = CONFIG.skills[id], level = saveState.skills[id], cost = skillCost(id);
        const maxed = level === config.max, locked = !skillUnlocked(id);
        const purchasable = canBuySkill(id);
        available ||= purchasable;
        button.disabled = false;
        button.classList.toggle("locked", locked);
        button.classList.toggle("maxed", maxed);
        button.classList.toggle("available", purchasable);
        button.classList.toggle("poor", !maxed && !locked && !purchasable);
        const badge = button.querySelector(".node-badge");
        badge.hidden = !maxed && config.max === 1; badge.classList.toggle("is-max", maxed);
        badge.textContent = maxed ? t("action.max") : `${level}/${config.max}`;
        button.querySelector(".node-price").textContent = maxed ? "" : "◈ " + formatNumber(cost);
        const icon = button.querySelector(".node-icon");
        icon.textContent = locked ? "" : config.icon; icon.classList.toggle("is-lock", locked);
        const status = locked && !maxed ? skillLockHint(config) : t(maxed ? "skill.maxStatus" : purchasable ? "skill.buyable" : "skill.poor");
        const label = t("tree.nodeLabel", { name: config.name, level, max: config.max, price: maxed ? "" : t("tree.nodePrice", { cost: formatNumber(cost) }), status, description: config.description });
        button.setAttribute("aria-label", label);
        button.title = label;
      });
      drawTreeLines();
      ui.treeDot.hidden = !available;
      ui.openTree.setAttribute("aria-label", t("tree.name") + (available ? t("tree.available") : ""));
      ui.treeSummary.textContent = t("tree.summary", { depth: saveState.depth, max: Math.max(saveState.depth, stats.maxDepth), damage: stats.damage,
        sale: effectFormatter.format(stats.saleMultiplier * CONFIG.zaboi[stats.zaboi].price * stats.incomeMultiplier), double: Math.round(stats.doubleChance * 100), tier: stats.unlockedTier, tiers: geologyTiers });
      const bonus = Math.round(stats.showcaseBonus * 100);
      ui.showcaseCount.textContent = `${saveState.showcase.length}/${stats.showcaseSlots}`;
      ui.showcaseBonus.textContent = `+${bonus}%`;
      ui.showcasePanelBonus.textContent = t("showcase.totalBonus", { bonus });
      ui.showcaseChip.setAttribute("aria-label", t("showcase.status", { count: saveState.showcase.length, max: stats.showcaseSlots, bonus }));
      ui.showcaseNote.textContent = t(saveState.showcase.length > stats.showcaseSlots ? "showcase.overCapacity" : "showcase.note");
      const museumBonus = "+" + weightFormatter.format(stats.museumBonus * 100) + "%";
      const museumLabel = t("museum.status", { count: stats.museumCount, max: CONFIG.minerals.length, bonus: museumBonus, hint: stats.museumUnlocked ? "" : t("museum.catalogNeeded") });
      ui.museumCount.textContent = `${stats.museumCount}/${CONFIG.minerals.length}`;
      ui.museumBonus.textContent = museumBonus;
      ui.museumChip.classList.toggle("locked", !stats.museumUnlocked && !stats.museumCount);
      ui.museumChip.setAttribute("aria-label", museumLabel);
      ui.openMuseum.setAttribute("aria-label", museumLabel);
      ui.openMuseum.title = t(stats.museumUnlocked || stats.museumCount ? "museum.permanent" : "museum.catalogHint");
      if (hudSnapshot) {
        if (hudSnapshot.showcaseBonus !== stats.showcaseBonus) pulseChip(ui.showcaseChip);
        if (hudSnapshot.museumBonus !== stats.museumBonus) pulseChip(ui.museumChip);
      }
      hudSnapshot = { showcaseBonus: stats.showcaseBonus, museumBonus: stats.museumBonus };
      ui.museumTitle.textContent = t("museum.title", { count: stats.museumCount, max: CONFIG.minerals.length });
      ui.museumPanelBonus.textContent = museumBonus;
      ui.museumLocked.hidden = stats.museumUnlocked;
      ui.museumFill.style.transform = `scaleX(${stats.museumCount / CONFIG.minerals.length})`;
      ui.museumProgress.setAttribute("aria-valuenow", stats.museumCount);
      ui.museumProgress.setAttribute("aria-valuetext", t("museum.progress", { count: stats.museumCount, max: CONFIG.minerals.length,
        milestones: CONFIG.museumMilestones.map(milestone => `${milestone.count} — ${museumMilestoneEffect(milestone)}`).join(", ") }));
      ui.museumMilestones.querySelectorAll("[data-count]").forEach(label => label.classList.toggle("reached", stats.museumCount >= Number(label.dataset.count)));
      ui.autosell.hidden = !stats.autoSellUnlocked;
      ui.autosell.setAttribute("aria-checked", String(saveState.autoSell));
      ui.cutStats.hidden = !stats.cuttingUnlocked;
      ui.cutCount.textContent = formatNumber(saveState.cuts);
      ui.perfectCutCount.textContent = formatNumber(saveState.perfectCuts);
      ui.drillStatus.classList.toggle("active", stats.drillEnabled);
      ui.drillLabel.textContent = stats.drillEnabled ? t("hud.drillRate", { drills: t(stats.drillCount === 2 ? "hud.twoDrills" : "hud.oneDrill"), period: drillPeriodFormatter.format(stats.drillPeriod) }) : t("hud.noDrill");
      ui.drillOffline.hidden = !stats.drillEnabled;
      updateHealth();
      if (selectedSkill) renderSkillSheet(animateSkill);
    }

    function updateHealth() {
      const hp = saveState.rock.hp;
      if (ui.health.children.length !== stats.maxHits) {
        ui.health.replaceChildren(...Array.from({ length: stats.maxHits }, (_, index) => {
          const segment = document.createElement("span");
          segment.className = "health-segment" + (index >= hp ? " spent" : "");
          segment.setAttribute("aria-hidden", "true");
          return segment;
        }));
      }
      let delay = 0;
      [...ui.health.children].reverse().forEach((segment, reverseIndex) => {
        const spent = stats.maxHits - 1 - reverseIndex >= hp;
        if (spent && !segment.classList.contains("spent")) { segment.style.setProperty("--health-delay", (reduceMotion ? 0 : delay) + "ms"); delay += 40; }
        else if (!spent) segment.style.setProperty("--health-delay", "0ms");
        segment.classList.toggle("spent", spent);
      });
      ui.health.setAttribute("aria-valuemax", stats.maxHits);
      ui.health.setAttribute("aria-valuenow", hp);
      ui.healthCount.textContent = `${hp} / ${stats.maxHits}`;
      if (lastHealthShown >= 0 && hp !== lastHealthShown) bump(ui.healthCount);
      lastHealthShown = hp;
      setNumberTarget(saveState.depth, renderDepth);
      ui.zaboiLabel.textContent = CONFIG.zaboi[stats.zaboi].name;
      const descent = saveState.depth < stats.maxDepth ? t("hud.descent", { progress: saveState.depthBreaks, total: breaksForDepth(saveState.depth) })
        : t(saveState.depth === CONFIG.skills.abyss.effects.depth ? "hud.maxDepth" : "hud.unlockDescent");
      ui.miningDetail.textContent = zaboiTransition ? t("hud.switchingFace") : hp === 0 ? t(find || saveState.finds ? "hud.chooseFind" : "hud.respawning") : t("hud.tapsLeft", { hits: Math.ceil(hp / stats.damage), descent });
      ui.scene.setAttribute("aria-disabled", String(!!zaboiTransition || hp === 0));
      ui.scene.setAttribute("aria-label", zaboiTransition ? t("hud.switchFace") : hp === 0 ? t("hud.rockBroken") : t("hud.strikeRock", { hp, max: stats.maxHits, damage: stats.damage }));
    }

    function flashRarity(rarity, anchor) {
      if (anchor === ui.findStone) flashGlow(ui.findCard);
      if (rarity === "mythic") {
        animateBanner(ui.mythicBanner, () => t("hud.mythic")); mythicRemaining = 1.5;
        if (!reduceMotion) {
          const rect = anchor.getBoundingClientRect();
          ui.mythicRays.style.setProperty("--burst", `${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px`);
          animateVisual(ui.mythicFlash, [{ opacity: 0.35 }, { opacity: 0 }], "--dur");
          animateVisual(ui.mythicRays, [{ opacity: 0.52 }, { opacity: 0 }], "--dur-slow");
        }
        return;
      }
      if (rarity !== "epic" && rarity !== "legendary") return;
      flashEdge(shade(CONFIG.rarities[rarity].color, 0, 0.45));
    }

    function renderFindPanel(animateMode = true) {
      const cut = find.stone.cut, cutting = cut?.phase === "cutting", result = cut?.phase === "result", busy = !!find.action;
      const changing = animateMode && !ui.findOverlay.hidden && (ui.findCard.dataset.cut || "find") !== (cut?.phase || "find");
      if (changing) snapshotFindPanel();
      if (cut) ui.findCard.dataset.cut = cut.phase; else ui.findCard.removeAttribute("data-cut");
      ui.cutTitle.hidden = !cut; ui.cutTitle.textContent = t(cutting ? "find.jewelerTable" : "find.cutResult");
      ui.cutControls.hidden = !cut; ui.cutStop.disabled = !cutting || busy;
      ui.cutPrompt.hidden = !cutting; ui.cutHelp.hidden = !cutting;
      ui.cutResult.hidden = !result; ui.cutSummary.hidden = !result;
      if (result) {
        const quality = CONFIG.cutting.results[cut.quality];
        ui.findCard.style.setProperty("--cut-color", quality.color);
        ui.cutResult.textContent = quality.label;
        ui.cutSummary.textContent = t("find.cutSummary", { base: formatNumber(cut.basePrice), multiplier: cutMultiplierFormatter.format(cut.multiplier) });
      }
      const price = stoneIncome(find.stone), fee = cutFee(find.stone), poor = saveState.coins < fee;
      ui.findPrice.textContent = cutting ? t("find.basePrice", { price: formatNumber(cut.basePrice) }) : "◈ " + formatNumber(price);
      ui.findSell.textContent = t("find.sell", { price: formatNumber(price) }); ui.findSell.disabled = cutting || busy;
      ui.findPrimary.hidden = cutting;
      ui.findActions.hidden = cutting;
      ui.findCut.hidden = !stats.cuttingUnlocked || !!cut;
      ui.findCut.disabled = busy; ui.findCut.setAttribute("aria-disabled", String(poor || busy));
      ui.findCutFee.textContent = poor ? t("find.poor") : t("find.cutFee", { fee: formatNumber(fee) });
      ui.findRedo.hidden = !result || !stats.cutRetryUnlocked || cut.retryUsed;
      ui.findRedo.disabled = busy; ui.findRedo.setAttribute("aria-disabled", String(poor || busy));
      ui.findRedoFee.textContent = ui.findCutFee.textContent;
      const reason = showcaseReason(find.stone);
      ui.findShowcase.hidden = cutting; ui.findShowcase.disabled = cutting || busy || !!reason;
      ui.findReason.hidden = cutting || !reason; ui.findReason.textContent = reason ? t(reason) : "";
      ui.findShowcase.setAttribute("aria-describedby", "find-reason");
      const donated = saveState.museum.includes(find.stone.type);
      ui.findMuseum.hidden = !stats.museumUnlocked || cutting;
      ui.findMuseum.disabled = cutting || busy || donated;
      ui.findMuseumLabel.textContent = t(donated ? "find.alreadyDonated" : "find.museum");
      ui.findMuseumHint.textContent = t(donated ? "find.typeDonated" : stats.museumRefundRate ? "find.refundAndBonus" : "find.permanentBonus");
      ui.findMuseum.title = t(donated ? "find.inCollection" : stats.museumRefundRate ? "find.donationRefund" : "find.donationFree");
      if (changing) {
        animateVisual(ui.findCard, [panelHidden, panelShown], "--dur-base", 0, true);
        revealContents(ui.findOverlay);
      }
      positionAchievementToasts();
    }

    function worldPaused() {
      return document.hidden || !!find || !!saveState.pendingArtifact || !!artifactFlight || screens.some(el => !el.hidden);
    }

    function syncModalState() {
      const offline = !ui.offlineOverlay.hidden;
      screens.forEach(el => { if (el !== ui.offlineOverlay && !el.hidden) el.inert = offline; });
      ui.game.inert = !!find || !!saveState.pendingArtifact || !!artifactFlight || screens.some(el => !el.hidden);
      document.body.classList.toggle("artifact-moment", !ui.artifactFindOverlay.hidden);
      syncScreenShade();
      positionAchievementToasts();
      lastTime = null;
    }

    function spawnPressRipple(event) {
      if (reduceMotion || !event.isPrimary || event.button > 0) return;
      const button = event.target.closest?.("button");
      if (!button || button.matches(":disabled, [aria-disabled='true']")) return;
      const rect = button.getBoundingClientRect();
      button.querySelector(":scope > .press-ripple")?.remove();
      const ripple = document.createElement("span");
      ripple.className = "press-ripple"; ripple.setAttribute("aria-hidden", "true");
      ripple.style.setProperty("--ripple-x", `${event.clientX - rect.left}px`);
      ripple.style.setProperty("--ripple-y", `${event.clientY - rect.top}px`);
      button.append(ripple);
      animateVisual(ripple, [{ opacity: .5, transform: "scale(.65)" }, { opacity: 0, transform: "scale(1.2)" }], "--dur-base", 0, false, () => ripple.remove());
    }
    document.addEventListener("pointerdown", spawnPressRipple, { passive: true });
