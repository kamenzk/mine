    "use strict";

    function runMode() {
      if (!HOSTED) return "file://";
      const protocol = location.protocol.slice(0, -1);
      return navigator.standalone === true || matchMedia("(display-mode: standalone)").matches ? `standalone (${protocol})` : protocol;
    }

    function updateAutosaveTime() {
      ui.debugSaveTime.textContent = lastAutosave?.toLocaleTimeString("ru-RU") ?? "—";
    }

    function newDebugSession() {
      return { seconds: 0, income: saveState.stats.coinsEarned, stones: Object.values(saveState.stats.byRarity).reduce((a, b) => a + b, 0), sales: 0, value: 0, refresh: 0 };
    }

    function enableDebug(expand = false) {
      if (!DEBUG) { DEBUG = true; debugSession = newDebugSession(); }
      ui.debugPanel.hidden = false;
      ui.debugBuild.textContent = `${VERSION} · ${BUILD_DATE}`;
      ui.debugMode.textContent = runMode();
      document.getElementById("debug-tree-check").textContent = treeCheck;
      updateAutosaveTime(); updateBalanceDebug();
      if (expand) { ui.debugPanel.open = true; ui.debugPanel.querySelector("summary").focus({ preventScroll: true }); }
    }

    function exportSave() {
      const now = new Date(), pad = value => String(value).padStart(2, "0");
      const link = document.createElement("a");
      const url = URL.createObjectURL(new Blob([serializeSave(saveState, 2)], { type: "application/json" }));
      link.href = url;
      link.download = `mine-save-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }

    async function importSave() {
      const file = ui.debugFile.files[0]; ui.debugFile.value = "";
      if (!file) return;
      if (file.size > 1024 * 1024) {
        showToast(() => t("save.fileTooBig"), "", true); return;
      }
      let text;
      try { text = await file.text(); }
      catch (_) { showToast(() => t("save.unreadable"), "", true); return; }
      const { data, error } = decodeSave(text);
      if (!data) { showToast(() => t("save.importError", { error: t(error) }), "", true); return; }
      if (!confirm(t("save.confirmImport"))) return;
      applySaveState(data);
      persistSave(true);
      const key = MineStorage.hasStorage() ? "save.imported" : "save.importedInMemory";
      showToast(() => t(key), "", true);
    }

    function makeReport() {
      const found = [...saveState.stats.foundTypes].map(id => `${mineralsById[id].name} (${id})`);
      const levels = Object.entries(CONFIG.skills).map(([id, skill]) => `${skill.name} (${id}): ${saveState.skills[id]}/${skill.max}`);
      const errors = [...recentErrors.slice(nextError), ...recentErrors.slice(0, nextError)];
      return [
        `Шахта · ${VERSION} · сборка ${BUILD_DATE}`,
        `Режим: ${runMode()}`, treeCheck,
        `User-Agent: ${navigator.userAgent}`,
        `Экран: ${screen.width} × ${screen.height}; окно: ${innerWidth} × ${innerHeight}; devicePixelRatio: ${devicePixelRatio}`,
        `Монеты: ${saveState.coins}; глубина: ${saveState.depth}; расколы: ${saveState.stats.breaks}`,
        `Престижей: ${saveState.prestigeCount}; кристаллы: ${saveState.crystals}; забег: ${saveState.runStats.coins} монет, глубина ${saveState.runStats.maxDepth}`,
        `Забой: ${CONFIG.zaboi[saveState.zaboi].name}; расколы по забоям: ${zaboiIds.map(id => saveState.zaboiBreaks[id]).join(" / ")}`,
        `Последний автосейв: ${lastAutosave?.toISOString() ?? "—"}`,
        `Найденные типы (${found.length}): ${found.join(", ") || "—"}`,
        "", "Уровни скиллов:", ...levels,
        "", "Последние ошибки (до 10):", ...(errors.length ? errors : ["Нет ошибок"])
      ].join("\n");
    }

    async function copyReport() {
      const text = makeReport(), field = ui.debugReport, opener = document.activeElement;
      field.hidden = true;
      let copied = false;
      try { await navigator.clipboard.writeText(text); copied = true; }
      catch (_) {
        field.value = text; field.hidden = false; field.focus(); field.select();
        try { copied = document.execCommand("copy"); } catch (_) { /* Оставляем текст для ручного копирования. */ }
        if (copied) { field.hidden = true; opener?.focus({ preventScroll: true }); }
      }
      showToast(copied ? "Отчёт скопирован, пришли его разработчику" : "Буфер недоступен. Скопируй текст из поля ниже.", "", true);
    }

    function balanceTime(seconds) {
      if (!Number.isFinite(seconds)) return "—";
      const rounded = Math.ceil(seconds);
      return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`;
    }

    function updateBalanceDebug() {
      const { available, status } = MinePlatform;
      ui.debugPlatform.textContent = available ? "Яндекс" : "локально";
      ui.debugPlayer.textContent = status.authorized ? "авторизован" : "аноним";
      ui.debugCloud.textContent = !available ? "нет SDK" : status.error ? "ошибка" : status.savedAt
        ? `сохранено ${new Date(status.savedAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}` : "—";
      const elapsed = debugSession.seconds, goal = nextSkillGoal(), owned = Object.entries(saveState.skills).filter(([, level]) => level > 0);
      const income = saveState.stats.coinsEarned - debugSession.income, rate = elapsed > 0 ? income / elapsed : 0;
      const stones = Object.values(saveState.stats.byRarity).reduce((a, b) => a + b, 0) - debugSession.stones;
      ui.debugCoins.textContent = formatNumber(rate * 60);
      ui.debugStones.textContent = effectFormatter.format(elapsed > 0 ? stones * 60 / elapsed : 0);
      ui.debugPrice.textContent = debugSession.sales ? formatNumber(debugSession.value / debugSession.sales) : "—";
      ui.debugNodes.textContent = owned.length;
      ui.debugDepth.textContent = saveState.depth;
      ui.debugZaboi.textContent = zaboiIds.map(id => formatNumber(saveState.zaboiBreaks[id])).join(" / ");
      ui.debugEta.textContent = !goal ? "Древо завершено" : saveState.coins >= goal.cost ? "Можно купить" : rate > 0 ? "~" + balanceTime((goal.cost - saveState.coins) / rate) : "—";
      ui.debugOwned.textContent = owned.length ? owned.map(([id, level]) => `${CONFIG.skills[id].name} ${level}`).join(" · ") : "Пока нет покупок";
    }

    function simulateBalance(seconds = CONFIG.simulation.seconds, seed = CONFIG.simulation.seed) {
      if (!Number.isSafeInteger(seconds) || seconds < 1 || !Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new RangeError("Нужны целые секунды и uint32 seed");
      const spec = CONFIG.simulation, random = seededRandom(seed), state = newSaveState(random), purchases = [], minutes = [], first = {};
      const dt = 1 / spec.stepsPerSecond, tapPeriod = 1 / spec.tapsPerSecond;
      let current = recomputeStats(state), goal = nextSkillGoal(state), t = 0, pause = 0, action = null, respawn = 0, tap = 0;
      let drill = 0, drill2 = current.drillPeriod / 2, sold = 0, sales = 0, lastPurchaseSales = 0, maxSalesGap = 0;
      let previousMinute = { income: 0, stones: 0, sold: 0, sales: 0 };
      const buy = () => {
        if (!goal || state.coins < goal.cost) return false;
        const id = goal.id, oldPeriod = current.drillPeriod, purchase = purchaseSkillLevels(id, false, state);
        if (!purchase) throw new Error("Цель прогона недоступна для покупки");
        current = recomputeStats(state);
        drill *= current.drillPeriod / oldPeriod; drill2 *= current.drillPeriod / oldPeriod;
        if (id === "drill") drill = 0;
        if (id === "drill2") drill2 = (drill + current.drillPeriod / 2) % current.drillPeriod;
        const gap = sold - lastPurchaseSales;
        maxSalesGap = Math.max(maxSalesGap, gap); lastPurchaseSales = sold;
        purchases.push({ id, level: state.skills[id], seconds: t, cost: purchase.cost, coins: state.coins, depth: state.depth, sold, salesSincePrevious: gap });
        first.purchase ??= t;
        if (Object.values(state.skills).filter(level => level > 0).length >= 3) first.threeNodes ??= t;
        goal = nextSkillGoal(state); pause = spec.purchaseSeconds; action = "buy";
        return true;
      };
      const hit = (source = "tap") => {
        if (!strikeRock(state, current, source).broken) return;
        const result = recordBreak(state, current);
        if (result.descended) first.depth ??= t;
        awardAchievements(state); current = recomputeStats(state);
        const drops = makeDrops(result, current, random);
        state.pendingArtifact = rollArtifact(state, random);
        drops.forEach(stone => {
          recordFoundStone(stone, state); recordMuseumWeight(stone, state); awardAchievements(state); current = recomputeStats(state);
          first[mineralsById[stone.type].rarity] ??= t;
          if (!state.best || stonePrice(stone, current.saleMultiplier, current.achievementBonus) > stonePrice(state.best, current.saleMultiplier, current.achievementBonus)) state.best = copyStone(stone);
        });
        state.finds = { stones: drops, index: 0 };
        pause = spec.decisionSeconds; action = "sell"; respawn = CONFIG.respawnDelay;
      };
      for (let frame = 1; frame <= seconds * spec.stepsPerSecond; frame++) {
        t = frame / spec.stepsPerSecond;
        tap += dt;
        const tapping = tap >= tapPeriod - 1e-10;
        if (tapping) tap = Math.max(0, tap - tapPeriod);
        pause = Math.max(0, pause - dt);
        if (pause < 1e-10) pause = 0;
        if (pause === 0 && action) {
          const completed = action; action = null;
          if (completed === "sell") {
            const sale = sellStone(state.finds.stones[state.finds.index], state, current, random);
            sold++; sales += sale.value; awardAchievements(state); current = recomputeStats(state);
            state.finds.index++;
            if (state.finds.index === state.finds.stones.length) state.finds = null;
            pause = CONFIG.saleAnimationSeconds; action = "next";
          } else if (completed === "next") {
            if (state.finds) { pause = spec.decisionSeconds; action = "sell"; }
            else if (state.pendingArtifact) { pause = spec.artifactSeconds; action = "artifact"; }
          } else if (completed === "artifact") {
            recordFoundArtifact(state.pendingArtifact, state); state.pendingArtifact = null;
            awardAchievements(state); current = recomputeStats(state);
          }
        }
        if (!action && pause === 0 && !buy()) {
          if (respawn > 0) {
            respawn = Math.max(0, respawn - dt);
            if (respawn < 1e-10) { respawn = 0; state.rock = freshRock(current.maxHits, random); }
          }
          if (state.rock.hp > 0 && current.drillEnabled) {
            drill += dt;
            if (current.drillCount > 1) drill2 += dt;
            if (drill >= current.drillPeriod) { drill %= current.drillPeriod; hit("drill"); }
            if (!action && state.rock.hp > 0 && current.drillCount > 1 && drill2 >= current.drillPeriod) { drill2 %= current.drillPeriod; hit("drill"); }
          }
          if (!action && tapping && state.rock.hp > 0) hit();
        }
        // Снимок минуты нужен и во время находки или покупки, не только при добыче.
        if (frame % (60 * spec.stepsPerSecond) === 0) {
          const stones = Object.values(state.stats.byRarity).reduce((a, b) => a + b, 0), income = state.stats.coinsEarned;
          const minuteSales = sold - previousMinute.sold, minuteIncome = income - previousMinute.income;
          minutes.push({ minute: t / 60, coins: minuteIncome, stones: stones - previousMinute.stones, averagePrice: minuteSales ? (sales - previousMinute.sales) / minuteSales : 0,
            nodes: Object.values(state.skills).filter(level => level > 0).length, depth: state.depth, maxSalesGap: goal ? Math.max(maxSalesGap, sold - lastPurchaseSales) : maxSalesGap,
            eta: goal ? state.coins >= goal.cost ? 0 : minuteIncome > 0 ? (goal.cost - state.coins) * 60 / minuteIncome : null : null });
          previousMinute = { income, stones, sold, sales };
        }
      }
      if (goal) maxSalesGap = Math.max(maxSalesGap, sold - lastPurchaseSales);
      return { seed, seconds, first, purchases, minutes, state, sold, sales, maxSalesGap };
    }

    function firstCompleteBranch(purchases, maxed = false, count) {
      const reached = new Map(purchases.filter(({ id, level }) => level === (maxed ? CONFIG.skills[id].max : 1)).map(({ id, seconds }) => [id, seconds]));
      let first = null;
      for (const branch of CONFIG.branches) {
        const nodes = Object.keys(CONFIG.skills).filter(id => CONFIG.skills[id].branch === branch.id), required = count ?? nodes.length;
        const times = nodes.filter(id => reached.has(id)).map(id => reached.get(id)).sort((a, b) => a - b);
        if (required < 1 || times.length < required) continue;
        const seconds = times[required - 1];
        if (!first || seconds < first.seconds) first = { name: branch.name, seconds };
      }
      return first;
    }

    function renderBalanceSimulation(result) {
      const cutoff = CONFIG.simulation.seconds;
      const minutes = result.minutes.filter(minute => minute.minute * 60 <= cutoff);
      const purchases = result.purchases.filter(purchase => purchase.seconds <= cutoff);
      const inTime = seconds => balanceTime(seconds <= cutoff ? seconds : undefined);
      const summary = document.createElement("p"); summary.className = "debug-note";
      summary.textContent = `10 минут: первая покупка ${inTime(result.first.purchase)} · 3 разных узла ${inTime(result.first.threeNodes)} · смена глубины ${inTime(result.first.depth)} · rare ${inTime(result.first.rare)} · epic ${inTime(result.first.epic)}. Максимум ${minutes.at(-1)?.maxSalesGap ?? 0} продаж без покупки.`;
      const makeTable = (caption, headings, rows) => {
        const wrap = document.createElement("div"); wrap.className = "debug-table-wrap";
        const table = document.createElement("table"), title = table.createCaption(); title.textContent = caption;
        const head = table.createTHead().insertRow();
        headings.forEach(text => { const cell = document.createElement("th"); cell.scope = "col"; cell.textContent = text; head.append(cell); });
        const body = table.createTBody();
        rows.forEach(values => { const row = body.insertRow(); values.forEach(value => { row.insertCell().textContent = value; }); });
        wrap.append(table);
        return wrap;
      };
      const purchaseTable = makeTable("Покупки за 10 минут · продажи с предыдущей покупки", ["Время / узел", "Ур.", "Цена", "Продаж"], purchases.map(purchase => [
        `${balanceTime(purchase.seconds)} · ${CONFIG.skills[purchase.id].name}`, purchase.level, formatNumber(purchase.cost), purchase.salesSincePrevious
      ]));
      const minuteTable = makeTable("Каждая минута · доход с наградами", ["Мин.", "Монет", "Камней", "Ср. цена", "Узлов", "Глуб.", "ETA"], minutes.map(minute => [
        minute.minute, formatNumber(minute.coins), minute.stones, formatNumber(minute.averagePrice), minute.nodes, minute.depth, balanceTime(minute.eta)
      ]));
      const four = firstCompleteBranch(result.purchases, false, 4), branch = firstCompleteBranch(result.purchases), maxedBranch = firstCompleteBranch(result.purchases, true);
      const firstPurchase = id => result.purchases.find(purchase => purchase.id === id)?.seconds;
      const later = document.createElement("p"); later.className = "debug-note";
      later.textContent = `Продолжение до ${result.seconds / 60} минут: максимум ${result.maxSalesGap} продаж без покупки. «—» — веха не достигнута.`;
      const milestoneTable = makeTable("Вехи продолженного прогона", ["Веха", "Время"], [
        ...["descent1", "drill", "jewelerTable", "mineralCatalog"].map(id => [CONFIG.skills[id].name, balanceTime(firstPurchase(id))]),
        ["Четыре узла одной ветки" + (four ? ` · ${four.name}` : ""), balanceTime(four?.seconds)],
        ["Все узлы первой ветки" + (branch ? ` · ${branch.name}` : ""), balanceTime(branch?.seconds)],
        ["Все уровни первой ветки" + (maxedBranch ? ` · ${maxedBranch.name}` : ""), balanceTime(maxedBranch?.seconds)]
      ]);
      ui.debugResult.replaceChildren(summary, purchaseTable, minuteTable, later, milestoneTable);
    }
