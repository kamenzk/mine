    "use strict";

    function recomputeStats(state = saveState) {
      const effects = { damage: 0, sale: 0, double: 0, heavy: 0, luck: 0, tier: 1, depth: CONFIG.startingMaxDepth, depthSale: 0, drill: 0, drillSpeed: 0, autoSell: false, epicEvery: 0,
        offlineHours: 0,
        cutting: false, cutZone: 0, cutIdeal: 0, cutSlow: 0, cutFeeDiscount: 0, cutPerfect: 0, cutGood: 0, cutRisk: false, cutRetry: false,
        museum: false, museumPerType: 0, showcaseSlots: 0, museumRefund: 0, museumBoost: 0,
        echoEvery: 0, luckySale: 0, weight: 0, cutArtifactBonus: 0 };
      for (const [id, config] of Object.entries(CONFIG.skills)) {
        const level = state.skills[id] || 0;
        if (!level) continue;
        for (const [key, value] of Object.entries(config.effects)) {
          if (key === "veinEvery" || (key === "depthSale" && id === "abyss" && state.depth <= CONFIG.skills.core.effects.depth)) continue;
          if (["tier", "depth", "depthSale", "epicEvery"].includes(key)) effects[key] = Math.max(effects[key], value);
          else if (typeof value === "boolean") effects[key] ||= value;
          else effects[key] += value * level;
        }
      }
      for (const artifact of CONFIG.artifacts) {
        const level = state.artifacts?.[artifact.id] || 0;
        if (level) artifact.effect(effects, artifact.value(level));
      }
      const permanent = Object.fromEntries(Object.entries(CONFIG.workshop).map(([id, node]) => [id, node.value(state.workshop?.[id] ?? 0)]));
      const cutBoost = 1 + permanent.jewelerTaste;
      const luckBonus = Math.min(CONFIG.luckCap, effects.luck);
      const zaboi = zaboiUnlocked(state.zaboi, state.skills) ? state.zaboi : "soft", face = CONFIG.zaboi[zaboi];
      const mythic = zaboi === "crystal" && state.depth >= CONFIG.mythicMinDepth ? CONFIG.rarityChances.mythic : 0;
      // Невыпавшая часть резерва мифического тира возвращается обычным камням.
      const chances = { common: CONFIG.rarityChances.common - luckBonus + (face.shift.common || 0) + (face.shift.mythic || 0) - mythic,
        ...Object.fromEntries(Object.entries(CONFIG.luckShares).map(([rarity, share]) => [rarity, CONFIG.rarityChances[rarity] + luckBonus * share + (face.shift[rarity] || 0)])), mythic };
      const showcaseBonus = (state.showcase || []).reduce((bonus, stone) => bonus + CONFIG.showcaseBonus[mineralsById[stone.type].rarity], 0);
      const collection = state.museum || [], museumCount = collection.length;
      const { museumPerType, museumBoost } = effects;
      let collectionBonus = exhibitBonus(collection, museumPerType, museumBoost);
      if (state.museumCarry) {
        // Прежний бонус закрепляется за выставленными к престижу образцами, не за новыми.
        const { count, bonus } = state.museumCarry;
        const current = count === museumCount ? collectionBonus : exhibitBonus(collection.slice(0, count), museumPerType, museumBoost);
        collectionBonus += Math.max(0, bonus - current);
      }
      collectionBonus = Math.min(CONFIG.museumCollectionCap, collectionBonus);
      const milestones = CONFIG.museumMilestones.filter(milestone => museumCount >= milestone.count);
      const collectionMultiplier = milestones.reduce((multiplier, milestone) => multiplier * (milestone.multiplier || 1), 1);
      const museumBonus = (1 + collectionBonus) * collectionMultiplier - 1;
      const achievementBonus = Math.min(CONFIG.maxAchievementBonus, completedAchievementCategories(state).length * CONFIG.categorySaleBonus);
      const depthPart = 1 + effects.depthSale + CONFIG.depthPriceStep * (state.depth - 1);
      return {
        damage: 1 + effects.damage, depthBonus: effects.depthSale, depthPart, showcaseBonus, achievementBonus,
        permanent, incomeMultiplier: 1 + permanent.heritage,
        saleMultiplier: (1 + effects.sale) * depthPart * (1 + showcaseBonus) * (1 + museumBonus) * (1 + achievementBonus),
        showcaseSlots: CONFIG.showcaseSlots + effects.showcaseSlots + milestones.reduce((slots, milestone) => slots + (milestone.slots || 0), 0),
        museumCount, museumBonus, collectionBonus, museumUnlocked: effects.museum, museumRefundRate: effects.museumBoost > 0 ? 0 : effects.museumRefund,
        doubleChance: Math.min(1, effects.double), heavyChance: Math.min(1, effects.heavy),
        echoEvery: effects.echoEvery, luckySaleChance: Math.min(1, effects.luckySale), weightMultiplier: face.weight * (1 + effects.weight),
        unlockedTier: effects.tier, maxDepth: Math.max(effects.depth, Math.min(state.depth, permanent.deepDescent)),
        depthTier: 1 + Object.values(CONFIG.rarityDepth).filter(minDepth => state.depth >= minDepth).length,
        zaboi, maxHits: rockHitsFor(zaboi, permanent.sharpPick, state.depth),
        drillCount: effects.drill, drillEnabled: effects.drill > 0, drillPeriod: CONFIG.drillPeriod / (1 + effects.drillSpeed),
        offlineLimitHours: CONFIG.offline.limitHours + effects.offlineHours + permanent.nightWatch,
        autoSellUnlocked: effects.autoSell, epicEvery: effects.epicEvery, veinEvery: state.skills.core ? veinInterval(state.depth) : 0,
        cuttingUnlocked: effects.cutting, cutRetryUnlocked: effects.cutRetry,
        cutZoneWidth: Math.min(CONFIG.cutting.maxZoneWidth, CONFIG.cutting.zoneWidth + effects.cutZone),
        cutIdealHalfWidth: Math.min(CONFIG.cutting.maxIdealHalfWidth, CONFIG.cutting.idealHalfWidth + effects.cutIdeal),
        cutPassSeconds: CONFIG.cutting.passSeconds * (1 + effects.cutSlow),
        cutFeeRate: Math.max(CONFIG.cutting.minFeeRate, CONFIG.cutting.feeRate - effects.cutFeeDiscount),
        cutMultipliers: { perfect: (CONFIG.cutting.results.perfect.multiplier * (1 + effects.cutArtifactBonus) + effects.cutPerfect) * cutBoost,
          good: (CONFIG.cutting.results.good.multiplier + effects.cutGood) * cutBoost, rough: CONFIG.cutting.results.rough.multiplier * cutBoost,
          chip: (effects.cutRisk ? CONFIG.cutting.schemeChipMultiplier : CONFIG.cutting.results.chip.multiplier) * cutBoost },
        chances
      };
    }

    function roundUpPrice(value) {
      const step = value < 10 ? 1 : 10 ** (Math.floor(Math.log10(value)) - 1);
      return Math.ceil(value / step) * step;
    }

    function workshopCost(id, level) {
      return roundUpPrice(CONFIG.workshop[id].cost(level));
    }

    function purchaseWorkshopLevel(id, state = saveState) {
      if (!state.prestigeCount || !Object.hasOwn(CONFIG.workshop, id)) return false;
      const level = state.workshop[id], cost = workshopCost(id, level);
      if (level >= CONFIG.workshop[id].max || state.crystals < cost) return false;
      state.crystals -= cost; state.workshop[id]++;
      return true;
    }

    function skillCostAt(config, level, defaultGrowth, roundPrice = roundUpPrice) {
      const earlyGrowth = config.growth === 1 ? 1 : config.earlyGrowth ?? defaultGrowth;
      return roundPrice(config.base * Math.pow(earlyGrowth, Math.min(level, CONFIG.earlySkillLevels)) * Math.pow(config.growth, Math.max(0, level - CONFIG.earlySkillLevels)));
    }

    function skillCost(id, level = saveState.skills[id]) {
      return skillCostAt(CONFIG.skills[id], level, CONFIG.earlySkillGrowth);
    }

    function meetsSkillRequirement(id, skills) {
      const config = CONFIG.skills[id];
      return !!config && (config.order === 1 || !!skillPredecessor(config) && skills[config.requires] >= 1);
    }

    function skillUnlocked(id, state = saveState) {
      // Уже купленный узел остаётся открытым и после смены требований баланса.
      const config = CONFIG.skills[id];
      return !!config && (config.unlockPrestige ?? 0) <= (state.prestigeCount ?? 0)
        && (state.skills[id] > 0 || meetsSkillRequirement(id, state.skills));
    }

    function nextSkillGoal(state = saveState) {
      let next = null;
      for (const [id, config] of Object.entries(CONFIG.skills)) {
        if (state.skills[id] >= config.max || !skillUnlocked(id, state)) continue;
        const cost = skillCost(id, state.skills[id]);
        if (!next || cost < next.cost) next = { id, cost, level: state.skills[id] + 1 };
      }
      return next;
    }

    function canBuySkill(id, state = saveState) {
      const config = CONFIG.skills[id];
      return !!config && state.skills[id] < config.max && skillUnlocked(id, state) && state.coins >= skillCost(id, state.skills[id]);
    }

    function affordableSkillPurchase(id, state = saveState) {
      let levels = 0, cost = 0;
      if (!canBuySkill(id, state)) return { levels, cost };
      while (state.skills[id] + levels < CONFIG.skills[id].max) {
        const nextCost = skillCost(id, state.skills[id] + levels);
        if (cost + nextCost > state.coins) break;
        cost += nextCost; levels++;
      }
      return { levels, cost };
    }

    function purchaseSkillLevels(id, bulk = false, state = saveState) {
      const available = affordableSkillPurchase(id, state);
      if (!available.levels) return null;
      const levels = bulk ? available.levels : 1, cost = bulk ? available.cost : skillCost(id, state.skills[id]);
      state.coins -= cost; state.skills[id] += levels;
      return { levels, cost };
    }

    function effectPercent(value, signed = false) {
      return (signed && value >= 0 ? "+" : "") + effectFormatter.format(value * 100) + "%";
    }

    function toolSaleBonus(current) {
      return current.saleMultiplier / (current.depthPart * (1 + current.showcaseBonus) * (1 + current.museumBonus) * (1 + current.achievementBonus)) - 1;
    }

    function museumSkillBonus(id, level) {
      // Бонус за тип и множитель читаются даже пока в настоящем музее нет образцов.
      return recomputeStats({ depth: 1, skills: { [id]: level }, museum: [CONFIG.minerals[0].id] }).museumBonus;
    }

    function skillEffectAt(id, level, state = saveState) {
      const preview = recomputeStats({ ...state, skills: { ...state.skills, [id]: level } });
      return SKILL_DETAILS[id].format(preview, level);
    }

    function skillLockHint(config) {
      if ((config.unlockPrestige ?? 0) > saveState.prestigeCount) return t("skill.prestigeLock", { count: config.unlockPrestige });
      const parent = skillPredecessor(config);
      return parent ? t("skill.prerequisite", { name: parent.name }) : t("skill.missingParent");
    }

    function renderSkillTree() {
      skillNodes.clear(); nodeLayout.clear();
      ui.treeNodes.replaceChildren(); ui.treeLabels.replaceChildren(); treeConnections = [];
      treeLineCtx = sizeCanvas(ui.treeLines, TREE_SIZE, TREE_SIZE);
      const place = (el, x, y, color) => {
        el.style.left = x + "px"; el.style.top = y + "px";
        el.style.setProperty("--branch", color);
      };
      const labelOffsets = { tool: 76, geology: -47, depth: -67, zaboi: 56, automation: 47, jeweler: 84, collector: -92 };
      for (const branch of CONFIG.branches) {
        const nodes = Object.entries(CONFIG.skills).filter(([, config]) => config.branch === branch.id && TREE_RADII[config.order - 1]);
        for (const [id, config] of nodes) {
          const angle = (branch.angle + (config.angleOffset ?? 0) + (config.fork ?? 0) * 14) * Math.PI / 180, radius = TREE_RADII[config.order - 1];
          const point = { x: TREE_CENTER.x + Math.cos(angle) * radius, y: TREE_CENTER.y + Math.sin(angle) * radius };
          nodeLayout.set(id, point);
          const button = document.createElement("button");
          button.type = "button"; button.className = `skill-node branch-${branch.id}`; button.dataset.skill = id;
          place(button, point.x, point.y, branch.color);
          button.innerHTML = `<span class="node-ring"><span class="node-glow"></span><span class="node-icon" aria-hidden="true">${config.icon}</span><span class="node-badge"></span></span><span class="node-name"></span><span class="node-price"></span>`;
          setMessage(button.querySelector(".node-name"), () => config.name);
          button.setAttribute("aria-haspopup", "dialog"); button.setAttribute("aria-controls", "skill-sheet"); button.setAttribute("aria-expanded", "false");
          // Pointer capture переносит обычный click на полотно; клавиатурный click остаётся у узла.
          button.addEventListener("click", event => { if (event.detail === 0) openSkillSheet(id); });
          skillNodes.set(id, button); ui.treeNodes.append(button);
        }
        for (const [id, config] of nodes) {
          const start = config.order === 1 ? TREE_CENTER : skillPredecessor(config) && nodeLayout.get(config.requires), end = nodeLayout.get(id);
          if (start) treeConnections.push({ id, start, end, color: branch.color, length: Math.hypot(end.x - start.x, end.y - start.y) });
        }
        const second = nodes.find(([, config]) => config.order === 2);
        if (!second) continue;
        const { x, y } = nodeLayout.get(second[0]), angle = branch.angle * Math.PI / 180, offset = labelOffsets[branch.id];
        const label = document.createElement("span");
        label.className = "branch-label"; setMessage(label, () => branch.name);
        place(label, x - Math.sin(angle) * offset, y + Math.cos(angle) * offset, branch.color);
        ui.treeLabels.append(label);
      }
      drawTreeLines();
    }

    function drawTreeLines(progress = easeOut(Math.min(1, treeLineElapsed / transitionSeconds))) {
      if (!treeLineCtx) return;
      const ctx = treeLineCtx;
      ctx.clearRect(0, 0, TREE_SIZE, TREE_SIZE); ctx.lineWidth = 2; ctx.lineCap = "round";
      treeConnections.forEach(line => {
        ctx.globalAlpha = saveState.skills[line.id] > 0 ? 0.72 : !skillUnlocked(line.id) ? 0.12 : 0.4;
        ctx.strokeStyle = line.color; ctx.setLineDash([line.length, line.length]);
        ctx.lineDashOffset = line.length * (1 - progress);
        ctx.beginPath(); ctx.moveTo(line.start.x, line.start.y); ctx.lineTo(line.end.x, line.end.y); ctx.stroke();
      });
      ctx.globalAlpha = 1; ctx.setLineDash([]); ctx.lineDashOffset = 0;
    }

    function scaleSkillTree() {
      if (ui.treeOverlay.hidden) return;
      treeSize = { width: ui.treeScroll.clientWidth, height: ui.treeScroll.clientHeight };
      applyTreeView(treeView);
      if (treeTween) { treeTween.from = constrainTreeView(treeTween.from); treeTween.to = constrainTreeView(treeTween.to); }
      // Канвас не перерастеризуется на каждом тике зума.
      if (ui.treeLines.width !== Math.round(TREE_SIZE * dpr)) treeLineCtx = sizeCanvas(ui.treeLines, TREE_SIZE, TREE_SIZE);
      drawTreeLines();
    }

    function constrainTreeView(view, size = treeSize) {
      const s = Math.max(0.55, Math.min(2.4, view.s));
      const x = Math.max(0, (TREE_SIZE * s - size.width) / 2 + 16), y = Math.max(0, (TREE_SIZE * s - size.height) / 2 + 16);
      return { x: Math.max(-x, Math.min(x, view.x)), y: Math.max(-y, Math.min(y, view.y)), s };
    }

    function applyTreeView(view) {
      treeView = constrainTreeView(view);
      ui.treeWorld.style.transform = `translate(${treeView.x}px, ${treeView.y}px) scale(${treeView.s})`;
    }

    function revealFocusedTreeNode(event) {
      const node = event.target.closest(".skill-node");
      if (!node?.matches(":focus-visible")) return;
      const box = node.getBoundingClientRect(), viewport = ui.treeScroll.getBoundingClientRect();
      const shift = (start, end, min, max) => start < min + 16 ? min + 16 - start : end > max - 16 ? max - 16 - end : 0;
      const x = shift(box.left, box.right, viewport.left, viewport.right), y = shift(box.top, box.bottom, viewport.top, viewport.bottom);
      if (x || y) { treeTween = null; applyTreeView({ ...treeView, x: treeView.x + x, y: treeView.y + y }); }
    }

    function tweenTreeView(view, duration = 0.12) {
      const to = constrainTreeView(view);
      if (reduceMotion) { treeTween = null; applyTreeView(to); }
      else treeTween = { from: { ...treeView }, to, elapsed: 0, duration };
    }

    function resetSkillTree(enter = false) {
      if (!ui.skillLayer.hidden || ui.skillLayer.classList.contains("is-closing")) return;
      clearTreePointers();
      if (enter) applyTreeView({ x: 0, y: 0, s: reduceMotion ? 1 : 0.85 });
      tweenTreeView({ x: 0, y: 0, s: 1 }, enter ? 0.3 : 0.12);
    }

    function zoomSkillTree(factor, point = { x: 0, y: 0 }) {
      if (ui.treeOverlay.hidden || !ui.skillLayer.hidden || ui.skillLayer.classList.contains("is-closing")) return;
      const from = treeTween?.to || treeView, s = Math.max(0.55, Math.min(2.4, from.s * factor)), ratio = s / from.s;
      tweenTreeView({ x: point.x - (point.x - from.x) * ratio, y: point.y - (point.y - from.y) * ratio, s });
      if (treeGesture && treePointers.size === 1) { treeGesture.settling = true; treePointers.forEach(pointer => { pointer.moved = true; }); lastTreeTap = null; }
    }

    function clearTreePointers() {
      const ids = [...treePointers.keys()];
      treePointers.clear(); treeGesture = null; lastTreeTap = null; ui.treeScroll.classList.remove("dragging");
      ids.forEach(id => { if (ui.treeScroll.hasPointerCapture(id)) ui.treeScroll.releasePointerCapture(id); });
    }

    function startTreeGesture(stopTween = true) {
      if (stopTween) treeTween = null;
      const [a, b] = [...treePointers.values()], rect = ui.treeScroll.getBoundingClientRect();
      if (b) {
        treePointers.forEach(pointer => { pointer.moved = true; }); lastTreeTap = null;
        treeGesture = { view: { ...treeView }, rect, distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
          point: { x: (a.x + b.x) / 2 - rect.left - treeSize.width / 2, y: (a.y + b.y) / 2 - rect.top - treeSize.height / 2 } };
      } else treeGesture = { view: { ...treeView }, point: { x: a.x, y: a.y }, settling: !stopTween && !!treeTween, at: performance.now(), vx: 0, vy: 0 };
    }

    function beginTreePointer(event) {
      if (event.button !== 0 || treePointers.size >= 2 || ui.treeOverlay.hidden || !ui.skillLayer.hidden || ui.skillLayer.classList.contains("is-closing")) return;
      event.preventDefault();
      treePointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false,
        skill: event.target.closest(".skill-node")?.dataset.skill, empty: !event.target.closest(".skill-node, .tree-hub, .branch-label") });
      ui.treeScroll.setPointerCapture(event.pointerId);
      startTreeGesture();
    }

    function moveTreePointer(event) {
      const pointer = treePointers.get(event.pointerId);
      if (!pointer || !treeGesture) return;
      const previousPoint = { x: pointer.x, y: pointer.y };
      event.preventDefault(); pointer.x = event.clientX; pointer.y = event.clientY;
      if (Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) > 10) { pointer.moved = true; lastTreeTap = null; }
      const [a, b] = [...treePointers.values()];
      if (b) {
        const s = Math.max(0.55, Math.min(2.4, treeGesture.view.s * Math.hypot(b.x - a.x, b.y - a.y) / treeGesture.distance));
        const ratio = s / treeGesture.view.s, point = { x: (a.x + b.x) / 2 - treeGesture.rect.left - treeSize.width / 2, y: (a.y + b.y) / 2 - treeGesture.rect.top - treeSize.height / 2 };
        tweenTreeView({ x: point.x - (treeGesture.point.x - treeGesture.view.x) * ratio, y: point.y - (treeGesture.point.y - treeGesture.view.y) * ratio, s });
      } else if (pointer.moved) {
        const now = performance.now(), span = Math.max(8, now - (treeGesture.at || now));
        treeGesture.vx = (pointer.x - previousPoint.x) / span; treeGesture.vy = (pointer.y - previousPoint.y) / span; treeGesture.at = now;
        if (treeGesture.settling && treeTween) {
          const dx = pointer.x - previousPoint.x, dy = pointer.y - previousPoint.y;
          treeTween.from = constrainTreeView({ ...treeTween.from, x: treeTween.from.x + dx, y: treeTween.from.y + dy });
          treeTween.to = constrainTreeView({ ...treeTween.to, x: treeTween.to.x + dx, y: treeTween.to.y + dy });
          applyTreeView({ ...treeView, x: treeView.x + dx, y: treeView.y + dy });
        } else {
          if (treeGesture.settling) { treeGesture.view = { ...treeView }; treeGesture.point = previousPoint; treeGesture.settling = false; }
          treeTween = null;
          applyTreeView({ ...treeGesture.view, x: treeGesture.view.x + pointer.x - treeGesture.point.x, y: treeGesture.view.y + pointer.y - treeGesture.point.y });
        }
      }
      ui.treeScroll.classList.toggle("dragging", pointer.moved);
    }

    function endTreePointer(event, cancelled = false) {
      const pointer = treePointers.get(event.pointerId);
      if (!pointer) return;
      event.preventDefault();
      const tap = !cancelled && !pointer.moved && treePointers.size === 1, gesture = treeGesture;
      treePointers.delete(event.pointerId);
      if (ui.treeScroll.hasPointerCapture(event.pointerId)) ui.treeScroll.releasePointerCapture(event.pointerId);
      if (treePointers.size) startTreeGesture(false);
      else { treeGesture = null; ui.treeScroll.classList.remove("dragging"); }
      if (!tap && !cancelled && !treePointers.size && gesture && performance.now() - (gesture.at || 0) < 90) {
        const { vx = 0, vy = 0 } = gesture;
        if (Math.hypot(vx, vy) > 0.02) tweenTreeView({ ...treeView, x: treeView.x + vx * 160, y: treeView.y + vy * 160 }, 0.32);
      }
      if (cancelled) lastTreeTap = null;
      if (!tap) return;
      if (pointer.skill) { lastTreeTap = null; openSkillSheet(pointer.skill); }
      else if (pointer.empty) {
        const now = performance.now();
        if (lastTreeTap && now - lastTreeTap.at < 300 && Math.hypot(pointer.x - lastTreeTap.x, pointer.y - lastTreeTap.y) < 24) resetSkillTree();
        else lastTreeTap = { x: pointer.x, y: pointer.y, at: now };
      } else lastTreeTap = null;
    }

    function updateSkillValue(el, text, animate) {
      if (el.textContent === text) return;
      const oldText = el.textContent, parent = el.parentElement;
      parent.querySelectorAll(".skill-value-old").forEach(ghost => { cancelVisual(ghost); ghost.remove(); });
      cancelVisual(el); el.textContent = text;
      if (!animate || reduceMotion || !oldText) return;
      const ghost = document.createElement("span"); ghost.className = "skill-value-old"; ghost.textContent = oldText; ghost.setAttribute("aria-hidden", "true"); parent.append(ghost);
      animateVisual(ghost, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-12px)" }], 180, 0, false, () => ghost.remove());
      animateVisual(el, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], 180);
    }

    function renderSkillSheet(animate = false) {
      if (!selectedSkill) return;
      const id = selectedSkill, config = CONFIG.skills[id], detail = SKILL_DETAILS[id], branch = CONFIG.branches.find(branch => branch.id === config.branch);
      const level = saveState.skills[id], maxed = level === config.max, locked = !skillUnlocked(id), purchasable = canBuySkill(id);
      const current = skillEffectAt(id, level), next = maxed ? "" : skillEffectAt(id, level + 1), available = affordableSkillPurchase(id);
      ui.skillSheet.style.setProperty("--branch", branch.color);
      ui.skillIcon.textContent = config.icon; ui.skillBranch.textContent = branch.name; ui.skillName.textContent = config.name;
      ui.skillStatus.textContent = t(maxed ? "skill.complete" : locked ? "skill.locked" : level > 0 ? "skill.owned" : "skill.available");
      ui.skillStatus.dataset.status = maxed ? "maxed" : locked ? "locked" : level > 0 ? "owned" : "available";
      ui.skillDescription.textContent = detail.description || config.description;
      ui.skillEffectLabel.textContent = detail.label;
      ui.skillEffectValues.classList.toggle("composite", current.includes(" / ") || next.includes(" / "));
      updateSkillValue(ui.skillCurrent, current, animate);
      ui.skillArrow.hidden = maxed; ui.skillNextValue.hidden = maxed;
      if (!maxed) updateSkillValue(ui.skillNext, next, animate);
      const oldLevel = Number(ui.skillLevels.getAttribute("aria-valuenow") || 0);
      ui.skillLevel.textContent = t("skill.level", { level, max: config.max });
      if (animate) animateVisual(ui.skillLevel, [{ opacity: 0.4, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], 180);
      if (ui.skillLevels.children.length !== config.max) ui.skillLevels.replaceChildren(...Array.from({ length: config.max }, () => {
        const segment = document.createElement("span"); segment.className = "skill-level-segment"; segment.setAttribute("aria-hidden", "true"); return segment;
      }));
      [...ui.skillLevels.children].forEach((segment, index) => {
        segment.style.setProperty("--level-delay", (animate && index >= oldLevel ? (index - oldLevel) * 40 : 0) + "ms");
        segment.classList.toggle("filled", index < level);
      });
      ui.skillLevels.setAttribute("aria-valuemax", config.max); ui.skillLevels.setAttribute("aria-valuenow", level);
      ui.skillLevels.setAttribute("aria-valuetext", t("skill.countOf", { count: level, max: config.max }));
      ui.skillActions.hidden = locked; ui.skillLockedReason.hidden = !locked;
      if (locked) ui.skillLockedReason.textContent = skillLockHint(config);
      // Сохраняем доступ к кнопке без монет, чтобы активация могла дать отклик.
      ui.skillBuy.disabled = maxed || locked;
      ui.skillBuy.setAttribute("aria-disabled", String(!purchasable));
      ui.skillBuy.textContent = maxed ? t("action.max") : `${t(level ? "action.upgrade" : "skill.buy")} · ◈ ${formatNumber(skillCost(id))}`;
      ui.skillBuyNote.hidden = maxed || locked || purchasable;
      if (!ui.skillBuyNote.hidden) ui.skillBuyNote.textContent = t("skill.shortBy", { amount: formatNumber(skillCost(id) - saveState.coins) });
      ui.skillBuyMax.hidden = maxed || locked || available.levels < 2;
      ui.skillBuyMax.disabled = !purchasable;
      if (!ui.skillBuyMax.hidden) ui.skillBuyMax.textContent = t("skill.buyMax", { levels: available.levels, cost: formatNumber(available.cost) });
      positionAchievementToasts();
    }

    function openSkillSheet(id) {
      if (!CONFIG.skills[id] || ui.treeOverlay.hidden || !ui.skillLayer.hidden || ui.skillLayer.classList.contains("is-closing")) return;
      MineAudio.play("ui");
      clearTreePointers(); treeTween = null; selectedSkill = id;
      const button = skillNodes.get(id); button.classList.add("selected"); button.setAttribute("aria-expanded", "true");
      ui.treeHeader.inert = ui.treeScroll.inert = ui.treeZoom.inert = true;
      renderSkillSheet(); ui.skillSheet.scrollTop = 0;
      ui.skillLayer.hidden = false; ui.skillLayer.inert = false; ui.skillLayer.setAttribute("aria-hidden", "false"); ui.skillLayer.classList.add("is-open");
      animateVisual(ui.skillShade, [{ opacity: 0 }, { opacity: 1 }], "--dur-base");
      animateVisual(ui.skillSheet, [{ opacity: 0, transform: "translateY(100%)" }, panelShown], "--dur-base", 0, true);
      revealItems(ui.skillSheet.children);
      ui.skillClose.focus({ preventScroll: true });
    }

    function closeSkillSheet(immediate = false, restoreFocus = true) {
      if (ui.skillLayer.hidden && !ui.skillLayer.classList.contains("is-closing")) return;
      noteOverlayClosed();
      const id = selectedSkill, style = getComputedStyle(ui.skillSheet), shadeOpacity = getComputedStyle(ui.skillShade).opacity;
      const start = { opacity: style.opacity, transform: style.transform };
      const end = { opacity: 0, transform: "translateY(100%)" };
      selectedSkill = null;
      if (sheetDrag) { const pointerId = sheetDrag.id; sheetDrag = null; if (ui.skillSheet.hasPointerCapture(pointerId)) ui.skillSheet.releasePointerCapture(pointerId); }
      const button = skillNodes.get(id); button?.classList.remove("selected"); button?.setAttribute("aria-expanded", "false");
      if (ui.skillLayer.contains(document.activeElement)) document.activeElement.blur();
      ui.skillLayer.hidden = true; ui.skillLayer.inert = true; ui.skillLayer.setAttribute("aria-hidden", "true");
      ui.skillLayer.classList.remove("is-open"); ui.skillLayer.classList.add("is-closing"); ui.skillSheet.style.transform = "";
      const finish = () => {
        ui.skillLayer.classList.remove("is-closing"); ui.treeHeader.inert = ui.treeScroll.inert = ui.treeZoom.inert = false;
        if (restoreFocus && !ui.treeOverlay.hidden) button?.focus({ preventScroll: true });
      };
      if (immediate) { cancelVisual(ui.skillSheet); cancelVisual(ui.skillShade); finish(); }
      else {
        animateVisual(ui.skillShade, [{ opacity: shadeOpacity }, { opacity: 0 }], "--dur-fast");
        animateVisual(ui.skillSheet, [start, end], "--dur-fast", 0, false, finish);
      }
    }

    function beginSheetPointer(event) {
      if (event.button !== 0 || sheetDrag || ui.skillLayer.hidden || event.target.closest("button")) return;
      if (ui.skillSheet.scrollHeight > ui.skillSheet.clientHeight && !event.target.closest(".skill-handle")) return;
      event.preventDefault();
      const startOffset = Math.max(0, new DOMMatrixReadOnly(getComputedStyle(ui.skillSheet).transform).m42);
      cancelVisual(ui.skillSheet); ui.skillSheet.style.transform = `translateY(${startOffset}px)`;
      sheetDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now(), startOffset, offset: startOffset };
      ui.skillSheet.setPointerCapture(event.pointerId);
    }

    function moveSheetPointer(event) {
      if (!sheetDrag || event.pointerId !== sheetDrag.id) return;
      event.preventDefault();
      const dy = event.clientY - sheetDrag.y;
      if (Math.abs(dy) < Math.abs(event.clientX - sheetDrag.x)) return;
      sheetDrag.offset = Math.max(0, sheetDrag.startOffset + dy);
      ui.skillSheet.style.transform = `translateY(${sheetDrag.offset}px)`;
    }

    function endSheetPointer(event, cancelled = false) {
      if (!sheetDrag || event.pointerId !== sheetDrag.id) return;
      const drag = sheetDrag, dy = drag.offset - drag.startOffset, velocity = dy / Math.max(1, performance.now() - drag.at);
      sheetDrag = null;
      if (ui.skillSheet.hasPointerCapture(event.pointerId)) ui.skillSheet.releasePointerCapture(event.pointerId);
      if (!cancelled && (dy > Math.min(90, ui.skillSheet.offsetHeight * 0.25) || (dy > 24 && velocity > 0.55))) closeSkillSheet();
      else {
        ui.skillSheet.style.transform = "";
        animateVisual(ui.skillSheet, [{ transform: `translateY(${drag.offset}px)` }, { transform: "none" }], "--dur-fast");
      }
    }

    function renderWorkshop() {
      ui.workshopGrid.innerHTML = Object.entries(CONFIG.workshop).map(([id, node]) => {
        const level = saveState.workshop[id], maxed = level === node.max, cost = workshopCost(id, level), poor = !maxed && saveState.crystals < cost;
        return `<article class="workshop-card${poor ? " poor" : ""}">
          <div class="workshop-mark"><span aria-hidden="true">${node.icon}</span><b>${t("workshop.level", { level, max: node.max })}</b></div>
          <h3>${node.name}</h3><p>${node.description}</p>
          <div class="skill-levels" aria-hidden="true">${Array.from({ length: node.max }, (_, i) => `<span class="skill-level-segment${i < level ? " filled" : ""}"></span>`).join("")}</div>
          <div class="workshop-effect">${node.format(stats.permanent[id], stats)}</div>
          <button class="panel-link workshop-buy" type="button" data-workshop="${id}" data-action-sound ${maxed || poor ? "disabled" : ""} aria-label="${t(maxed ? "workshop.maxLevel" : "workshop.upgradeInfo", { name: node.name, level: level + 1, cost })}">${maxed ? t("workshop.maxBadge") : `${t("action.upgrade")}<span>◄ ${cost}</span>`}</button>
        </article>`;
      }).join("");
    }

    function openSkillTree() {
      if (find || saveState.pendingArtifact || artifactFlight || !ui.treeOverlay.hidden) return;
      ui.treeHint.hidden = saveState.treeHintSeen;
      if (!saveState.treeHintSeen) { saveState.treeHintSeen = true; persistSave(); }
      updateControls(); openScreen(ui.treeOverlay);
      document.getElementById("close-tree").focus({ preventScroll: true });
    }

    function closeSkillTree() {
      closeScreen(ui.treeOverlay); ui.openTree.focus({ preventScroll: true });
    }

    function openWorkshop() {
      if (worldPaused() || !saveState.prestigeCount) return;
      renderWorkshop(); openScreen(ui.workshopOverlay); ui.workshopGrid.scrollTop = 0;
      ui.closeWorkshop.focus({ preventScroll: true });
    }

    function closeWorkshop() {
      closeScreen(ui.workshopOverlay); ui.openWorkshop.focus({ preventScroll: true });
    }

    function buyWorkshop(event) {
      const button = event.target.closest("[data-workshop]"), id = button?.dataset.workshop;
      if (!button || button.disabled || ui.workshopOverlay.hidden || ui.workshopOverlay.inert || !purchaseWorkshopLevel(id)) return;
      MineAudio.play("buy");
      const previousHits = stats.maxHits, rock = saveState.rock, focused = document.activeElement === button;
      stats = recomputeStats();
      if (stats.maxHits !== previousHits) {
        if (rock.hp) rock.hp = Math.max(1, rock.hp - (previousHits - stats.maxHits));
        rock.crackStage = crackStageFor(rock.hp, stats.maxHits);
      }
      updateControls(); updateBestDisplay(); renderWorkshop(); persistSave();
      const replacement = ui.workshopGrid.querySelector(`[data-workshop="${id}"]`);
      flashGlow(replacement.closest(".workshop-card"));
      if (focused) {
        (replacement.disabled ? ui.closeWorkshop : replacement).focus({ preventScroll: true });
      }
      const level = saveState.workshop[id], crystals = saveState.crystals;
      announce(() => t("workshop.upgraded", { name: CONFIG.workshop[id].name, level, crystals: priceFormatter.format(crystals) }));
    }

    function buySkill(id, bulk = false) {
      if (ui.treeOverlay.hidden || find || ui.skillLayer.hidden || selectedSkill !== id) return false;
      const previousPeriod = stats.drillPeriod;
      const purchase = purchaseSkillLevels(id, bulk);
      if (!purchase) {
        if (skillUnlocked(id) && saveState.skills[id] < CONFIG.skills[id].max && saveState.coins < skillCost(id)) MineAudio.play("deny");
        return false;
      }
      MineAudio.play("buy");
      stats = recomputeStats();
      drillElapsed *= stats.drillPeriod / previousPeriod; drillElapsed2 *= stats.drillPeriod / previousPeriod;
      if (id === "drill") drillElapsed = 0;
      if (id === "drill2") drillElapsed2 = (drillElapsed + stats.drillPeriod / 2) % stats.drillPeriod;
      animateCoins(); updateControls(true); updateBestDisplay();
      flashGlow(ui.skillBuy);
      flashGlow(skillNodes.get(id).querySelector(".node-ring"), "--dur-slow", true);
      if ((document.activeElement === ui.skillBuy && ui.skillBuy.disabled) || (document.activeElement === ui.skillBuyMax && ui.skillBuyMax.hidden)) {
        (ui.skillBuy.disabled ? ui.skillClose : ui.skillBuy).focus({ preventScroll: true });
      }
      window.MineTutorial?.notify("bought");
      persistSave();
      const level = saveState.skills[id];
      announce(() => t("skill.bought", { name: CONFIG.skills[id].name, level,
        more: purchase.levels > 1 ? t("skill.levelsBought", { count: purchase.levels }) : "" }));
      return true;
    }
