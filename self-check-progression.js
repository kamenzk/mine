    "use strict";

    function selfCheckProgression(base, asV3, sample, paidCut, quartz, polished, collector, all, restorer) {
      const starterState = newSaveState(), starterFlags = Array.from({ length: 6 }, () => recordBreak(starterState).starter);
      console.assert(starterFlags.join() === "true,true,true,true,true,false", "Стартовый вес действует только на первые пять расколов");
      for (const mineral of CONFIG.minerals) {
        console.assert(Math.abs(weightAt(mineral, 0, true) - (mineral.minW + mineral.maxW) / 2) < 1e-10
          && Math.abs(weightAt(mineral, 1, true) - mineral.maxW) < 1e-10, "Стартовый базовый вес — в верхней половине прежнего диапазона");
      }
      for (let seed = 0; seed < 20; seed++) {
        const current = { ...base, unlockedTier: 4 }, normal = generateStone(current, seededRandom(seed)), starter = generateStone(current, seededRandom(seed), 0, true);
        console.assert(normal.type === starter.type && normal.seed === starter.seed && starter.weight >= normal.weight, "Стартовый вес не меняет броски редкости, типа или формы");
      }
      const gated = newSaveState(); gated.coins = Number.MAX_SAFE_INTEGER;
      console.assert(!canBuySkill("mine", gated) && Object.entries(CONFIG.skills).every(([id, node]) => {
        if (node.unlockPrestige) return true;
        const hasEntry = canBuySkill(id, gated);
        return node.order === 1 ? hasEntry : !hasEntry && canBuySkill(id, { ...gated, skills: { ...gated.skills, [node.requires]: 1 } });
      }), "Шахта не покупается; каждый следующий узел требует только уровень 1 предыдущего в своей ветке");
      const gatedNodes = Object.entries(CONFIG.skills).filter(([, node]) => node.unlockPrestige);
      console.assert(gatedNodes.every(([id, node]) => !canBuySkill(id, { ...gated, skills: { ...gated.skills, [node.requires]: 1 } })
        && canBuySkill(id, { ...gated, prestigeCount: 2, skills: { ...gated.skills, [node.requires]: 1 } })), "Узлы за перерождения закрыты без перерождений и открываются после двух");
      const oldBalance = asV3(newSaveState()); delete oldBalance.balanceVersion;
      oldBalance.coins = 1234; oldBalance.rock = { hp: 3, seed: 123, crackStage: 1 };
      Object.assign(oldBalance.skills, { guide: 1, drill: 1, mineralCatalog: 1, appraiser: 1, shelves: 1, patron: 1 });
      oldBalance.museum = ["quartz"]; oldBalance.museumRecords = { quartz: 12 };
      oldBalance.showcase = [{ type: "limonite", weight: 30, seed: 4 }]; oldBalance.best = copyStone(oldBalance.showcase[0]);
      const oldBalanceJSON = serializeSave(oldBalance), migratedBalance = validateSave(JSON.parse(oldBalanceJSON));
      console.assert(migratedBalance && migratedBalance.balanceVersion === CONFIG.balanceVersion && !migratedBalance.treeHintSeen
        && migratedBalance.coins === 1234 && migratedBalance.rock.hp === 2 && migratedBalance.rock.seed === 123 && migratedBalance.skills.patron === 8
        && migratedBalance.skills.hammer === 0 && migratedBalance.skills.precision === 0 && migratedBalance.skills.drone === 0
        && migratedBalance.showcase[0].weight === 30 && migratedBalance.museumRecords.quartz === 12
        && Math.abs(recomputeStats(migratedBalance).museumBonus - 0.025 * (1 + 8 / 15)) < 1e-10 && serializeSave(oldBalance) === oldBalanceJSON
        && serializeSave(validateSave(migratedBalance)) === serializeSave(migratedBalance), "Миграция баланса сохраняет монеты, старые веса, долю прочности и уровни без навязанных покупок");
      const oldPending = { ...oldBalance, skills: { ...oldBalance.skills, jewelerTable: 1 }, rock: { hp: 0, seed: 123, crackStage: 3 }, finds: { stones: [polished], index: 0 }, pendingArtifact: "echo" };
      const migratedPending = validateSave(oldPending);
      console.assert(migratedPending && migratedPending.rock.hp === 0 && migratedPending.finds.stones[0].cut.basePrice === polished.cut.basePrice && migratedPending.pendingArtifact === "echo", "Миграция не воскрешает расколотую породу, не переоценивает огранку и сохраняет ожидающие находки");
      const fromBalance1 = newSaveState();
      Object.assign(fromBalance1, { balanceVersion: 1, depth: 15, treeHintSeen: true, totalBreaks: 172,
        rock: { ...paidCut.rock, seed: 123 }, finds: paidCut.finds, showcase: [polished], best: polished,
        museum: ["quartz"], museumRecords: { quartz: 38 }, pendingArtifact: "chronometer" });
      Object.assign(fromBalance1.skills, { mineralCatalog: 1, appraiser: 1, shelves: 1, patron: 12, core: 1, expertise: 1,
        jewelerTable: 1, accurateEye: 1, dutyFree: 1, patientHand: 1 });
      creditCoins(1234, fromBalance1); recordFoundArtifact("echo", fromBalance1); recordFoundStone(polished, fromBalance1);
      fromBalance1.stats.breaks = fromBalance1.zaboiBreaks.soft = fromBalance1.totalBreaks; fromBalance1.stats.maxDepth = fromBalance1.depth;
      awardAchievements(fromBalance1);
      const savedV1 = serializeSave(asV3(fromBalance1)), v2 = decodeSave(savedV1).data;
      console.assert(v2 && serializeSave(v2) === serializeSave({ ...fromBalance1, balanceVersion: CONFIG.balanceVersion,
        runBreaks: fromBalance1.totalBreaks, runStats: { coins: fromBalance1.stats.coinsEarned, maxDepth: fromBalance1.depth } })
        && serializeSave(decodeSave(serializeSave(v2)).data) === serializeSave(v2) && skillUnlocked("core", v2) && skillUnlocked("expertise", v2)
        && v2.skills.descent3 === 0 && v2.skills.sift === 0, "Старые межветочные покупки, начатая и готовая огранка и прочий прогресс переживают перенос и повторную загрузку");
      const noStatsV1 = { ...asV3(newSaveState()), balanceVersion: 1, coins: 13, stats: undefined };
      noStatsV1.skills.sharpen = 2;
      console.assert(validateSave(noStatsV1)?.stats.coinsEarned === 90, "Доход старого сейва без счётчиков восстанавливается по старым ценам (13 + 30 + 47)");
      const beforeFaces = asV3(newSaveState());
      Object.assign(beforeFaces, { balanceVersion: 2, coins: 5432, depth: 27, depthBreaks: 11, totalBreaks: 323, veinBreaks: 24, rock: { hp: 15, seed: 321, crackStage: 1 },
        museum: ["limonite", "quartz", "pyrite", "amethyst", "emerald", "ruby", "diamond", "cryolite", "meteorite", "obsidian"],
        museumMilestones: [3, 6, 10], saleHistory: { prices: [120, 180], next: 2 }, offlineMs: HOUR_MS });
      Object.assign(beforeFaces.skills, { descent1: 1, descent2: 1, descent3: 1, core: 1, drill: 1, mineralCatalog: 1 });
      Object.assign(beforeFaces.stats, { breaks: 323, maxDepth: 27, museumCount: beforeFaces.museum.length });
      beforeFaces.achievements.add("museum-10");
      for (const id of ["abyss", "hardSeam", "crystalFace"]) delete beforeFaces.skills[id];
      delete beforeFaces.zaboi; delete beforeFaces.zaboiBreaks; delete beforeFaces.stats.byRarity.mythic;
      const beforeFacesJSON = serializeSave(beforeFaces), migratedFaces = decodeSave(beforeFacesJSON).data;
      console.assert(migratedFaces?.zaboi === "soft" && migratedFaces.depth === 27 && migratedFaces.depthBreaks === 11 && migratedFaces.veinBreaks === 24
        && migratedFaces.rock.hp === 6 && migratedFaces.rock.seed === 321 && migratedFaces.rock.crackStage === 1 && migratedFaces.zaboiBreaks.soft === 323
        && migratedFaces.coins === 5432 && migratedFaces.offlineMs === HOUR_MS && migratedFaces.saleHistory.soft.prices.join() === "120,180"
        && !migratedFaces.saleHistory.hard.prices.length && !migratedFaces.saleHistory.crystal.prices.length && migratedFaces.stats.byRarity.mythic === 0
        && !migratedFaces.skills.abyss && !migratedFaces.skills.hardSeam && !migratedFaces.skills.crystalFace
        && migratedFaces.achievements.has("museum-10") && !achievementsById["museum-10"].check(migratedFaces.stats)
        && serializeSave(validateSave(migratedFaces)) === serializeSave(migratedFaces) && serializeSave(beforeFaces) === beforeFacesJSON, "Баланс 2 сохраняет прогресс, старую музейную награду и цены; новый каталог требует все виды");
      const beyondCap = validateSave({ ...beforeFaces, depth: 41 });
      console.assert(beyondCap?.depth === 30 && beyondCap.stats.maxDepth === 41 && beyondCap.runStats.maxDepth === 41 && !beyondCap.skills.abyss && !recordBreak(beyondCap).descended
        && beyondCap.depthBreaks === 12 && beyondCap.veinBreaks === 5 && !!validateSave(beyondCap), "Старую глубину выше 30 ограничиваем, сохраняя рекорд и остаток прогресса без покупки Бездны");
      console.assert(validateSave({ ...oldBalance, rock: { ...oldBalance.rock, hp: 7 } }) === null && validateSave({ ...oldBalance, depth: 2 }) === null
        && validateSave({ ...sample, balanceVersion: 999 }) === null && validateSave({ ...sample, treeHintSeen: "true" }) === null, "Неверный старый камень, закрытая глубина, версия или флаг подсказки отклоняются");
      console.assert(validateSave({ ...sample, treeHintSeen: true }).treeHintSeen && nextSkillGoal(newSaveState()).id === "sharpen" && nextSkillGoal(all) === null, "Подсказка сохраняется, HUD выбирает незавершённую доступную цель");
      const offline = newSaveState(); offline.offlineMs = HOUR_MS;
      console.assert(calculateOfflineReward(offline) === null, "Нет буров — нет оффлайн-дохода");
      offline.skills.drill = 1;
      const oneHour = calculateOfflineReward(offline);
      console.assert(oneHour.breaks === 250 && oneHour.stones === 250 && oneHour.coins === 4210 && !oneHour.capped
        && calculateOfflineReward({ ...offline, offlineMs: 119999 }) === null && calculateOfflineReward({ ...offline, offlineMs: 120000 }).breaks === 8,
        "Базовый бур: три удара, пауза породы, КПД 65%, порог две минуты и средняя цена обычных без продаж");
      const cappedOffline = calculateOfflineReward({ ...offline, offlineMs: 31 * 24 * HOUR_MS });
      console.assert(cappedOffline.elapsed === 30 * 24 * HOUR_MS && cappedOffline.capped && cappedOffline.breaks === 2002, "Предел отсутствия 30 дней, добычи — 8 часов");
      Object.assign(offline.skills, { sharpen: 1, steel: 1, heft: 1, drill2: 1, maintenance: 2 });
      recordFoundArtifact("chronometer", offline); recordFoundArtifact("chronometer", offline); recordFoundArtifact("resonance", offline);
      for (let level = 0; level < 5; level++) recordFoundArtifact("echo", offline);
      console.assert([0, 1, 2].map(level => skillCost("nightShift", level)).join() === "2400,4800,9600"
        && [0, 1, 2, 3].map(level => skillEffectAt("nightShift", level, offline)).join() === (LANG === "en" ? "8 h,12 h,16 h,20 h" : "8 ч,12 ч,16 ч,20 ч"),
        "Три уровня Ночной смены удваивают цену и прибавляют по 4 часа");
      offline.skills.nightShift = 3;
      for (let price = 1; price <= 55; price++) sellStone({ ...polished, cut: { ...polished.cut, basePrice: price, multiplier: 1 } }, offline);
      offline.lastSeen = 123456789;
      const offlineSave = serializeSave(offline), offlineRestored = decodeSave(offlineSave).data, boosted = calculateOfflineReward(offlineRestored);
      console.assert(serializeSave(offlineRestored) === offlineSave && offlineRestored.lastSeen === 123456789 && offlineRestored.saleHistory.soft.next === 5
        && offlineRestored.saleHistory.soft.prices.length === 50 && Math.min(...offlineRestored.saleHistory.soft.prices) === 6
        && boosted.breaks === 681 && boosted.stones === 742 && boosted.coins === Math.round(742 * 30.5), "Бонусы буров, Эхо и двойные камни учитываются; кольцо и незабранный доход переживают сейв");
      const faceMarket = newSaveState();
      Object.assign(faceMarket.skills, { sharpen: 1, steel: 1, drill: 1, hardSeam: 1, crystalFace: 1, jewelerTable: 1 });
      Object.assign(faceMarket, { zaboi: "crystal", rock: freshRock(15), offlineMs: HOUR_MS, best: { ...quartz, zaboi: "hard" } });
      const emptyCrystal = calculateOfflineReward(faceMarket), commonPrice = expectedStonePrice(recomputeStats({ ...faceMarket, zaboi: "soft" }));
      const softSale = sellStone(quartz, faceMarket), hardSale = sellStone(faceMarket.best, faceMarket);
      console.assert(softSale.value === 22 && hardSale.value === 35 && emptyCrystal.breaks === 51 && emptyCrystal.coins === Math.round(emptyCrystal.stones * commonPrice * 1.3 * 2.4)
        && calculateOfflineReward(faceMarket).coins === emptyCrystal.coins, "Пустое кольцо берёт цену своего забоя, продажи из других забоев на неё не влияют");
      const cutCrystal = { ...quartz, weight: 39, zaboi: "crystal", cut: { ...polished.cut, basePrice: 99, multiplier: 2.6 } };
      faceMarket.showcase.push(cutCrystal);
      sellStone(cutCrystal, faceMarket, recomputeStats({ ...faceMarket, zaboi: "hard" }));
      const marketReloaded = decodeSave(serializeSave(faceMarket)).data;
      console.assert(marketReloaded?.zaboi === "crystal" && marketReloaded.best.zaboi === "hard" && marketReloaded.showcase[0].zaboi === "crystal"
        && [22, 35, 257].every((price, i) => {
          const zaboi = zaboiIds[i], reward = calculateOfflineReward({ ...marketReloaded, zaboi });
          return marketReloaded.saleHistory[zaboi].prices[0] === price && reward.coins === reward.stones * price;
        }), "Источник камня, огранённая цена и три кольца продаж переживают загрузку; оффлайн не умножает цену повторно");
      const deepOffline = { ...offline, depth: CONFIG.veinMinDepth, skills: { ...offline.skills, core: 1 }, veinBreaks: 24 };
      const veinReward = calculateOfflineReward(deepOffline), normalReward = calculateOfflineReward({ ...deepOffline, skills: offline.skills });
      console.assert(veinReward.breaks === normalReward.breaks && veinReward.stones > normalReward.stones && deepOffline.veinBreaks === 24, "Жилы повышают доход, не расходуя активный счётчик");
      const beforeOffline = JSON.parse(serializeSave(asV3(sample)));
      delete beforeOffline.skills.nightShift; delete beforeOffline.lastSeen; delete beforeOffline.offlineMs; delete beforeOffline.saleHistory;
      const migratedOffline = validateSave(beforeOffline);
      console.assert(migratedOffline && migratedOffline.coins === sample.coins && migratedOffline.lastSeen === null && migratedOffline.offlineMs === 0
        && migratedOffline.skills.nightShift === 0 && !migratedOffline.saleHistory.soft.prices.length, "В старом сейве время отсутствия и цены не выдумываются");
      offline.stats.breaks = 100;
      recordBreak(offline);
      console.assert(offline.totalBreaks === 1 && offline.stats.breaks === 101, "Активный раскол не сбрасывает статистику оффлайна");
      const byDepth = prestigeForecast({ coins: 0, maxDepth: 23 }), byIncome = prestigeForecast({ coins: 30000000, maxDepth: 1 });
      console.assert(!prestigeForecast({ coins: 29999999, maxDepth: 22 }).eligible && byDepth.eligible && byDepth.reward === 2
        && byDepth.nextDepth === 30 && byDepth.depthReward === 3 && byDepth.nextCoins === 1000000 && byDepth.coinReward === 4
        && byIncome.eligible && byIncome.reward === 4 && Math.ceil(byIncome.coinFloor) === 10079369 && Math.ceil(byIncome.nextCoins) === 38940739 && byIncome.coinReward === 6
        && prestigeForecast({ coins: 10079368, maxDepth: 1 }).reward === 2 && prestigeForecast({ coins: 10079369, maxDepth: 1 }).reward === 4
        && [1000000, 100000000, 2000000000].map(coins => prestigeForecast({ coins, maxDepth: 30 }).reward).join() === "5,9,21", "Престиж: независимые пороги, награда и две следующие ступени");

      const veteran = { ...collector, balanceVersion: 3, skills: { ...all.skills }, saleHistory: structuredClone(faceMarket.saleHistory), coins: 0, zaboi: "crystal", autoSell: true, offlineMs: HOUR_MS, lastSeen: 42,
        depth: 15, depthBreaks: 14, epicBreaks: 33, veinBreaks: 9, runBreaks: 180, totalBreaks: 180, zaboiBreaks: { soft: 100, hard: 50, crystal: 30 },
        rock: { hp: 10, crackStage: 0, seed: 8 }, artifacts: {}, best: cutCrystal, showcase: collector.showcase.map(stone => stone.type === cutCrystal.type ? cutCrystal : stone),
        treeHintSeen: true, audio: { enabled: false, volume: 0.37, music: false }, runStats: { coins: 0, maxDepth: 15 },
        stats: { ...collector.stats, coinsEarned: 0, breaks: 185, maxDepth: 15, shelfFirst: true }, achievements: new Set() };
      creditCoins(CONFIG.prestige.coinThreshold, veteran); recordFoundArtifact("echo", veteran); veteran.stats.echoHits = 6; awardAchievements(veteran);
      const updatedRock = decodeSave(serializeSave(veteran)).data;
      console.assert(updatedRock?.balanceVersion === CONFIG.balanceVersion && updatedRock.depthBreaks === 14 && updatedRock.rock.hp === 13
        && updatedRock.rock.crackStage === 0 && updatedRock.rock.seed === 8 && updatedRock.coins === veteran.coins && updatedRock.offlineMs === HOUR_MS
        && serializeSave(decodeSave(serializeSave(updatedRock)).data) === serializeSave(updatedRock), "Сейв с балансом 3 сохраняет монеты, прогресс и долю прочности на новой глубине");
      const migratedRun = decodeSave(serializeSave(asV3(veteran))).data;
      console.assert(migratedRun?.version === SAVE_VERSION && migratedRun.crystals === 0 && migratedRun.prestigeCount === 0 && migratedRun.runBreaks === 180
        && migratedRun.runStats.coins === veteran.stats.coinsEarned && migratedRun.runStats.maxDepth === 15 && migratedRun.legacyEconomyBonus
        && Object.values(migratedRun.workshop).every(level => level === 0), "Старый сейв начинает без кристаллов, но сохраняет прогресс и уже полученный бонус экономики");
      const beforePrestige = serializeSave(migratedRun), oldStats = recomputeStats(migratedRun);
      let restart = newPrestigeRun(migratedRun, () => 0.5);
      const freshStats = recomputeStats(restart);
      console.assert(serializeSave(migratedRun) === beforePrestige && restart.prestigeCount === 1 && restart.crystals === 5 && restart.coins === 0
        && restart.depth === 1 && restart.zaboi === "soft" && restart.rock.hp === base.maxHits && restart.rock.seed !== veteran.rock.seed && !restart.autoSell
        && !restart.depthBreaks && !restart.epicBreaks && !restart.veinBreaks && !restart.offlineMs && !restart.lastSeen && !restart.runBreaks && !restart.runStats.coins
        && Object.values(restart.saleHistory).every(ring => !ring.prices.length) && Object.values(restart.skills).every(level => level === 0), "Престиж сбрасывает только забег и не изменяет прежний сейв");
      console.assert(["museum", "museumRecords", "museumMilestones", "showcase", "best", "artifacts", "achievements", "stats", "audio", "treeHintSeen", "totalBreaks", "zaboiBreaks"].every(key => serializeSave(restart[key]) === serializeSave(migratedRun[key]))
        && Math.abs(freshStats.museumBonus - oldStats.museumBonus) < 1e-10 && Math.abs(recomputeStats({ ...restart, skills: veteran.skills }).museumBonus - oldStats.museumBonus) < 1e-10
        && freshStats.showcaseBonus === oldStats.showcaseBonus && restart.showcase.length > freshStats.showcaseSlots && freshStats.achievementBonus === oldStats.achievementBonus
        && !donateToMuseum(quartz, restart) && !validateSave({ ...restart, rock: { ...restart.rock, hp: 0, crackStage: 3 }, finds: { stones: [cutCrystal], index: 0 } }), "Коллекции, записи, бонусы и настройки сохраняются, но старые навыки не открывают новые действия");
      const firstPrestige = awardAchievements(restart), betweenRuns = serializeSave(restart);
      restart = decodeSave(betweenRuns).data;
      console.assert(firstPrestige.unlocked[0]?.id === "prestige-first" && restart?.coins === 0 && restart.pendingAchievementCoins === 2000
        && serializeSave(restart) === betweenRuns && newPrestigeRun(restart) === null && awardAchievements(restart).unlocked.length === 0, "Первая награда ждёт раскола и переживает загрузку; прежний забег не даёт второй престиж");
      const firstNewBreak = recordBreak(restart);
      console.assert(firstNewBreak.starter && restart.runBreaks === 1 && restart.runStats.coins === 2000 && restart.stats.breaks === 186
        && recordBreak(restart).achievementCoins === undefined && restart.coins === 2000, "Первый раскол нового забега один раз получает награду и стартовый вес");
      for (let i = 2; i <= 5; i++) {
        creditCoins(CONFIG.prestige.coinThreshold - restart.runStats.coins, restart);
        restart = newPrestigeRun(restart);
        const awarded = awardAchievements(restart);
        console.assert(restart.prestigeCount === i && restart.crystals === 5 + 4 * (i - 1) && restart.runStats.coins === 0 && restart.coins === 0
          && awarded.unlocked.length === Number(i === 5) && restart.pendingAchievementCoins === (i === 5 ? 8000 : 0) && !!validateSave(restart), "Каждый престиж использует только свой забег; скрытая награда выдается на пятом");
      }

      const prices = { heritage: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2], earlyStart: [1, 1, 1, 1, 2], sharpPick: [1, 1, 2, 2, 4], deepDescent: [1, 1, 2, 4, 6], nightWatch: [1, 1, 1, 2], jewelerTaste: [1, 1, 1, 2, 3, 4, 7] };
      const built = newSaveState();
      console.assert(!purchaseWorkshopLevel("heritage", { ...built, crystals: 2 }) && !purchaseWorkshopLevel("heritage", { ...built, prestigeCount: 1, crystals: 0 }), "Мастерская требует престиж и кристаллы");
      built.prestigeCount = 1;
      built.crystals = 72;
      for (const [id, costs] of Object.entries(prices)) {
        console.assert(costs.length === CONFIG.workshop[id].max && costs.every((cost, level) => workshopCost(id, level) === cost && purchaseWorkshopLevel(id, built))
          && !purchaseWorkshopLevel(id, { ...built, crystals: 1000 }), "Цены округляются вверх; уровни ограничены: " + id);
      }
      console.assert(built.crystals === 0 && built.coins === 0 && built.depth === 1 && !purchaseWorkshopLevel("__proto__", built), "Мастерская тратит только кристаллы; стартовые эффекты ждут престижа");
      built.rock = freshRock(2);
      const permanent = recomputeStats(built);
      const maxMuseum = recomputeStats({ ...collector, workshop: built.workshop });
      console.assert((1 + maxMuseum.museumBonus) * maxMuseum.incomeMultiplier < 2, "Полный музей и Наследие вместе дают меньше +100% к доходу в начале забега");
      console.assert(Math.abs(permanent.incomeMultiplier - 1.84) < 1e-10 && permanent.maxHits === 2 && rockHitsFor("crystal", permanent.permanent.sharpPick, built.depth) === 10
        && permanent.offlineLimitHours === 20 && recomputeStats({ ...built, skills: { ...built.skills, nightShift: 3 } }).offlineLimitHours === 32
        && Object.keys(base.cutMultipliers).every(quality => permanent.cutMultipliers[quality] === base.cutMultipliers[quality] * 1.56), "Эффекты Мастерской не накапливаются при пересчёте");
      const paidMuseum = { ...structuredClone(restorer), skills: { ...restorer.skills, patron: 0 }, museum: [], workshop: built.workshop };
      console.assert(sellStone(polished, built).value === Math.round(3968 * 1.84) && built.saleHistory.soft.prices[0] === 3968
        && donateToMuseum(polished, paidMuseum).refund === Math.round(1984 * 1.84), "Наследие не изменяет базу огранки и применяется один раз к продаже и возврату");
      const workshopOffline = calculateOfflineReward({ ...built, skills: { ...built.skills, drill: 1 }, offlineMs: 24 * HOUR_MS });
      console.assert(workshopOffline.capped && workshopOffline.coins === Math.round(workshopOffline.stones * 3968 * 1.84), "Оффлайн использует лимит Вахты и Наследие один раз");
      for (let i = 0; i < 5; i++) recordFoundArtifact("echo", built);
      built.achievements.add("prestige-first");
      console.assert(recordFoundArtifact("echo", built).coins === 920, "Наследие усиливает и выплату за дубликат");
      creditCoins(CONFIG.prestige.coinThreshold, built); awardAchievements(built);
      const boostedStart = newPrestigeRun(built);
      awardAchievements(boostedStart);
      console.assert(boostedStart.coins === 7500 && boostedStart.depth === 11 && boostedStart.runStats.maxDepth === 11 && boostedStart.rock.hp === 2
        && newPrestigeRun({ ...built, workshop: { ...built.workshop, sharpPick: 0 } }).rock.hp === 6
        && boostedStart.runStats.coins === 0 && boostedStart.pendingAchievementCoins === 3100 && boostedStart.stats.coinsEarned === built.stats.coinsEarned
        && serializeSave(decodeSave(serializeSave(boostedStart)).data) === serializeSave(boostedStart)
        && !validateSave({ ...boostedStart, crystals: -1 }) && !validateSave({ ...boostedStart, workshop: { ...boostedStart.workshop, sharpPick: 6 } })
        && !validateSave({ ...boostedStart, runStats: { coins: 0, maxDepth: 2 } }), "Быстрый старт и спуск действуют только на новый забег; не создают заработок, пропуск древа или повторные выплаты");
      const oldFind = { ...polished, type: "star-iron", weight: 2000, cut: { ...polished.cut, quality: "chip", multiplier: 0.85 * 1.5 } };
      const oldWorkshop = { ...structuredClone(boostedStart), best: oldFind, workshop: { ...boostedStart.workshop, jewelerTaste: 5 }, museumRecords: { "star-iron": 2000 } };
      recordFoundStone(oldFind, oldWorkshop);
      const restoredWorkshop = decodeSave(serializeSave(oldWorkshop)).data;
      console.assert(restoredWorkshop?.best.weight === oldFind.weight && restoredWorkshop.best.cut.multiplier === oldFind.cut.multiplier
        && restoredWorkshop.museumRecords["star-iron"] === oldFind.weight, "Старые веса, музейные рекорды и огранка Мастерской сохраняются");
      console.assert(CONFIG.simulation.stepsPerSecond >= 20 && CONFIG.simulation.tapsPerSecond > 0, "Шаг прогона не превышает 0.05 с");
    }
