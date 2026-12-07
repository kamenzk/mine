    "use strict";

    function selfCheck() {
      console.assert([0, 1, 4, 5, 7].map(cascadeDelay).join() === "0,35,140,175,175", "Каскад по 35 мс не превышает 175 мс");
      console.assert(screens.length === 11 && ["--dur-fast", "--dur", "--dur-slow"].map(motionMs).join() === "140,240,420", "Нужна единая длительность переходов");
      const frames = [], recordFrame = value => frames.push(value);
      tweenNumber(0, 80, 200, recordFrame);
      renderNumbers(numberTweens.get(recordFrame).start + 100);
      setNumberTarget(100, recordFrame);
      const { from, start, ms } = numberTweens.get(recordFrame);
      renderNumbers(start + ms);
      console.assert(from === frames[0] && frames[frames.length - 1] === 100, "Прерванный счётчик продолжает с показанного числа и точно достигает цели");
      numberTweens.delete(recordFrame);
      const [shallow, lower] = DEPTH_PALETTES;
      console.assert(depthPalette(lower.from) === lower && depthPalette((shallow.from + lower.from) / 2).layer === mixColor(shallow.layer, lower.layer, .5), "Палитры глубины смешиваются между зонами");
      console.assert(new Set(CONFIG.minerals.map(mineral => mineral.id)).size === CONFIG.minerals.length, "Идентификаторы минералов должны быть уникальны");
      console.assert(mineralsByTier.every(pool => pool.length) && CONFIG.minerals.every((mineral, i, list) => mineral.rarity === rarityOrder[mineral.tier - 1]
        && (!i || mineral.tier > list[i - 1].tier || (mineral.tier === list[i - 1].tier && mineral.pricePerGram >= list[i - 1].pricePerGram))), "Минералы должны быть сгруппированы по тирам и отсортированы по цене");
      const english = LANG === "en";
      console.assert(formatNumber(1248) === (english ? "1,248" : "1\u00a0248") && formatNumber(1250000) === (english ? "1.25M" : "1,25M"), "Неверный формат монет");
      console.assert(formatWeight(0.4) === (english ? "0.4 g" : "0,4 г") && formatWeight(340) === (english ? "340 g" : "340 г")
        && formatWeight(12400) === (english ? "12.4 kg" : "12,4 кг"), "Неверный формат веса");
      console.assert(t("hud.depth", { depth: "04" }) === (english ? "DEPTH 04" : "ГЛУБИНА 04")
        && t("missing.key") === "missing.key" && mineLanguage("en-GB") === "en" && mineLanguage("ru-RU") === "ru" && !mineLanguage("tr"), "Язык, подстановка и fallback интерфейса");
      console.assert(stoneSize(0) === 18 && stoneSize(1e9) === 90 && stoneSize(340) > stoneSize(0.4), "Неверный размер камней");
      console.assert(treeIssues.length === 0 && checkSkillTree({ ...CONFIG.skills, expertise: { ...CONFIG.skills.expertise, requires: "core" } }).some(issue => issue.includes("межветочная ссылка: expertise → core"))
        && checkSkillTree({ ...CONFIG.skills, hammer: { ...CONFIG.skills.hammer, requires: "hammer" } }).length > 0, "Проверка древа должна находить межветочные ссылки и циклы");
      console.assert(CONFIG.branches.map(branch => branch.angle).join() === "-90,0,90,135,180,-45,-135", "Неверные оси семи веток");
      console.assert(Object.entries({ limonite: 0.24, pyrite: 0.32, "smoky-quartz": 0.45, quartz: 0.5,
        malachite: 6, amethyst: 9, azurite: 10, fluorite: 12, emerald: 29, kyanite: 34, topaz: 90, ruby: 110,
        meteorite: 2, rhodochrosite: 16, cryolite: 22, morganite: 320, sapphire: 400, "watermelon-tourmaline": 420, diamond: 600, alexandrite: 1300,
        "star-iron": 80, obsidian: 90, moonstone: 1500, "black-opal": 2200, "void-crystal": 20000
      }).every(([id, price]) => mineralsById[id]?.pricePerGram === price), "Неверные цены за грамм");
      console.assert(Object.entries(CONFIG.legacyBalance.v1.skills).every(([id, old]) => {
        const skill = CONFIG.skills[id], max = { sharpen: 5, steel: 10, heft: 6, sift: 7, maintenance: 7, accurateEye: 6, dutyFree: 6, appraiser: 6, shelves: 6, patron: 15 }[id];
        return skill && (id === "descent2" ? skill.base === 3500 : skill.base >= 2.4 * old.base) && Math.abs(skill.growth - old.growth - 0.25) < 1e-10 && (max === undefined || skill.max === max);
      }), "Неверные цены, рост или пределы уровней");
      console.assert([2.4, 10.1, 100, 100.1].map(roundUpPrice).join() === "3,11,100,110"
        && ["steel", "sift", "hammer", "vein"].map(id => skillCost(id, 0)).join() === "360,1200,44000,160000", "Цены покупок округляются вверх до двух значащих цифр");
      const skillBudget = newSaveState(); skillBudget.skills.sharpen = 1;
      const threeLevelsCost = 2060;
      skillBudget.coins = threeLevelsCost;
      const budgetBefore = serializeSave(skillBudget), affordable = affordableSkillPurchase("steel", skillBudget);
      console.assert(affordable.levels === 3 && affordable.cost === threeLevelsCost && serializeSave(skillBudget) === budgetBefore, "МАКС показывает ровно три доступных уровня, не изменяя сейв");
      console.assert(affordableSkillPurchase("steel", { ...skillBudget, coins: threeLevelsCost - 1 }).levels === 2
        && affordableSkillPurchase("steel", { ...skillBudget, coins: skillCost("steel", 0) }).levels === 1, "Каждая цена округляется отдельно; один доступный уровень не требует кнопки МАКС");
      const steelBonus = CONFIG.skills.steel.effects.sale;
      console.assert(skillEffectAt("steel", 1, skillBudget) === "+15%" && skillEffectAt("steel", 2, skillBudget) === "+30%" && skillEffectAt("heft", 1, skillBudget) === "5%"
        && skillEffectAt("appraiser", 2, skillBudget) === "+1%" && skillEffectAt("patron", CONFIG.skills.patron.max, skillBudget) === "×2" && serializeSave(skillBudget) === budgetBefore, "Превью эффектов использует recomputeStats, не меняет уровни и работает при пустом музее");
      const singlePurchase = purchaseSkillLevels("steel", false, skillBudget);
      console.assert(singlePurchase.levels === 1 && singlePurchase.cost === skillCost("steel", 0) && skillBudget.skills.steel === 1 && skillBudget.coins === threeLevelsCost - singlePurchase.cost, "Основная кнопка покупает только один уровень");
      skillBudget.skills.steel = 0; skillBudget.coins = threeLevelsCost;
      const bulkPurchase = purchaseSkillLevels("steel", true, skillBudget);
      console.assert(bulkPurchase.levels === 3 && bulkPurchase.cost === threeLevelsCost && skillBudget.skills.steel === 3 && skillBudget.coins === 0, "МАКС покупает ровно показанные уровни без отрицательных монет");
      skillBudget.coins = 100000; skillBudget.skills.sharpen = 0; skillBudget.skills.steel = 0;
      const lockedBefore = serializeSave(skillBudget);
      console.assert(purchaseSkillLevels("steel", true, skillBudget) === null && serializeSave(skillBudget) === lockedBefore, "Заблокированный навык не покупается даже оптом");
      skillBudget.skills.sharpen = 1; skillBudget.skills.steel = CONFIG.skills.steel.max;
      console.assert(purchaseSkillLevels("steel", true, skillBudget) === null && skillBudget.coins === 100000, "Максимальный навык нельзя купить повторно");
      console.assert(Object.keys(SKILL_DETAILS).length === Object.keys(CONFIG.skills).length && Object.entries(CONFIG.skills).every(([id, config]) =>
        typeof SKILL_DETAILS[id]?.format === "function" && Array.from({ length: config.max + 1 }, (_, level) => skillEffectAt(id, level, skillBudget)).every(text => typeof text === "string" && text.length > 0 && !text.includes("NaN"))), "У каждого узла есть форматирование всех уровней");
      const bounded = constrainTreeView({ x: 10000, y: -10000, s: 0.1 }, { width: 375, height: 600 });
      console.assert(Math.abs(bounded.x - 76) < 1e-10 && bounded.y === 0 && bounded.s === 0.55 && constrainTreeView({ x: 0, y: 0, s: 9 }).s === 2.4, "Зум ограничен 0.55–2.4, панорамирование открывает всё полотно");
      for (let level = 0; level <= CONFIG.skills.sift.max; level++) {
        const state = newSaveState();
        state.skills.sift = level;
        const chances = Object.values(recomputeStats(state).chances);
        console.assert(chances.every(chance => chance >= 0 && chance <= 1) && Math.abs(chances.reduce((a, b) => a + b, 0) - 1) < 1e-10, "Сумма шансов должна быть 100%");
        console.assert(1 - chances[0] <= 0.35 + 1e-10, "Удача не должна давать больше 35% rare+");
      }
      const base = recomputeStats(newSaveState());
      console.assert(!base.cuttingUnlocked && !base.cutRetryUnlocked && base.cutFeeRate === 0.1 && base.cutZoneWidth === 0.16 && base.cutIdealHalfWidth === 0.04 && base.cutPassSeconds === 1.1, "Огранка должна быть закрыта без стола");
      console.assert(cutMarkerAt(0, base) === 0 && cutMarkerAt(0.55, base) === 0.5 && cutMarkerAt(1.1, base) === 1 && cutMarkerAt(2.2, base) === 0, "Маркер должен ходить туда-сюда за 1.1 секунды");
      console.assert([0.5, 0.46, 0.459, 0.42, 0.419, 0.3, 0.299, 1].map(position => cutOutcome(position, base).quality).join() === "perfect,perfect,good,good,rough,rough,chip,chip", "Неверные границы качества огранки");
      const jeweler = newSaveState();
      Object.keys(CONFIG.skills).filter(id => CONFIG.skills[id].branch === "jeweler").forEach(id => { jeweler.skills[id] = CONFIG.skills[id].max; });
      const jewelerStats = recomputeStats(jeweler);
      console.assert(jewelerStats.cuttingUnlocked && jewelerStats.cutRetryUnlocked && Math.abs(jewelerStats.cutZoneWidth - 0.28) < 1e-10 && Math.abs(jewelerStats.cutIdealHalfWidth - 0.076) < 1e-10
        && jewelerStats.cutPassSeconds > base.cutPassSeconds && Math.abs(jewelerStats.cutFeeRate - 0.04) < 1e-10 && Math.abs(jewelerStats.cutMultipliers.perfect - 3.1) < 1e-10
        && Math.abs(jewelerStats.cutMultipliers.good - 2) < 1e-10 && jewelerStats.cutMultipliers.chip === 0.7, "Неверные эффекты ветки ювелира");
      console.assert(Math.abs(cutMarkerAt(0.55, jewelerStats, CONFIG.cutting.raritySpeed.epic) - 0.5 * 1.3 / 1.54) < 1e-10, "Скорость редкости и замедление Точного глаза работают вместе");
      for (let level = 0; level <= CONFIG.skills.dutyFree.max; level++) {
        const current = recomputeStats({ ...jeweler, skills: { ...jeweler.skills, accurateEye: level, dutyFree: level } });
        console.assert(Math.abs(current.cutFeeRate - (0.1 - level * 0.01)) < 1e-10 && Math.abs(current.cutZoneWidth - (0.16 + level * 0.02)) < 1e-10
          && Math.abs(current.cutIdealHalfWidth - (0.04 + level * 0.006)) < 1e-10 && Math.abs(current.cutPassSeconds - 1.1 * (1 + level * 0.09)) < 1e-10, "Каждый уровень глаза и пошлины должен линейно влиять на огранку");
      }
      const polished = { type: "obsidian", weight: 65, seed: 4, cut: { phase: "result", basePrice: 1240, quality: "perfect", multiplier: 3.2, retryUsed: false, position: 0.5 } };
      console.assert(stonePrice(polished, 99, 0) === 3968 && cutFee(polished, base) === 124 && cutFee(polished, jewelerStats) === 50, "Огранка и повторная пошлина считаются от исходной цены, без повторного бонуса витрины");
      console.assert(validCut({ ...polished.cut, multiplier: 3.08 }) && validCut({ ...polished.cut, quality: "good", multiplier: 2.04 }), "Сохранённая огранка сохраняет прежние множители");
      console.assert(cutFee({ type: "limonite", weight: 30, seed: 1 }, base) === 1 && copyStone(polished).cut !== polished.cut && JSON.stringify(copyStone(polished)) === JSON.stringify(polished), "Округление пошлины и копирование огранённого камня должны сохраняться");
      console.assert(base.cutMultipliers.perfect > base.cutMultipliers.good && base.cutMultipliers.good > base.cutMultipliers.rough && base.cutMultipliers.rough > base.cutMultipliers.chip, "Качество должно явно улучшать цену");
      jeweler.showcase = [copyStone(polished)]; jeweler.cuts = 34; jeweler.perfectCuts = 7;
      jeweler.stats.cuts = jeweler.cuts; jeweler.stats.perfectCuts = jeweler.perfectCuts;
      console.assert(serializeSave(validateSave(JSON.parse(serializeSave(jeweler)))) === serializeSave(jeweler), "Скиллы, огранённая витрина и статистика должны сохраняться");
      const paidCut = { ...jeweler, rock: { ...jeweler.rock, hp: 0, crackStage: 3 }, finds: { stones: [{ ...polished, cut: { phase: "cutting", basePrice: 1240, quality: null, multiplier: 1, retryUsed: true, position: null } }], index: 0 } };
      console.assert(serializeSave(validateSave(paidCut)) === serializeSave(paidCut) && validateSave({ ...jeweler, perfectCuts: 35 }) === null
        && validateSave({ ...jeweler, cuts: -1 }) === null && !validStone({ ...polished, cut: { ...polished.cut, multiplier: Infinity } }), "Оплаченная попытка сохраняется; повреждённые огранки и счётчики отклоняются");
      console.assert(JSON.stringify(base.chances) === JSON.stringify({ common: 0.89, rare: 0.09, epic: 0.018, legendary: 0.002, mythic: 0 }), "Неверные базовые шансы");
      const collector = newSaveState(); collector.coins = 1234;
      const quartz = { type: "quartz", weight: 38, seed: 1 };
      console.assert(!base.museumUnlocked && base.museumBonus === 0 && base.showcaseSlots === 3 && !donateToMuseum(quartz, collector) && collector.museum.length === 0, "Без каталога сдача должна быть закрыта");
      collector.skills.mineralCatalog = 1;
      const milestoneCounts = CONFIG.museumMilestones.map(milestone => milestone.count).join();
      CONFIG.minerals.forEach((mineral, index) => {
        const stone = { type: mineral.id, weight: mineral.minW, seed: index }, donation = donateToMuseum(stone, collector), current = recomputeStats(collector);
        const expectedMilestone = CONFIG.museumMilestones.find(milestone => milestone.count === index + 1);
        console.assert(donation && donation.refund === 0 && collector.coins === 1234 && collector.museum.length === index + 1 && !donateToMuseum(stone, collector), "Сдача бесплатна, не продаёт камень и не принимает дубликаты");
        console.assert(donation.milestones.length === (expectedMilestone ? 1 : 0) && current.showcaseSlots === 3 + (index >= 2 ? 1 : 0) + (index >= 5 ? 1 : 0), "Музейные вехи должны выдаваться ровно один раз");
      });
      console.assert(collector.museumMilestones.join() === milestoneCounts && Math.abs(recomputeStats(collector).saleMultiplier - 1.065 * 1.02) < 1e-10, "Бонус полной коллекции ограничен до применения вехи ×1.02");
      recordMuseumWeight({ type: "limonite", weight: 80 }, collector); recordMuseumWeight({ type: "limonite", weight: 30 }, collector);
      console.assert(collector.museumRecords.limonite === 80 && collector.museum.length === CONFIG.minerals.length, "Более крупный образец обновляет рекорд без повторной сдачи");
      const museum = collector.museum.slice(0, 1), museumBase = exhibitBonus(museum, 0, 0);
      for (let level = 0; level <= CONFIG.skills.appraiser.max; level++) {
        for (let patron = 0; patron <= CONFIG.skills.patron.max; patron++) {
          const current = recomputeStats({ ...collector, museum, skills: { ...collector.skills, appraiser: level, patron } });
          console.assert(Math.abs(current.museumBonus - Math.min(0.065, (museumBase + 0.005 * museum.length * level) * (1 + CONFIG.skills.patron.effects.museumBoost * patron))) < 1e-10, "Оценщик усиливает каждый тип, Меценат умножает проценты в пределах лимита музея");
        }
      }
      const restorer = newSaveState(); restorer.coins = 100;
      Object.assign(restorer.skills, { mineralCatalog: 1, appraiser: 1, shelves: 1, restorer: 1 });
      const rawRefund = donateToMuseum(quartz, restorer), cutRefund = donateToMuseum(polished, restorer), afterRefund = restorer.coins;
      console.assert(rawRefund.refund === Math.round(stonePrice(quartz, 1) * 0.5) && cutRefund.refund === 1984 && afterRefund === 100 + rawRefund.refund + cutRefund.refund
        && !donateToMuseum(polished, restorer) && restorer.coins === afterRefund, "Реставратор платит половину сырой или огранённой цены один раз");
      console.assert(canBuySkill("patron", { ...restorer, coins: skillCost("patron", 0) }) && canBuySkill("restorer", { ...restorer, coins: skillCost("restorer", 0), skills: { ...restorer.skills, restorer: 0, patron: 1 } }), "Оба узла вилки коллекционера покупаются независимо");
      restorer.skills.patron = 1;
      console.assert(donateToMuseum({ type: "amethyst", weight: 8, seed: 2 }, restorer).refund === 0 && restorer.coins === afterRefund, "Меценат должен отключать выплату Реставратора");
      Object.assign(collector.skills, { appraiser: 3, shelves: 3, restorer: 1, patron: 2 });
      collector.showcase = CONFIG.minerals.slice(0, 8).map((mineral, index) => ({ type: mineral.id, weight: mineral.minW, seed: index }));
      const savedCollector = serializeSave(collector), restoredCollector = validateSave(JSON.parse(savedCollector));
      console.assert(recomputeStats(collector).showcaseSlots === 8 && serializeSave(restoredCollector) === savedCollector && serializeSave(validateSave(restoredCollector)) === savedCollector, "Восемь слотов, коллекция, рекорды, вехи и уровни должны сохраняться без повторных наград");
      console.assert(validateSave({ ...collector, museumMilestones: undefined }).museumMilestones.join() === milestoneCounts && validateSave({ ...collector, museumMilestones: [3, 3] }) === null
        && validateSave({ ...collector, museum: ["quartz", "quartz"] }) === null && validateSave({ ...collector, museum: ["__proto__"] }) === null && validateSave({ ...collector, museumRecords: { quartz: Infinity } }) === null
        && validateSave({ ...collector, showcase: [...collector.showcase, { type: "meteorite", weight: 180, seed: 9 }] }) === null, "Повреждённые коллекции, рекорды, награды и лишние слоты отклоняются");
      const priced = newSaveState(); Object.assign(priced.skills, { sharpen: 1, steel: 1, descent1: 1, mineralCatalog: 1 });
      priced.showcase = [{ type: "obsidian", weight: 65, seed: 4 }]; priced.museum = ["amethyst"];
      const priceStats = recomputeStats(priced), expectedMultiplier = (1 + steelBonus) * 1.2 * 1.2 * 1.05;
      console.assert(Math.abs(priceStats.saleMultiplier - expectedMultiplier) < 1e-10 && stonePrice(priced.showcase[0], priceStats.saleMultiplier) === Math.round(65 * mineralsById.obsidian.pricePerGram * expectedMultiplier)
        && stonePrice(polished, priceStats.saleMultiplier, priceStats.achievementBonus) === 3968, "Сталь, глубина, витрина и музей применяются один раз; огранка не умножает зафиксированную базу повторно");
      console.assert(rollRarity(base.chances, 0.889) === "common" && rollRarity(base.chances, 0.891) === "rare" && rollRarity(base.chances, 0.981) === "epic" && rollRarity(base.chances, 0.999) === "legendary", "Неверный ролл редкости");
      const rock = freshRock(base.maxHits), stages = [];
      for (let hit = 1; hit <= 3; hit++) {
        const broken = applyRockDamage(rock, 1, base.maxHits);
        stages.push(rock.crackStage);
        console.assert(rock.hp === 3 - hit && broken === (hit === 3), "Стартовая порода раскалывается после трёх ударов");
      }
      console.assert(stages.join() === "0,3,3", "Трещины должны нарастать и сохраняться");
      for (let tier = 1; tier <= geologyTiers; tier++) {
        const state = newSaveState();
        state.depth = 15;
        state.skills.guide = tier >= 2 ? 1 : 0;
        state.skills.sift = state.skills.expertise = tier >= 3 ? 1 : 0;
        state.skills.vein = tier === 4 ? 1 : 0;
        const current = recomputeStats(state);
        [0.5, 0.94, 0.994, 0.9995].forEach((roll, index) => {
          const pool = mineralsByTier[Math.min(index + 1, tier) - 1];
          pool.forEach((mineral, i) => {
            const values = [roll, (i + 0.5) / pool.length, 0.5, 0.4];
            const stone = generateStone(current, () => values.shift());
            console.assert(validStone(stone) && stone.type === mineral.id, "Все камни открытого тира выпадают, закрытый тир не выпадает");
          });
        });
      }
      CONFIG.minerals.forEach(mineral => {
        console.assert(mineral.minW > 0 && mineral.maxW > mineral.minW && mineral.pricePerGram > 0, "Неверная таблица минералов");
        console.assert(weightAt(mineral, 0) === mineral.minW && Math.abs(weightAt(mineral, 1) - mineral.maxW) < 1e-10, "Неверный диапазон веса");
        const a = makeOutline(mineral, 90, seededRandom(12345));
        const b = makeOutline(mineral, 90, seededRandom(12345));
        const c = makeOutline(mineral, 90, seededRandom(54321));
        console.assert(JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(a) !== JSON.stringify(c), "Форма должна зависеть только от сида");
        console.assert(a.every(point => point.x >= 25 && point.x <= 115 && point.y >= 20 && point.y <= 110), "Камень не помещается в рендер");
      });
      const asV3 = ({ crystals, prestigeCount, workshop, runStats, runBreaks, pendingAchievementCoins, legacyEconomyBonus, museumCarry, ...state }) => ({ ...state, version: 3 });
      const sample = newSaveState();
      sample.coins = 1248;
      sample.rock.hp = 2; sample.depthBreaks = sample.runBreaks = sample.totalBreaks = sample.zaboiBreaks.soft = 7;
      sample.stats.breaks = sample.totalBreaks;
      sample.showcase = [{ type: "limonite", weight: 30, seed: 1 }, { type: "amethyst", weight: 8, seed: 2 }, { type: "diamond", weight: 0.4, seed: 3 }];
      sample.best = { type: "obsidian", weight: 65, seed: 4 };
      console.assert(serializeSave(validateSave(JSON.parse(serializeSave(sample)))) === serializeSave(sample), "Сейв должен восстанавливаться без потерь");
      const audioSave = serializeSave({ ...sample, audio: { enabled: false, volume: 0.37, music: false } });
      const oldAudio = validateSave({ ...sample, audio: undefined }), badAudio = validateSave({ ...sample, audio: { enabled: "false", volume: 2, music: false } });
      console.assert(serializeSave(decodeSave(audioSave).data) === audioSave && oldAudio.audio.enabled && oldAudio.audio.volume === 0.7 && oldAudio.audio.music
        && badAudio.coins === sample.coins && badAudio.audio.enabled && badAudio.audio.volume === 1 && !badAudio.audio.music, "Настройки звука сохраняются; старые и повреждённые настройки не сбрасывают прогресс");
      console.assert(sample.settings.lang === "auto" && validateSave({ ...sample, settings: undefined })?.settings.lang === "auto"
        && validateSave({ ...sample, settings: { lang: "de" } })?.settings.lang === "auto"
        && ["auto", "ru", "en"].every(lang => decodeSave(serializeSave({ ...sample, settings: { lang } })).data?.settings.lang === lang),
        "Язык сохраняется, старый сейв и неизвестный язык используют автоопределение");
      const oldFilter = validateSave({ ...sample, autoSellFilter: undefined }), partialFilter = validateSave({ ...sample, autoSellFilter: { epic: false, mythic: "false" } });
      console.assert(rarityOrder.every(id => oldFilter.autoSellFilter[id] && partialFilter.autoSellFilter[id] === (id !== "epic"))
        && serializeSave(decodeSave(serializeSave(partialFilter)).data) === serializeSave(partialFilter), "Отключённые редкости сохраняются, остальные разрешены по умолчанию");
      const beforeJeweler = JSON.parse(serializeSave(asV3(sample)));
      Object.keys(CONFIG.skills).filter(id => CONFIG.skills[id].branch === "jeweler").forEach(id => { delete beforeJeweler.skills[id]; });
      delete beforeJeweler.cuts; delete beforeJeweler.perfectCuts;
      delete beforeJeweler.stats; delete beforeJeweler.achievements; delete beforeJeweler.unseenAchievements;
      const beforeJewelerJSON = JSON.stringify(beforeJeweler), restoredJeweler = validateSave(beforeJeweler);
      console.assert(restoredJeweler && restoredJeweler.coins === sample.coins && restoredJeweler.rock.hp === sample.rock.hp && restoredJeweler.showcase.length === sample.showcase.length
        && restoredJeweler.skills.jewelerTable === 0 && restoredJeweler.skills.patientHand === 0 && restoredJeweler.cuts === 0 && restoredJeweler.perfectCuts === 0 && JSON.stringify(beforeJeweler) === beforeJewelerJSON, "Старый сейв v3 должен получить нулевую ветку ювелира без потери прогресса");
      const beforeCollector = JSON.parse(serializeSave(asV3(jeweler)));
      Object.keys(CONFIG.skills).filter(id => CONFIG.skills[id].branch === "collector").forEach(id => { delete beforeCollector.skills[id]; });
      delete beforeCollector.museum; delete beforeCollector.museumRecords; delete beforeCollector.museumMilestones;
      delete beforeCollector.stats; delete beforeCollector.achievements; delete beforeCollector.unseenAchievements;
      const beforeCollectorJSON = JSON.stringify(beforeCollector), migratedCollector = validateSave(beforeCollector);
      console.assert(migratedCollector && migratedCollector.coins === jeweler.coins && migratedCollector.cuts === 34 && migratedCollector.perfectCuts === 7 && migratedCollector.showcase[0].cut.multiplier === polished.cut.multiplier
        && migratedCollector.skills.mineralCatalog === 0 && migratedCollector.skills.patron === 0 && migratedCollector.museum.length === 0 && Object.keys(migratedCollector.museumRecords).length === 0
        && migratedCollector.museumMilestones.length === 0 && JSON.stringify(beforeCollector) === beforeCollectorJSON, "Старый сейв получает пустой музей, сохраняя монеты, скиллы, витрину и огранки");
      console.assert(Math.abs(recomputeStats(sample).showcaseBonus - 0.12) < 1e-10 && stonePrice(sample.best, recomputeStats(sample).saleMultiplier) > stonePrice(sample.best, 1), "Бонусы витрины должны суммироваться и влиять на цену");
      console.assert(validateSave({ ...sample, coins: -1 }) === null && validateSave({ ...sample, showcase: [{ type: "missing", weight: 1, seed: 1 }] }) === null && validateSave({ ...sample, showcase: [sample.showcase[0], sample.showcase[0]] }) === null, "Повреждённый сейв или дубликаты нельзя загружать");
      console.assert(validateSave({ ...sample, depth: 4 }) === null && validateSave({ ...sample, rock: { ...sample.rock, hp: 5 } }) === null, "Нельзя загружать закрытую глубину или неверную прочность");
      const pending = { ...sample, rock: { ...sample.rock, hp: 0, crackStage: 3 }, finds: { stones: [sample.best, sample.best], index: 1 } };
      console.assert(serializeSave(validateSave(pending)) === serializeSave(pending) && validateSave({ ...pending, finds: { stones: [], index: 0 } }) === null, "Очередь находок должна сохраняться без потерь");
      console.assert(serializeSave(decodeSave(serializeSave(pending, 2)).data) === serializeSave(pending)
        && decodeSave("{").error && decodeSave('{"version":999}').error && decodeSave('{"version":3,"coins":84}').error,
        "Импорт восстанавливает полный экспорт и отклоняет битый JSON, чужие данные и неизвестную версию");
      const heavyRolls = [0.5, 0, 1, 0.4, 0];
      const heavy = generateStone({ ...base, heavyChance: 0.2 }, () => heavyRolls.shift());
      console.assert(validStone(heavy) && heavy.weight === mineralsById[heavy.type].maxW * 1.25, "Увеличенный вес должен сохраняться");
      const all = newSaveState();
      all.coins = 100000;
      console.assert(!canBuySkill("steel", all) && canBuySkill("sharpen", all), "Следующий узел требует предыдущий");
      Object.keys(CONFIG.skills).forEach(id => { all.skills[id] = CONFIG.skills[id].max; });
      all.depth = 15;
      const maxed = recomputeStats(all);
      const maxDouble = CONFIG.skills.heft.effects.double * 6, maxDrillSpeed = CONFIG.skills.maintenance.effects.drillSpeed * 7;
      const masterDamage = CONFIG.skills.master.effects.damage * CONFIG.skills.master.max, masterSale = CONFIG.skills.master.effects.sale * CONFIG.skills.master.max;
      const foremanSpeed = CONFIG.skills.foreman.effects.drillSpeed * CONFIG.skills.foreman.max;
      console.assert(maxed.damage === 10 + masterDamage && maxed.doubleChance === maxDouble && maxed.heavyChance === 0.16 && maxed.maxHits === 7 && maxed.maxDepth === 30 && maxed.unlockedTier === 4 && maxed.drillCount === 2 && maxed.autoSellUnlocked
        && Math.abs(maxed.drillPeriod - 3 / (1 + maxDrillSpeed + foremanSpeed)) < 1e-10 && Math.abs(maxed.saleMultiplier - (1.3 + masterSale + steelBonus * 10) * 4.68) < 1e-10, "Неверные эффекты скиллов");
      for (const [depth, tier] of [[1, 1], [2, 1], [3, 2], [7, 2], [8, 3], [14, 3], [15, 4]]) {
        const current = recomputeStats({ ...all, depth });
        console.assert(mineralsById[generateStone(current, () => 0.9999).type].tier === tier
          && mineralsById[generateStone(current, () => 0, 3).type].tier === Math.min(tier, 3), "Глубина ограничивает и ролл, и гарантию эпика");
      }
      console.assert(zaboiIds.map(zaboi => recomputeStats({ ...all, depth: 1, zaboi }).maxHits).join() === "3,9,15"
        && zaboiIds.map(zaboi => recomputeStats({ ...all, depth: 30, zaboi }).maxHits).join() === "11,17,23", "Прочность всех забоев растёт с глубиной до +8");
      console.assert(canBuySkill("hammer", { ...all, skills: { ...all.skills, hammer: 0 } }) && canBuySkill("precision", { ...all, skills: { ...all.skills, precision: 0 } }), "Оба варианта вилки можно купить");
      all.rock = freshRock(maxed.maxHits); all.autoSell = true;
      all.epicBreaks = 119; all.veinBreaks = 24;
      const guarantee = recordBreak(all), guaranteedDrops = makeDrops(guarantee, maxed, seededRandom(412));
      console.assert(guarantee.epic && guarantee.vein && all.epicBreaks === 0 && all.veinBreaks === 0 && guaranteedDrops.length === 3 && mineralsById[guaranteedDrops[0].type].tier === 3, "Гарантия эпика и жила должны срабатывать точно по счётчикам");
      console.assert(makeDrops({ epic: false, vein: false }, { ...base, doubleChance: 1 }, seededRandom(15)).length === 2 && !!validateSave(all), "Двойная находка и полный сейв должны работать");
      console.assert(new Set(Array.from({ length: 30 }, (_, i) => depthPalette(i + 1).from)).size === 5 && depthPalette(30) === depthPalette(21), "Нужно пять визуальных зон до глубины 30");
      const descent = newSaveState();
      for (let i = 0; i < 11; i++) recordBreak(descent);
      console.assert(descent.depth === 1 && descent.depthBreaks === 11, "Спуск не должен происходить раньше 12 расколов");
      recordBreak(descent);
      console.assert(descent.depth === 2 && descent.depthBreaks === 0 && recomputeStats(descent).maxHits === 3 && recomputeStats(descent).saleMultiplier === 1.12, "Первый спуск открыт без покупки и даёт глубинный множитель");
      for (let i = 0; i < 40; i++) recordBreak(descent);
      console.assert(descent.depth === 3 && descent.depthBreaks === 12, "Глубина не должна выйти за открытый потолок");
      descent.skills.descent1 = 1; recordBreak(descent);
      console.assert(descent.depth === 4 && recomputeStats(descent).maxHits === 4 && Math.abs(recomputeStats(descent).saleMultiplier - 1.56) < 1e-10, "Спуск I открывает диапазон 4–6, прочность и цена растут");
      const deep = newSaveState();
      Object.assign(deep, { depth: 14, depthBreaks: 11, totalBreaks: 167, epicBreaks: 119, coins: 96000 });
      Object.assign(deep.skills, { hardSeam: 1, crystalFace: 1, descent1: 1, descent2: 1, descent3: 1, core: 1 });
      deep.zaboiBreaks.soft = deep.totalBreaks;
      for (const [id, hits, weight, odds] of [["hard", 13, 1.15, [0.83, 0.135, 0.031, 0.004, 0]], ["crystal", 19, 1.3, [0.541, 0.37, 0.078, 0.011, 0]]]) {
        deep.zaboi = id;
        const current = recomputeStats(deep), stone = generateStone(current, () => 0.9999);
        console.assert(current.maxHits === hits && current.weightMultiplier === weight && validStone(stone) && stone.zaboi === id && mineralsById[stone.type].tier === 1
          && rarityOrder.every((rarity, index) => Math.abs(current.chances[rarity] - odds[index]) < 1e-10), "Забой меняет прочность, вес и шансы; закрытые тиры не выпадают");
      }
      Object.assign(deep.skills, { guide: 1, sift: 1, expertise: 1, vein: 1 });
      const enteredCore = recordBreak(deep), atCore = recomputeStats(deep), mythicRoll = 0.9998;
      console.assert(deep.depth === 15 && deep.depthBreaks === 0 && deep.veinBreaks === 1 && enteredCore.descended && enteredCore.epic
        && atCore.veinEvery === 25 && mineralsById[makeDrops(enteredCore, atCore, () => mythicRoll)[0].type].tier === 4, "На входе в Ядро открываются легендарные камни и начинается счётчик жилы");
      const beforeMythic = recomputeStats({ ...deep, depth: 19 }), atMythic = recomputeStats({ ...deep, depth: 20 });
      console.assert(beforeMythic.chances.mythic === 0 && atMythic.chances.mythic === 0.0002
        && Math.abs(beforeMythic.chances.common - atMythic.chances.common - 0.0002) < 1e-10
        && rollRarity(beforeMythic.chances, mythicRoll) === "legendary" && rollRarity(atMythic.chances, mythicRoll - 1e-9) === "legendary"
        && generateStone({ ...atMythic, unlockedTier: 1 }, () => mythicRoll, 3).type === "void-crystal"
        && ["soft", "hard"].every(zaboi => recomputeStats({ ...deep, depth: 20, zaboi }).chances.mythic === 0), "Миф с шансом 0,02% выпадает только в кристальном забое с глубины 20, независимо от геологии и гарантии эпика");
      deep.depthBreaks = 308; deep.veinBreaks = 23;
      const lastCoreBreak = recordBreak(deep), firstDeepBreak = recordBreak(deep);
      console.assert(!lastCoreBreak.descended && !lastCoreBreak.vein && firstDeepBreak.descended && firstDeepBreak.vein
        && deep.depth === 16 && deep.depthBreaks === 0 && deep.veinBreaks === 5 && recomputeStats(deep).veinEvery === 20, "На входе на глубину 16 интервал жилы сокращается до 20, остаток не пропадает");
      deep.depth = 20; deep.depthBreaks = 309;
      console.assert(!recordBreak(deep).descended && deep.depth === 20 && deep.depthBreaks === 310 && recomputeStats(deep).depthBonus === 2, "Ядро ограничено глубиной 20 и бонусом +200%");
      const abyssPurchase = purchaseSkillLevels("abyss", false, deep);
      console.assert(abyssPurchase?.cost === 96000 && deep.coins === 0 && recomputeStats(deep).depthBonus === 2 && recordBreak(deep).descended && deep.depth === 21
        && recomputeStats(deep).depthBonus === 3.2, "Бездна стоит 96 000 и даёт +320% с глубины 21, не раньше");
      const atAbyss = recomputeStats(deep);
      for (let i = 0; i < 9 * 310; i++) recordBreak(deep, atAbyss);
      console.assert(deep.depth === 30 && deep.depthBreaks === 0, "До глубины 30 на каждый спуск нужно 310 расколов");
      for (let i = 0; i < 311; i++) recordBreak(deep, atAbyss);
      console.assert(deep.depth === 30 && deep.depthBreaks === 310, "Бездна не спускается ниже глубины 30");
      const oldStone = { type: "obsidian", weight: 30, seed: 42 };
      const old = validateSave({ version: 1, coins: 100, upgrades: { pickaxe: 4, luck: 1, backpack: 0, drill: 6 }, inventory: [oldStone], best: oldStone });
      console.assert(old && old.version === SAVE_VERSION && old.skills.sharpen === 3 && old.skills.drill === 1 && old.coins > 100 && !("inventory" in old) && JSON.stringify(old.best) === JSON.stringify(oldStone), "Миграция v1 должна продавать остатки и компенсировать лишние уровни");
      const previous = { version: 2, coins: 27, skills: { sharpen: 2, steel: 1, heft: 0, guide: 2, expertise: 1, vein: 0, descent1: 1, descent2: 1, descent3: 1, backpack: 2, drill: 3 }, depth: 7, depthBreaks: 8, rock: { hp: 10, seed: 2831555716, crackStage: 1 }, inventory: [oldStone], best: oldStone };
      const untouched = JSON.stringify(previous), migrated = validateSave(previous);
      console.assert(migrated && migrated.depth === 7 && migrated.depthBreaks === 8 && migrated.rock.hp === 3 && migrated.rock.seed === previous.rock.seed && migrated.skills.sift === 1 && migrated.skills.sharpen === 2 && migrated.coins > previous.coins && JSON.stringify(previous) === untouched && serializeSave(validateSave(migrated)) === serializeSave(migrated), "Миграция v2 сохраняет долю прочности и прогресс, не повторяя продажу");
      const legacyTools = validateSave({ ...previous, depth: 1, rock: { hp: 6, seed: 123 }, skills: { steel: 1, hammer: 2 } });
      console.assert(legacyTools?.coins === 27 + Math.round(30 * 250 * (1 + 0.25 + 0.4)), "Старый инвентарь продаётся один раз по прежней цене, бонусы стали и молота складываются");
      const emptyAchievements = newSaveState();
      console.assert(Object.keys(achievementsById).length === CONFIG.achievements.length && CONFIG.achievementCategories.length === 6
        && CONFIG.achievementCategories.map(category => achievementsByCategory[category.id].length).join() === "4,14,4,4,4,5"
        && CONFIG.achievements.filter(achievement => achievement.hidden).length === 9
        && CONFIG.achievements.every(achievement => !achievement.check(emptyAchievements.stats, 0) && achievement.progress(emptyAchievements.stats, 0)[1] > 0
          && Number.isSafeInteger(achievement.reward) && achievement.reward > 0), "Нужны уникальные достижения в шести категориях, девять из них скрытые");
      recordBreak(emptyAchievements);
      const firstReward = awardAchievements(emptyAchievements);
      console.assert(firstReward.unlocked.length === 1 && firstReward.unlocked[0].id === "first-break" && emptyAchievements.coins === 50
        && emptyAchievements.stats.breaks === 1 && emptyAchievements.stats.coinsEarned === 50 && emptyAchievements.unseenAchievements
        && awardAchievements(emptyAchievements).unlocked.length === 0 && emptyAchievements.coins === 50, "Первый раскол сразу даёт 50 монет, повторная проверка не платит снова");
      emptyAchievements.coins -= 40; creditCoins(950, emptyAchievements);
      const incomeReward = awardAchievements(emptyAchievements);
      console.assert(incomeReward.unlocked.length === 1 && incomeReward.unlocked[0].id === "coins-1000" && emptyAchievements.coins === 1160
        && emptyAchievements.stats.coinsEarned === 1200, "Расходы не уменьшают доход; продажи и награды проходят через одну точку начисления");
      const foundStats = newSaveState();
      recordFoundStone({ type: "amethyst", weight: 8, seed: 1 }, foundStats); recordFoundStone({ type: "amethyst", weight: 10, seed: 2 }, foundStats);
      recordFoundStone({ type: "meteorite", weight: 450, seed: 3 }, foundStats);
      const foundBefore = serializeSave(foundStats.stats);
      recordMuseumWeight({ type: "amethyst", weight: 10 }, foundStats);
      console.assert(foundStats.stats.byRarity.rare === 2 && foundStats.stats.byRarity.epic === 1 && foundStats.stats.foundTypes.size === 2
        && foundStats.stats.bestWeight === 450 && serializeSave(foundStats.stats) === foundBefore && !achievementsById["weight-5000"].check(foundStats.stats), "Находки считаются по камням, типы — по Set; обновление музейного рекорда не повторяет находку");
      console.assert(!achievementsById["weight-5000"].check({ ...foundStats.stats, bestWeight: 3999.9 })
        && achievementsById["weight-5000"].check({ ...foundStats.stats, bestWeight: 4000 })
        && !achievementsById["first-legendary"].check(foundStats.stats) && achievementsById["first-legendary"].check({ ...foundStats.stats, byRarity: { ...foundStats.stats.byRarity, legendary: 1 } }), "Скрытые находки используют точные пороги веса и редкости");
      const gems = achievementsById.gemstones, gemFinds = { foundTypes: new Set(["amethyst", "smoky-quartz", "azurite", "malachite", "fluorite"]) };
      console.assert(!gems.check(gemFinds) && gems.progress(gemFinds).join() === "4,5", "Старые минералы не идут в зачёт «Самоцветов»");
      gemFinds.foundTypes.add("moonstone");
      console.assert(gems.check(gemFinds) && achievementsById["find-moonstone"].check(gemFinds)
        && !achievementsById["find-black-opal"].check(gemFinds), "Пятый новый минерал закрывает «Самоцветы», скрытые награды проверяют конкретные находки");
      console.assert(descent.stats.breaks === descent.totalBreaks && descent.stats.maxDepth === 4 && restorer.stats.museumCount === 3
        && restorer.stats.coinsEarned === rawRefund.refund + cutRefund.refund, "Счётчики расколов, достигнутой глубины, сдач и выплат обновляются в существующих событиях");
      const categoryRewards = newSaveState(); categoryRewards.stats.breaks = categoryRewards.runBreaks = categoryRewards.totalBreaks = categoryRewards.zaboiBreaks.soft = 1000;
      awardAchievements(categoryRewards);
      console.assert(categoryRewards.achievements.size === 3 && recomputeStats(categoryRewards).achievementBonus === 0, "Незавершённая категория не даёт бонуса");
      categoryRewards.stats.breaks = categoryRewards.runBreaks = categoryRewards.totalBreaks = categoryRewards.zaboiBreaks.soft = 10000;
      const closedMining = awardAchievements(categoryRewards), categoryPrice = recomputeStats(categoryRewards);
      console.assert(closedMining.categories.length === 1 && closedMining.categories[0].id === "mining" && categoryPrice.achievementBonus === 0.02 && categoryPrice.saleMultiplier === 1.02
        && skillEffectAt("steel", 1, categoryRewards) === effectPercent(steelBonus, true) && awardAchievements(categoryRewards).categories.length === 0, "Категория даёт ровно +2%, не искажает описание стали и не закрывается повторно");
      recordFoundStone({ type: "amethyst", weight: 8, seed: 8 }, categoryRewards); awardAchievements(categoryRewards);
      const savedAchievements = serializeSave(categoryRewards), restoredAchievements = validateSave(JSON.parse(savedAchievements));
      console.assert(restoredAchievements && restoredAchievements.achievements instanceof Set && restoredAchievements.stats.foundTypes instanceof Set
        && serializeSave(restoredAchievements) === savedAchievements && recomputeStats(restoredAchievements).achievementBonus === 0.02
        && awardAchievements(restoredAchievements).unlocked.length === 0 && serializeSave(restoredAchievements) === savedAchievements, "Stats, оба Set, непросмотренное и бонус переживают сохранение без повторных выплат");
      const allAchievements = newSaveState(); allAchievements.prestigeCount = 5; allAchievements.runBreaks = 1;
      Object.assign(allAchievements.stats, { breaks: 10000, coinsEarned: 1000000, cuts: 100, perfectCuts: 100, maxDepth: 15, shelfFirst: true, museumCount: CONFIG.minerals.length, bestWeight: 4000,
        artifactsFound: 10, artifactCount: 6, maxArtifactLevel: 5 });
      allAchievements.stats.byRarity = Object.fromEntries(mineralsByTier.map((pool, i) => [rarityOrder[i], pool.length])); allAchievements.stats.foundTypes = new Set(CONFIG.minerals.map(mineral => mineral.id));
      const closedAll = awardAchievements(allAchievements), rewardTotal = CONFIG.achievements.reduce((sum, achievement) => sum + achievement.reward, 0);
      console.assert(closedAll.unlocked.length === CONFIG.achievements.length && closedAll.categories.length === 6 && allAchievements.coins === rewardTotal && allAchievements.stats.coinsEarned === 1000000 + rewardTotal
        && recomputeStats(allAchievements).achievementBonus === 0.1 && recomputeStats(allAchievements).saleMultiplier === 1.1, "Все награды выдаются автоматически, шесть категорий суммируются с ограничением +10%");
      console.assert(stonePrice(polished, 99, 0.02) === Math.round(3968 * 1.02)
        && stonePrice({ ...polished, cut: { ...polished.cut, baseAchievementBonus: 0.02 } }, 99, 0.02) === 3968
        && stonePrice({ ...polished, cut: { ...polished.cut, baseAchievementBonus: 0.02 } }, 99, 0.04) === Math.round(3968 * 1.04 / 1.02)
        && cutFee(polished, { ...base, achievementBonus: 0.02 }) === 124, "Бонус влияет и на старую огранку, не дублируется в новой базе и не меняет повторную пошлину");
      const cappedIncome = newSaveState(); cappedIncome.coins = cappedIncome.stats.coinsEarned = Number.MAX_SAFE_INTEGER - 5;
      creditCoins(10, cappedIncome);
      console.assert(cappedIncome.coins === Number.MAX_SAFE_INTEGER && cappedIncome.stats.coinsEarned === Number.MAX_SAFE_INTEGER, "Доход и кошелёк не выходят за безопасное целое");
      console.assert(validateSave({ ...categoryRewards, stats: { ...categoryRewards.stats, coinsEarned: -1 } }) === null
        && validateSave({ ...categoryRewards, stats: { ...categoryRewards.stats, bestWeight: Infinity } }) === null
        && validateSave({ ...categoryRewards, stats: { ...categoryRewards.stats, byRarity: { ...categoryRewards.stats.byRarity, rare: 0.5 } } }) === null
        && validateSave({ ...categoryRewards, stats: { ...categoryRewards.stats, foundTypes: ["__proto__"] } }) === null
        && validateSave({ ...categoryRewards, achievements: [...categoryRewards.achievements, "first-break"] }) === null
        && validateSave({ ...categoryRewards, achievements: ["missing"] }) === null
        && validateSave({ ...newSaveState(), achievements: ["first-break"] }) === null
        && validateSave({ ...categoryRewards, unseenAchievements: "true" }) === null
        && !validCut({ ...polished.cut, baseAchievementBonus: 0.12 }), "Повреждённые счётчики, Set, флаги и необоснованные достижения не принимаются");
      const oldProgress = newSaveState();
      Object.assign(oldProgress, { coins: 1234, depth: 3, depthBreaks: 12, totalBreaks: 80, cuts: 34, perfectCuts: 7, museum: ["quartz"], museumRecords: { quartz: 38, pyrite: 65 } });
      Object.assign(oldProgress.skills, { descent1: 1, mineralCatalog: 1 }); oldProgress.rock = freshRock(10);
      oldProgress.showcase = [{ type: "limonite", weight: 80, seed: 5 }]; oldProgress.best = copyStone(oldProgress.showcase[0]);
      const oldProgressRaw = JSON.parse(serializeSave(asV3(oldProgress)));
      delete oldProgressRaw.balanceVersion;
      delete oldProgressRaw.zaboiBreaks;
      delete oldProgressRaw.stats; delete oldProgressRaw.achievements; delete oldProgressRaw.unseenAchievements;
      const oldProgressBefore = JSON.stringify(oldProgressRaw), migratedFacts = validateSave(oldProgressRaw);
      console.assert(migratedFacts && migratedFacts.stats.breaks === 80 && migratedFacts.stats.cuts === 34 && migratedFacts.stats.perfectCuts === 7
        && migratedFacts.stats.maxDepth === 3 && migratedFacts.stats.shelfFirst && migratedFacts.stats.museumCount === 1 && migratedFacts.stats.bestWeight === 80
        && migratedFacts.stats.foundTypes.size === 3 && migratedFacts.stats.byRarity.common === 3 && migratedFacts.stats.coinsEarned === 3734
        && migratedFacts.achievements.size === 0 && JSON.stringify(oldProgressRaw) === oldProgressBefore, "Миграция восстанавливает известные факты, не считает копию лучшего дважды и не меняет старый объект");

      console.assert(CONFIG.artifactChance === 0.0012 && CONFIG.artifactGuarantee === 400 && CONFIG.artifactDuplicateCoins === 500
        && CONFIG.artifacts.length === 6 && Object.keys(artifactsById).length === 6 && CONFIG.artifacts.every(artifact => artifact.max === 5
          && typeof artifact.effect === "function" && Array.from({ length: 5 }, (_, index) => artifact.format(artifact.value(index + 1))).every(text => text && !text.includes("NaN"))), "Нужны шесть реликвий с пятью уровнями, шансом 0.12% и гарантией на 400 расколах");
      const dustMine = newSaveState(), { minDepth: dustDepth, breaksPerDust, costs: dustCosts } = CONFIG.artifactDust;
      dustMine.depth = dustDepth - 1; dustMine.depthBreaks = breaksForDepth(dustMine.depth) - 1;
      console.assert(dustDepth === 15 && breaksPerDust === 25 && dustCosts.join() === "3,6,10,15,20"
        && !recordDustBreaks(dustMine, 50) && recordBreak(dustMine, { ...recomputeStats(dustMine), maxDepth: dustDepth }).descended
        && dustMine.dustBreaks === 0 && dustMine.artifactDust === 0, "Расколы на 14, включая спуск на 15, не дают пыль");
      for (let i = 1; i < breaksPerDust; i++) recordBreak(dustMine);
      console.assert(dustMine.artifactDust === 0 && dustMine.dustBreaks === 24 && recordBreak(dustMine).dustEarned
        && dustMine.artifactDust === 1 && dustMine.dustBreaks === 0 && recordDustBreaks(dustMine, 54)
        && dustMine.artifactDust === 3 && dustMine.dustBreaks === 4, "25-й раскол даёт пыль; оффлайн начисляет весь пакет и сохраняет остаток");

      const dustBuyer = newSaveState(); dustBuyer.artifactDust = 5; dustBuyer.dustBreaks = 17;
      console.assert(!upgradeArtifactWithDust("echo", dustBuyer) && dustBuyer.artifactDust === 5, "Пыль не открывает артефакт уровня 0");
      recordFoundArtifact("echo", dustBuyer); dustBuyer.stats.echoHits = 9;
      console.assert(!upgradeArtifactWithDust("echo", dustBuyer) && dustBuyer.artifactDust === 5 && dustBuyer.artifacts.echo === 1, "Пяти пылинок не хватает на второй уровень");
      dustBuyer.artifactDust = 7;
      console.assert(upgradeArtifactWithDust("echo", dustBuyer) && dustBuyer.artifactDust === 1 && dustBuyer.artifacts.echo === 2
        && dustBuyer.stats.artifactsFound === 1 && dustBuyer.stats.maxArtifactLevel === 2 && dustBuyer.stats.echoHits === 8
        && recomputeStats(dustBuyer).echoEvery === 9 && !dustBuyer.pendingArtifact, "Апгрейд стоит 6 пыли, усиливает Эхо и не считается новой находкой");
      creditCoins(CONFIG.prestige.coinThreshold, dustBuyer);
      const dustReloaded = decodeSave(serializeSave(dustBuyer)).data, dustPrestige = dustReloaded && newPrestigeRun(dustReloaded);
      console.assert([dustReloaded, dustPrestige].every(state => state?.artifactDust === 1 && state.dustBreaks === 17
        && state.artifacts.echo === 2 && state.stats.artifactsFound === 1 && !!validateSave(state)), "Пыль, остаток расколов и купленный уровень переживают загрузку и престиж");

      const relics = newSaveState();
      for (let level = 1; level <= 5; level++) {
        CONFIG.artifacts.forEach(artifact => recordFoundArtifact(artifact.id, relics));
        const current = recomputeStats(relics);
        console.assert(current.echoEvery === 11 - level && Math.abs(current.doubleChance - (0.04 + 0.02 * (level - 1))) < 1e-10
          && Math.abs(current.luckySaleChance - (0.04 + 0.03 * level)) < 1e-10 && current.weightMultiplier === 1 + 0.08 * level
          && Math.abs(current.drillPeriod - 3 / (1 + 0.15 * level)) < 1e-10 && Math.abs(current.cutMultipliers.perfect - 2.6 * (1 + 0.08 * level)) < 1e-10,
          "Все шесть эффектов должны соответствовать уровню");
        console.assert(relics.stats.artifactsFound === level * 6 && relics.stats.artifactCount === 6 && relics.stats.maxArtifactLevel === level
          && relics.coins === 0 && JSON.stringify(current.chances) === JSON.stringify(base.chances) && current.saleMultiplier === base.saleMultiplier
          && validCut({ ...polished.cut, multiplier: current.cutMultipliers.perfect }), "Дубликат повышает уровень без монет; шансы минералов и базовая продажа не меняются, новый идеал валиден");
      }
      const relicsBefore = serializeSave(relics), relicStats = recomputeStats(relics), combinedRelics = recomputeStats({ ...all, artifacts: relics.artifacts });
      console.assert(serializeSave(relics) === relicsBefore && JSON.stringify(recomputeStats(relics)) === JSON.stringify(relicStats)
        && Math.abs(combinedRelics.doubleChance - (maxDouble + 0.12)) < 1e-10 && Math.abs(combinedRelics.drillPeriod - 3 / (1.75 + maxDrillSpeed + foremanSpeed)) < 1e-10
        && Math.abs(combinedRelics.cutMultipliers.perfect - 4.14) < 1e-10 && combinedRelics.saleMultiplier === maxed.saleMultiplier,
        "Пересчёт не накапливает эффекты; Резонанс и Хронометр складываются с деревом, Печать усиливает только базу идеала");
      console.assert(makeDrops({ epic: false, vein: false }, relicStats, () => 0.01).length === 2
        && makeDrops({ epic: false, vein: false }, relicStats, () => 0.5).length === 1
        && makeDrops({ epic: false, vein: true }, combinedRelics, () => 0.01).length === 3, "Резонанс даёт второй камень, но не четвёртый в жиле");
      const echoState = newSaveState(); recordFoundArtifact("echo", echoState); echoState.rock = freshRock(30);
      const echoStats = { ...recomputeStats(echoState), maxHits: 30 };
      for (let i = 0; i < 9; i++) console.assert(!strikeRock(echoState, echoStats).echo, "Первые девять ударов Эха обычные");
      const echoed = strikeRock(echoState, echoStats);
      console.assert(echoed.echo && echoState.rock.hp === 19 && echoState.stats.echoHits === 0, "Десятый удар наносит двойной урон, не считается повторно и сбрасывает цикл");
      echoState.rock.hp = 0;
      console.assert(!strikeRock(echoState, echoStats).echo && echoState.stats.echoHits === 0, "По уже расколотой породе Эхо не считает удары");
      echoState.stats.echoHits = 9; recordFoundArtifact("echo", echoState); echoState.rock = freshRock(30);
      console.assert(echoState.stats.echoHits === 8 && strikeRock(echoState, { ...recomputeStats(echoState), maxHits: 30 }).echo, "Улучшение Эха сохраняет приближение к двойному удару");
      const mixedStats = { ...recomputeStats(echoState), damage: 10, maxHits: 23 };
      echoState.stats.echoHits = 8; echoState.rock = freshRock(23);
      console.assert(strikeRock(echoState, mixedStats, "drill").echo && echoState.rock.hp === 17
        && !strikeRock(echoState, mixedStats).echo && echoState.rock.hp === 7
        && !strikeRock(echoState, mixedStats, "drill").echo && echoState.rock.hp === 4, "Бур бьёт на треть урона кирки с округлением вниз, Эхо удваивает урон текущего удара");
      const artifactGuarantee = newSaveState();
      for (let i = 0; i < 399; i++) { recordBreak(artifactGuarantee); console.assert(rollArtifact(artifactGuarantee, () => 0.5) === null, "До 400-го раскола гарантии нет"); }
      artifactGuarantee.rock = freshRock(recomputeStats(artifactGuarantee).maxHits);
      const guaranteeRestored = validateSave(JSON.parse(serializeSave(artifactGuarantee))); recordBreak(guaranteeRestored);
      console.assert(guaranteeRestored.stats.artifactBreaks === 400 && rollArtifact(guaranteeRestored, () => 0.5) === "lucky-coin", "Гарантия срабатывает ровно на 400-м расколе, в том числе после загрузки");
      guaranteeRestored.rock.hp = 0; guaranteeRestored.rock.crackStage = 3; guaranteeRestored.pendingArtifact = "lucky-coin";
      guaranteeRestored.finds = { stones: [quartz, sample.showcase[0]], index: 1 };
      const pendingRelic = serializeSave(guaranteeRestored);
      console.assert(serializeSave(validateSave(JSON.parse(pendingRelic))) === pendingRelic && rollArtifact(guaranteeRestored, () => 0) === null
        && !achievementsById["artifact-first"].check(guaranteeRestored.stats), "Камни и ожидающий артефакт сохраняются вместе; ещё незабранная реликвия не выдаётся второй раз");
      recordFoundArtifact("lucky-coin", guaranteeRestored); guaranteeRestored.pendingArtifact = null; recordBreak(guaranteeRestored);
      console.assert(guaranteeRestored.stats.artifactBreaks === 400 && rollArtifact(guaranteeRestored, () => 0.5) === null, "После первой находки гарантия больше не действует");
      const rollsAtChance = [CONFIG.artifactChance - 1e-9, 0.999999], rollsWithLuck = [...rollsAtChance];
      console.assert(rollArtifact(newSaveState(), () => CONFIG.artifactChance) === null
        && rollArtifact(newSaveState(), () => rollsAtChance.shift()) === "chronometer"
        && rollArtifact({ ...all, artifacts: {}, stats: newLifetimeStats() }, () => rollsWithLuck.shift()) === "chronometer", "Порог шанса точный; глубина, удача и тир не влияют на выпадение или выбор реликвии");
      const pocketRolls = [0.5, 0, 1, 0.4, 0], weightedRelic = generateStone({ ...relicStats, heavyChance: 0.2 }, () => pocketRolls.shift());
      console.assert(weightedRelic.weight === heavy.weight * 1.4 && weightedRelic.type === heavy.type && weightedRelic.seed === heavy.seed
        && validStone(weightedRelic) && maxStoneWeight(mineralsById.meteorite, "soft") === 630, "Карман умножает уже выпавший вес один раз, включая Точность; увеличенный камень принимается сейвом");
      const luckyState = newSaveState(); recordFoundArtifact("lucky-coin", luckyState);
      const luckyStats = recomputeStats({ ...priced, artifacts: luckyState.artifacts }), quote = stonePrice(polished, luckyStats.saleMultiplier, luckyStats.achievementBonus);
      const usualSale = sellStone(polished, luckyState, luckyStats, () => luckyStats.luckySaleChance), luckySale = sellStone(polished, luckyState, luckyStats, () => 0);
      console.assert(!usualSale.lucky && usualSale.value === quote && luckySale.lucky && luckySale.value === quote * 2
        && luckyState.coins === quote * 3 && luckyState.stats.coinsEarned === quote * 3 && stonePrice(polished, luckyStats.saleMultiplier, luckyStats.achievementBonus) === quote,
        "Любая продажа использует одну цену и один бросок монеты, включая огранку; предпросмотр не бросает удачу");
      console.assert(luckyState.saleHistory.soft.prices.join() === `${quote},${quote * 2}`, "В оффлайн учитывается фактическая цена продажи, включая удачу");
      const firstRelic = newSaveState(); recordFoundArtifact("echo", firstRelic);
      console.assert(awardAchievements(firstRelic).unlocked[0].id === "artifact-first" && firstRelic.coins === 800 && awardAchievements(firstRelic).unlocked.length === 0, "Амулет даёт 800 монет ровно один раз");
      const maxDuplicate = recordFoundArtifact("echo", relics);
      console.assert(maxDuplicate.previousLevel === 5 && maxDuplicate.level === 5 && maxDuplicate.coins === 500 && relics.coins === 500
        && maxDuplicate.dust === 1 && relics.artifactDust === 1 && !upgradeArtifactWithDust("echo", { ...relics, artifactDust: 50 })
        && relics.stats.artifactsFound === 31 && relics.stats.artifactCount === 6, "На максимуме дубликат даёт 500 монет и 1 пыль, улучшение недоступно");
      const relicAwards = awardAchievements(relics), relicCoins = relics.coins;
      console.assert(["artifact-first", "artifacts-all", "artifact-max"].every(id => relicAwards.unlocked.some(achievement => achievement.id === id))
        && achievementsById["artifacts-all"].reward === 5000 && achievementsById["artifact-max"].reward === 4000
        && awardAchievements(relics).unlocked.length === 0 && relics.coins === relicCoins, "Коллекция и максимум выдают новые скрытые награды без повторных выплат");
      relics.skills.jewelerTable = 1; relics.showcase = [weightedRelic]; relics.best = copyStone(weightedRelic); relics.museumRecords[weightedRelic.type] = weightedRelic.weight;
      relics.rock.hp = 0; relics.rock.crackStage = 3; relics.pendingArtifact = "chronometer"; relics.stats.echoHits = 5;
      relics.finds = { stones: [{ ...polished, cut: { ...polished.cut, multiplier: relicStats.cutMultipliers.perfect } }], index: 0 };
      const savedRelics = serializeSave(relics), restoredRelics = validateSave(JSON.parse(savedRelics));
      console.assert(restoredRelics && serializeSave(restoredRelics) === savedRelics && serializeSave(validateSave(restoredRelics)) === savedRelics
        && restoredRelics.pendingArtifact === "chronometer" && restoredRelics.stats.echoHits === 5 && restoredRelics.unseenArtifacts,
        "Уровни, счётчики, бейдж, ожидание, тяжёлые камни и усиленная огранка переживают загрузку без потерь");
      const oldDustSave = JSON.parse(savedRelics); delete oldDustSave.artifactDust; delete oldDustSave.dustBreaks;
      const migratedDust = validateSave(oldDustSave);
      console.assert(migratedDust?.artifactDust === 0 && migratedDust.dustBreaks === 0 && migratedDust.artifacts.echo === 5 && migratedDust.coins === relics.coins
        && validateSave({ ...relics, artifactDust: -1 }) === null && validateSave({ ...relics, dustBreaks: breaksPerDust }) === null,
        "Старые сейвы получают нулевую пыль без потери уровней и монет; некорректные счётчики отклоняются");
      console.assert(validateSave({ ...relics, artifacts: { ...relics.artifacts, unknown: 1 } }) === null
        && validateSave({ ...relics, artifacts: { ...relics.artifacts, echo: 6 } }) === null && validateSave({ ...relics, artifacts: { echo: 0 } }) === null
        && validateSave({ ...relics, pendingArtifact: "__proto__" }) === null && validateSave({ ...relics, unseenArtifacts: "true" }) === null
        && validateSave({ ...relics, stats: { ...relics.stats, artifactsFound: 1 } }) === null
        && validateSave({ ...relics, stats: { ...relics.stats, artifactBreaks: 401 } }) === null
        && validateSave({ ...relics, stats: { ...relics.stats, echoHits: 6 } }) === null, "Повреждённые реликвии, уровни, ожидание и счётчики отклоняются");
      const beforeArtifacts = JSON.parse(serializeSave(asV3(sample)));
      delete beforeArtifacts.artifacts; delete beforeArtifacts.pendingArtifact; delete beforeArtifacts.unseenArtifacts;
      ["artifactsFound", "artifactBreaks", "artifactCount", "maxArtifactLevel", "echoHits"].forEach(key => { delete beforeArtifacts.stats[key]; });
      const beforeArtifactsJSON = JSON.stringify(beforeArtifacts), migratedArtifacts = validateSave(beforeArtifacts);
      console.assert(migratedArtifacts && migratedArtifacts.coins === sample.coins && migratedArtifacts.totalBreaks === 7 && migratedArtifacts.stats.artifactBreaks === 7
        && Object.keys(migratedArtifacts.artifacts).length === 0 && migratedArtifacts.showcase.length === sample.showcase.length
        && JSON.stringify(beforeArtifacts) === beforeArtifactsJSON, "Старый сейв получает пустые артефакты, сохраняя монеты, витрину и уже сделанные расколы для гарантии");
      beforeArtifacts.totalBreaks = beforeArtifacts.stats.breaks = beforeArtifacts.zaboiBreaks.soft = 650;
      const overdueArtifact = validateSave(beforeArtifacts); recordBreak(overdueArtifact);
      console.assert(overdueArtifact.stats.artifactBreaks === 400 && rollArtifact(overdueArtifact, () => 0.5) !== null, "Старому игроку после 400 расколов первая реликвия гарантируется на следующем расколе");

      console.assert(base.maxDepth === 3 && ["descent1", "descent2", "descent3", "core", "abyss"].map(id => recomputeStats({ ...sample, skills: { [id]: 1 } }).maxDepth).join() === "6,10,14,20,30", "Диапазоны глубины: 1–3 / 4–6 / 7–10 / 11–14 / 15–20 / 21–30");
      console.assert(skillEffectAt("steel", 1, { ...sample, depth: 10 }) === effectPercent(steelBonus, true), "Бонус глубины не должен попадать в описание стали");

      selfCheckProgression(base, asV3, sample, paidCut, quartz, polished, collector, all, restorer);

      if (DEBUG) {
        const liveBefore = serializeSave(), run = simulateBalance(), repeat = simulateBalance();
        const descentTime = run.purchases.find(purchase => purchase.id === "descent1")?.seconds;
        const depthTen = run.minutes.find(minute => minute.depth >= 10)?.minute;
        const toolNodes = Object.keys(CONFIG.skills).filter(id => CONFIG.skills[id].branch === "tool");
        const toolProgress = toolNodes.filter(id => run.state.skills[id] > 0).length / toolNodes.length;
        console.assert(run.first.purchase <= 20 && run.first.threeNodes <= 180, "Первая покупка нужна за 20 секунд, три разных узла — за три минуты");
        console.assert(descentTime > 180 && descentTime <= 420 && depthTen >= 5 && depthTen <= 7 && toolProgress >= 0.4 && toolProgress <= 0.5, "Глубина 10 нужна за 5–7 минут, Инструмент через 10 минут — на 40–50%");
        console.assert(run.minutes.length === 10 && serializeSave(run) === serializeSave(repeat) && !!validateSave(run.state) && serializeSave() === liveBefore, "10 минут детерминированы, используют игровой сейв и не меняют текущую игру");
      }
    }
