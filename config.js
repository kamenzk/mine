    "use strict";

    const HOUR_MS = 60 * 60 * 1000;
    const CONFIG = {
      balanceVersion: 4,
      debug: false, // Также включается через ?debug=1.
      tutorial: [
        { id: "hit", target: "#scene", get text() { return t("tutorial.hit"); } },
        { id: "sell", target: "#find-sell", get text() { return t("tutorial.sell"); } },
        { id: "tree", target: "#open-tree", get text() { return t("tutorial.tree"); } },
        { id: "buy", target: '#tree-overlay .skill-node[data-skill="sharpen"]', get text() { return t("tutorial.buy"); } },
        { id: "depth", target: null, get text() { return t("tutorial.depth"); } }
      ],
      audio: {
        defaults: { enabled: true, volume: 0.7, music: true },
        levels: { tap: -18, chip: -18, break: -12, common: -24, coin: -12, rare: -8, epic: -8, legendary: -8, mythic: -8, artifact: -8,
          cut_perfect: -12, cut_good: -14, cut_rough: -17, cut_chip: -19, buy: -14, deny: -22, depth: -13,
          achievement: -15, showcase: -19, museum: -16, ui: -31, music: -24 }
      },
      zaboi: {
        soft: { get name() { return t("face.soft"); }, hits: 3, price: 1, weight: 1, shift: {}, color: "#8bedff", glyph: "M2 7 4 3 8 2 10 7 7 10 3 10Z" },
        hard: { get name() { return t("face.hard"); }, hits: 9, price: 1.6, weight: 1.15, shift: { common: -0.06, rare: 0.045, epic: 0.013, legendary: 0.002 }, skill: "hardSeam", color: "#a8bde3", glyph: "M3 2H9L11 5 9 10H3L1 5Z" },
        crystal: { get name() { return t("face.crystal"); }, hits: 15, price: 2.4, weight: 1.3, shift: { common: -0.35, rare: 0.28, epic: 0.06, legendary: 0.009, mythic: 0.001 }, skill: "crystalFace", color: "#d2acff", glyph: "M6 0 10 4 6 12 2 4ZM2 4H10M6 0V12" }
      },
      zaboiSwitchSeconds: 0.35,
      breaksPerDepth: 12,
      deepBreaksPerDepth: 310,
      startingMaxDepth: 3,
      depthPriceStep: 0.12,
      veinMinDepth: 15,
      deepVeinEvery: 20,
      veinStones: 3,
      starterBreaks: 5,
      starterWeightFloor: 0.5,
      weightExponent: 3,
      heavyMultiplier: 1.25,
      earlySkillLevels: 2,
      earlySkillGrowth: 1.7,
      drillPeriod: 3,
      offline: { efficiency: 0.65, limitHours: 8, minMs: 2 * 60000, hiddenMinMs: 10 * 60000, maxMs: 30 * 24 * HOUR_MS, historySize: 50 },
      luckCap: 0.24,
      rarityChances: { common: 0.89, rare: 0.09, epic: 0.018, legendary: 0.002, mythic: 0.0002 },
      rarityDepth: { rare: 3, epic: 8, legendary: 15, mythic: 20 },
      mythicMinDepth: 20,
      luckShares: { rare: 0.75, epic: 0.2, legendary: 0.05 },
      categorySaleBonus: 0.02,
      maxAchievementBonus: 0.1,
      prestige: { depth: 23, coins: 1000000, coinThreshold: 30000000, depthStep: 10 },
      expedition: { seconds: 75, metersPerTap: 3, minCoins: 10, baseCoins: 80, prestigeCoins: 40, depthCap: 40, depthStep: 0.12,
        coinBonus: 2.5, dustStep: 300, dustCap: 4, crystalDistances: [250, 500, 1000] },
      workshop: {
        heritage: { get name() { return t("workshop.heritage"); }, icon: "✦", max: 14, cost: level => 0.18 * (1 + 0.5 * level), value: level => 0.06 * level,
          get description() { return t("workshop.heritageDesc"); }, format: value => t("workshop.heritageEffect", { percent: effectPercent(value, true) }) },
        earlyStart: { get name() { return t("workshop.earlyStart"); }, icon: "◈", max: 5, cost: level => 0.18 * 1.6 ** level, value: level => 300 * level ** 2,
          get description() { return t("workshop.earlyStartDesc"); }, format: value => t("workshop.earlyStartEffect", { coins: formatNumber(value) }) },
        sharpPick: { get name() { return t("workshop.sharpPick"); }, icon: "⛏", max: 5, cost: level => 0.36 * 1.7 ** level, value: level => level,
          get description() { return t("workshop.sharpPickDesc"); }, format: (_, current) => t("workshop.sharpPickEffect", { hits: current.maxHits }) },
        deepDescent: { get name() { return t("workshop.deepDescent"); }, icon: "⇓", max: 5, cost: level => 0.54 * 1.8 ** level, value: level => 1 + 2 * level,
          get description() { return t("workshop.deepDescentDesc"); }, format: value => t("workshop.deepDescentEffect", { depth: value }) },
        nightWatch: { get name() { return t("workshop.nightWatch"); }, icon: "☾", max: 4, cost: level => 0.36 * 1.5 ** level, value: level => 3 * level,
          get description() { return t("workshop.nightWatchDesc"); }, format: value => t("workshop.nightWatchEffect", { hours: value }) },
        jewelerTaste: { get name() { return t("workshop.jewelerTaste"); }, icon: "♢", max: 7, cost: level => 0.36 * 1.6 ** level, value: level => 0.08 * level,
          get description() { return t("workshop.jewelerTasteDesc"); }, format: value => t("workshop.jewelerTasteEffect", { percent: effectPercent(value, true) }) }
      },
      simulation: { seconds: 600, extendedSeconds: 1800, seed: 42, stepsPerSecond: 60, tapsPerSecond: 3, decisionSeconds: 1, purchaseSeconds: 2, artifactSeconds: 0.54 },
      saleAnimationSeconds: 0.2,
      respawnDelay: 0.35,
      artifactChance: 0.0012, // 0.12% на раскол, независимо от удачи и глубины.
      artifactGuarantee: 400,
      artifactDuplicateCoins: 500,
      artifactDust: { minDepth: 15, breaksPerDust: 25, costs: [3, 6, 10, 15, 20] },
      showcaseSlots: 3,
      showcaseBonus: { common: 0.01, rare: 0.03, epic: 0.08, legendary: 0.2, mythic: 0.35 },
      museumBonus: { common: 0.02, rare: 0.05, epic: 0.12, legendary: 0.3, mythic: 0.5 },
      museumCollectionCap: 0.065,
      museumMilestones: [
        { count: 3, slots: 1 },
        { count: 6, slots: 1 },
        { count: 10, multiplier: 1.02 }
      ],
      cutting: {
        feeRate: 0.1, minFeeRate: 0.02, passSeconds: 1.1,
        raritySpeed: { common: 1, rare: 1.15, epic: 1.3, legendary: 1.5, mythic: 1.7 },
        zoneWidth: 0.16, maxZoneWidth: 0.3, idealHalfWidth: 0.04, maxIdealHalfWidth: 0.08, roughMargin: 0.12, schemeChipMultiplier: 0.7,
        results: {
          perfect: { get label() { return t("cut.perfect"); }, multiplier: 2.6, color: "#ffe093" },
          good: { get label() { return t("cut.good"); }, multiplier: 1.8, color: "#70f4e0" },
          rough: { get label() { return t("cut.rough"); }, multiplier: 1.2, color: "#a7b3c5" },
          chip: { get label() { return t("cut.chip"); }, multiplier: 0.85, color: "#f0838f" }
        }
      },
      rarities: {
        common: { get label() { return t("rarity.common"); }, color: "#22e0ff" },
        rare: { get label() { return t("rarity.rare"); }, color: "#a855f7" },
        epic: { get label() { return t("rarity.epic"); }, color: "#ffb020" },
        legendary: { get label() { return t("rarity.legendary"); }, color: "#ff5a3c" },
        mythic: { get label() { return t("rarity.mythic"); }, color: "#c7a1ff" }
      },
      minerals: [
        { id: "limonite", get name() { return t("mineral.limonite"); }, kind: "ore", color: "#8a5a2b", inclusion: "#e7aa54", rarity: "common", tier: 1, minW: 60, maxW: 80, pricePerGram: 0.24 },
        { id: "pyrite", get name() { return t("mineral.pyrite"); }, kind: "ore", color: "#d4b23a", inclusion: "#ffdf77", rarity: "common", tier: 1, minW: 50, maxW: 65, pricePerGram: 0.32 },
        { id: "smoky-quartz", get name() { return t("mineral.smoky-quartz"); }, kind: "cluster", shape: "quartz", color: "#8d7b6a", highlight: "#c9b8a6", rarity: "common", tier: 1, minW: 25, maxW: 90, pricePerGram: 0.45 },
        { id: "quartz", get name() { return t("mineral.quartz"); }, kind: "cluster", color: "#d9e6ee", rarity: "common", tier: 1, minW: 30, maxW: 38, pricePerGram: 0.5 },
        { id: "malachite", get name() { return t("mineral.malachite"); }, kind: "cluster", shape: "star-iron", color: "#1f9e63", inclusion: "#7ef0b0", rarity: "rare", tier: 2, minW: 10, maxW: 60, pricePerGram: 6 },
        { id: "amethyst", get name() { return t("mineral.amethyst"); }, kind: "crystal", color: "#8b4fd6", rarity: "rare", tier: 2, minW: 8, maxW: 25, pricePerGram: 9 },
        { id: "azurite", get name() { return t("mineral.azurite"); }, kind: "cluster", shape: "quartz", color: "#1b6fd6", inclusion: "#59d3ff", rarity: "rare", tier: 2, minW: 5, maxW: 45, pricePerGram: 10 },
        { id: "fluorite", get name() { return t("mineral.fluorite"); }, kind: "crystal", shape: "pyrite", color: "#7b4fd6", secondary: "#3fd6c8", rarity: "rare", tier: 2, minW: 4, maxW: 30, pricePerGram: 12 },
        { id: "emerald", get name() { return t("mineral.emerald"); }, kind: "crystal", color: "#1fbf75", rarity: "rare", tier: 2, minW: 2.4, maxW: 8, pricePerGram: 29 },
        { id: "kyanite", get name() { return t("mineral.kyanite"); }, kind: "shard", shape: "obsidian", color: "#2f5bd0", highlight: "#9fd0ff", rarity: "rare", tier: 2, minW: 2, maxW: 15, pricePerGram: 34 },
        { id: "topaz", get name() { return t("mineral.topaz"); }, kind: "crystal", color: "#e78a23", rarity: "rare", tier: 2, minW: 0.5, maxW: 30, pricePerGram: 90 },
        { id: "ruby", get name() { return t("mineral.ruby"); }, kind: "crystal", color: "#e03a4e", rarity: "rare", tier: 2, minW: 0.4, maxW: 2.8, pricePerGram: 110 },
        { id: "meteorite", get name() { return t("mineral.meteorite"); }, kind: "ore", color: "#7a8290", inclusion: "#b8d1ed", rarity: "epic", tier: 3, minW: 180, maxW: 360, pricePerGram: 2 },
        { id: "rhodochrosite", get name() { return t("mineral.rhodochrosite"); }, kind: "cluster", shape: "quartz", color: "#e0566f", inclusion: "#ffc2cd", rarity: "epic", tier: 3, minW: 25, maxW: 120, pricePerGram: 16 },
        { id: "cryolite", get name() { return t("mineral.cryolite"); }, kind: "crystal", color: "#7fe8ff", rarity: "epic", tier: 3, minW: 14, maxW: 40, pricePerGram: 22 },
        { id: "morganite", get name() { return t("mineral.morganite"); }, kind: "crystal", shape: "diamond", color: "#f0a0b8", highlight: "#ffe1ea", rarity: "epic", tier: 3, minW: 0.3, maxW: 5, pricePerGram: 320 },
        { id: "sapphire", get name() { return t("mineral.sapphire"); }, kind: "crystal", color: "#1b40b9", highlight: "#f2f8ff", rarity: "epic", tier: 3, minW: 0.2, maxW: 12, pricePerGram: 400 },
        { id: "watermelon-tourmaline", get name() { return t("mineral.watermelon-tourmaline"); }, kind: "crystal", shape: "emerald", color: "#2fbf6a", secondary: "#ff5f8a", rarity: "epic", tier: 3, minW: 0.4, maxW: 6, pricePerGram: 420 },
        { id: "diamond", get name() { return t("mineral.diamond"); }, kind: "crystal", color: "#bfe9ff", rarity: "epic", tier: 3, minW: 0.4, maxW: 1.8, pricePerGram: 600 },
        { id: "alexandrite", get name() { return t("mineral.alexandrite"); }, kind: "crystal", color: "#27c38d", secondary: "#8541db", rarity: "epic", tier: 3, minW: 0.1, maxW: 6, pricePerGram: 1300 },
        { id: "star-iron", get name() { return t("mineral.star-iron"); }, kind: "ore", color: "#282e3c", inclusion: "#e3ebf6", rarity: "legendary", tier: 4, minW: 20, maxW: 800, pricePerGram: 80 },
        { id: "obsidian", get name() { return t("mineral.obsidian"); }, kind: "shard", color: "#1a1224", rarity: "legendary", tier: 4, minW: 26, maxW: 65, pricePerGram: 90 },
        { id: "moonstone", get name() { return t("mineral.moonstone"); }, kind: "crystal", shape: "sapphire", color: "#cfe0ff", highlight: "#ffffff", secondary: "#7fa8ff", rarity: "legendary", tier: 4, minW: 0.3, maxW: 4, pricePerGram: 1500 },
        { id: "black-opal", get name() { return t("mineral.black-opal"); }, kind: "shard", shape: "obsidian", color: "#101018", highlight: "#7df0ff", secondary: "#ff6bd6", rarity: "legendary", tier: 4, minW: 0.2, maxW: 2.5, pricePerGram: 2200 },
        { id: "void-crystal", get name() { return t("mineral.void-crystal"); }, kind: "shard", shape: "obsidian", color: "#0d0817", rarity: "mythic", tier: 5, minW: 0.05, maxW: 2, pricePerGram: 20000 }
      ],
      artifacts: [
        { id: "echo", get name() { return t("artifact.echo"); }, symbol: "◎", color: "#89eaff", max: 5,
          get description() { return t("artifact.echoDesc"); }, value: level => 11 - level,
          effect: (effects, value) => { effects.echoEvery = value; }, format: value => t("artifact.echoEffect", { hits: value }) },
        { id: "resonance", get name() { return t("artifact.resonance"); }, symbol: "≋", color: "#b99aff", max: 5,
          get description() { return t("artifact.resonanceDesc"); }, value: level => 0.04 + 0.02 * (level - 1),
          effect: (effects, value) => { effects.double += value; }, format: value => t("artifact.resonanceEffect", { percent: effectPercent(value) }) },
        { id: "jeweler-seal", get name() { return t("artifact.jeweler-seal"); }, symbol: "✧", color: "#ffe093", max: 5,
          get description() { return t("artifact.jeweler-sealDesc"); }, value: level => 0.08 * level,
          effect: (effects, value) => { effects.cutArtifactBonus += value; }, format: value => t("artifact.jeweler-sealEffect", { multiplier: effectFormatter.format(CONFIG.cutting.results.perfect.multiplier * (1 + value)) }) },
        { id: "lucky-coin", get name() { return t("artifact.lucky-coin"); }, symbol: "◈", color: "#ffd36b", max: 5,
          get description() { return t("artifact.lucky-coinDesc"); }, value: level => 0.04 + 0.03 * level,
          effect: (effects, value) => { effects.luckySale += value; }, format: value => t("artifact.lucky-coinEffect", { percent: effectPercent(value) }) },
        { id: "heavy-pocket", get name() { return t("artifact.heavy-pocket"); }, symbol: "⬟", color: "#f7a4bd", max: 5,
          get description() { return t("artifact.heavy-pocketDesc"); }, value: level => 0.08 * level,
          effect: (effects, value) => { effects.weight += value; }, format: value => t("artifact.heavy-pocketEffect", { percent: effectPercent(value, true) }) },
        { id: "chronometer", get name() { return t("artifact.chronometer"); }, symbol: "⧖", color: "#7de3bd", max: 5,
          get description() { return t("artifact.chronometerDesc"); }, value: level => 0.15 * level,
          effect: (effects, value) => { effects.drillSpeed += value; }, format: value => t("artifact.chronometerEffect", { percent: effectPercent(value, true) }) }
      ],
      achievementCategories: [
        { id: "mining", get name() { return t("category.mining"); }, icon: "⛏", color: "#66d9f0" },
        { id: "finds", get name() { return t("category.finds"); }, icon: "◇", color: "#b99aff" },
        { id: "depth", get name() { return t("category.depth"); }, icon: "↓", color: "#f4bb7d" },
        { id: "collection", get name() { return t("category.collection"); }, icon: "▥", color: "#eed086" },
        { id: "cutting", get name() { return t("category.cutting"); }, icon: "♢", color: "#7de3bd" },
        { id: "economy", get name() { return t("category.economy"); }, icon: "◈", color: "#22e0ff" }
      ],
      achievements: [
        { id: "first-break", category: "mining", get name() { return t("achievement.first-break"); }, get description() { return t("achievement.first-breakDesc"); }, check: s => s.breaks >= 1, hidden: false, reward: 50, progress: s => [s.breaks, 1] },
        { id: "breaks-100", category: "mining", get name() { return t("achievement.breaks-100"); }, get description() { return t("achievement.breaks-100Desc"); }, check: s => s.breaks >= 100, hidden: false, reward: 100, progress: s => [s.breaks, 100] },
        { id: "breaks-1000", category: "mining", get name() { return t("achievement.breaks-1000"); }, get description() { return t("achievement.breaks-1000Desc"); }, check: s => s.breaks >= 1000, hidden: false, reward: 500, progress: s => [s.breaks, 1000] },
        { id: "breaks-10000", category: "mining", get name() { return t("achievement.breaks-10000"); }, get description() { return t("achievement.breaks-10000Desc"); }, check: s => s.breaks >= 10000, hidden: false, reward: 3000, progress: s => [s.breaks, 10000] },
        { id: "first-rare", category: "finds", get name() { return t("achievement.first-rare"); }, get description() { return t("achievement.first-rareDesc"); }, check: s => s.byRarity.rare >= 1, hidden: false, reward: 100, progress: s => [s.byRarity.rare, 1] },
        { id: "first-epic", category: "finds", get name() { return t("achievement.first-epic"); }, get description() { return t("achievement.first-epicDesc"); }, check: s => s.byRarity.epic >= 1, hidden: false, reward: 500, progress: s => [s.byRarity.epic, 1] },
        { id: "first-legendary", category: "finds", get name() { return t("achievement.first-legendary"); }, get description() { return t("achievement.first-legendaryDesc"); }, check: s => s.byRarity.legendary >= 1, hidden: true, reward: 3000, progress: s => [s.byRarity.legendary, 1] },
        { id: "weight-5000", category: "finds", get name() { return t("achievement.weight-5000"); }, get description() { return t("achievement.weight-5000Desc"); }, check: s => s.bestWeight >= 4000, hidden: true, reward: 600, progress: s => [s.bestWeight, 4000] },
        { id: "find-topaz", category: "finds", get name() { return t("mineral.topaz"); }, get description() { return t("achievement.find-topazDesc"); }, check: s => s.foundTypes.has("topaz"), hidden: false, reward: 1200, progress: s => [Number(s.foundTypes.has("topaz")), 1] },
        { id: "find-sapphire", category: "finds", get name() { return t("mineral.sapphire"); }, get description() { return t("achievement.find-sapphireDesc"); }, check: s => s.foundTypes.has("sapphire"), hidden: false, reward: 1200, progress: s => [Number(s.foundTypes.has("sapphire")), 1] },
        { id: "find-star-iron", category: "finds", get name() { return t("mineral.star-iron"); }, get description() { return t("achievement.find-star-ironDesc"); }, check: s => s.foundTypes.has("star-iron"), hidden: false, reward: 1200, progress: s => [Number(s.foundTypes.has("star-iron")), 1] },
        { id: "find-moonstone", category: "finds", get name() { return t("achievement.find-moonstone"); }, get description() { return t("achievement.find-moonstoneDesc"); }, check: s => s.foundTypes.has("moonstone"), hidden: true, reward: 4000, progress: s => [Number(s.foundTypes.has("moonstone")), 1] },
        { id: "find-black-opal", category: "finds", get name() { return t("achievement.find-black-opal"); }, get description() { return t("achievement.find-black-opalDesc"); }, check: s => s.foundTypes.has("black-opal"), hidden: true, reward: 5000, progress: s => [Number(s.foundTypes.has("black-opal")), 1] },
        { id: "gemstones", category: "finds", get name() { return t("achievement.gemstones"); }, get description() { return t("achievement.gemstonesDesc"); }, check: s => newMineralFindCount(s) >= 5, hidden: false, reward: 2500, progress: s => [newMineralFindCount(s), 5] },
        { id: "find-void", category: "finds", get name() { return t("achievement.find-void"); }, get description() { return t("achievement.find-voidDesc"); }, check: s => s.foundTypes.has("void-crystal"), hidden: true, reward: 15000, progress: s => [Number(s.foundTypes.has("void-crystal")), 1] },
        { id: "artifact-first", category: "finds", get name() { return t("achievement.artifact-first"); }, get description() { return t("achievement.artifact-firstDesc"); }, check: s => s.artifactsFound >= 1, hidden: false, reward: 800, progress: s => [s.artifactsFound, 1] },
        { id: "artifacts-all", category: "finds", get name() { return t("achievement.artifacts-all"); }, get description() { return t("achievement.artifacts-allDesc"); }, check: s => s.artifactCount >= 6, hidden: true, reward: 5000, progress: s => [s.artifactCount, 6] },
        { id: "artifact-max", category: "finds", get name() { return t("achievement.artifact-max"); }, get description() { return t("achievement.artifact-maxDesc"); }, check: s => s.maxArtifactLevel >= 5, hidden: true, reward: 4000, progress: s => [s.maxArtifactLevel, 5] },
        { id: "depth-3", category: "depth", get name() { return t("achievement.depth-3"); }, get description() { return t("achievement.depth-3Desc"); }, check: s => s.maxDepth >= 3, hidden: false, reward: 300, progress: s => [s.maxDepth, 3] },
        { id: "depth-6", category: "depth", get name() { return t("achievement.depth-6"); }, get description() { return t("achievement.depth-6Desc"); }, check: s => s.maxDepth >= 6, hidden: false, reward: 800, progress: s => [s.maxDepth, 6] },
        { id: "depth-10", category: "depth", get name() { return t("achievement.depth-10"); }, get description() { return t("achievement.depth-10Desc"); }, check: s => s.maxDepth >= 10, hidden: false, reward: 2000, progress: s => [s.maxDepth, 10] },
        { id: "depth-15", category: "depth", get name() { return t("achievement.depth-15"); }, get description() { return t("achievement.depth-15Desc"); }, check: s => s.maxDepth >= 15, hidden: true, reward: 10000, progress: s => [s.maxDepth, 15] },
        { id: "museum-first", category: "collection", get name() { return t("achievement.museum-first"); }, get description() { return t("achievement.museum-firstDesc"); }, check: s => s.museumCount >= 1, hidden: false, reward: 400, progress: s => [s.museumCount, 1] },
        { id: "museum-5", category: "collection", get name() { return t("achievement.museum-5"); }, get description() { return t("achievement.museum-5Desc"); }, check: s => s.museumCount >= 5, hidden: false, reward: 1500, progress: s => [s.museumCount, 5] },
        { id: "museum-10", category: "collection", get name() { return t("achievement.museum-10"); }, get description() { return t("achievement.museum-10Desc"); }, check: s => s.museumCount >= CONFIG.minerals.length, hidden: false, reward: 5000, legacyGoal: 10, progress: s => [s.museumCount, CONFIG.minerals.length] },
        { id: "shelf-first", category: "collection", get name() { return t("showcase.name"); }, get description() { return t("achievement.shelf-firstDesc"); }, check: s => s.shelfFirst, hidden: false, reward: 100, progress: s => [Number(s.shelfFirst), 1] },
        { id: "cut-first", category: "cutting", get name() { return t("achievement.cut-first"); }, get description() { return t("achievement.cut-firstDesc"); }, check: s => s.cuts >= 1, hidden: false, reward: 200, progress: s => [s.cuts, 1] },
        { id: "perfect-first", category: "cutting", get name() { return t("achievement.perfect-first"); }, get description() { return t("achievement.perfect-firstDesc"); }, check: s => s.perfectCuts >= 1, hidden: false, reward: 500, progress: s => [s.perfectCuts, 1] },
        { id: "perfect-12", category: "cutting", get name() { return t("achievement.perfect-12"); }, get description() { return t("achievement.perfect-12Desc"); }, check: s => s.perfectCuts >= 12, hidden: false, reward: 1500, progress: s => [s.perfectCuts, 12] },
        { id: "perfect-100", category: "cutting", get name() { return t("achievement.perfect-100"); }, get description() { return t("achievement.perfect-100Desc"); }, check: s => s.perfectCuts >= 100, hidden: false, reward: 6000, progress: s => [s.perfectCuts, 100] },
        { id: "coins-1000", category: "economy", get name() { return t("achievement.coins-1000"); }, get description() { return t("achievement.coins-1000Desc"); }, check: s => s.coinsEarned >= 1000, hidden: false, reward: 200, progress: s => [s.coinsEarned, 1000] },
        { id: "coins-100000", category: "economy", get name() { return t("achievement.coins-100000"); }, get description() { return t("achievement.coins-100000Desc"); }, check: s => s.coinsEarned >= 100000, hidden: false, reward: 1500, progress: s => [s.coinsEarned, 100000] },
        { id: "coins-1000000", category: "economy", get name() { return t("achievement.coins-1000000"); }, get description() { return t("achievement.coins-1000000Desc"); }, check: s => s.coinsEarned >= 1000000, hidden: false, reward: 7000, progress: s => [s.coinsEarned, 1000000] },
        { id: "prestige-first", category: "economy", get name() { return t("achievement.prestige-first"); }, get description() { return t("achievement.prestige-firstDesc"); }, prestige: true, check: (_, count = 0) => count >= 1, hidden: false, reward: 2000, progress: (_, count) => [count, 1] },
        { id: "prestige-five", category: "economy", get name() { return t("achievement.prestige-five"); }, get description() { return t("achievement.prestige-fiveDesc"); }, prestige: true, check: (_, count = 0) => count >= 5, hidden: true, reward: 8000, progress: (_, count) => [count, 5] }
      ],
      branches: [
        { id: "tool", get name() { return t("branch.tool"); }, angle: -90, color: "#66d9f0", orders: 5, forkOrder: 4 },
        { id: "geology", get name() { return t("branch.geology"); }, angle: 0, color: "#b99aff", orders: 5 },
        { id: "depth", get name() { return t("category.depth"); }, angle: 90, color: "#f4bb7d", orders: 5 },
        { id: "zaboi", get name() { return t("branch.zaboi"); }, angle: 135, color: "#a6c0ff", orders: 2 },
        { id: "automation", get name() { return t("branch.automation"); }, angle: 180, color: "#7de3bd", orders: 5, forkOrder: 4 },
        { id: "jeweler", get name() { return t("branch.jeweler"); }, angle: -45, color: "#eed086" },
        { id: "collector", get name() { return t("branch.collector"); }, angle: -135, color: "#f4d993" }
      ],
      skills: {
        sharpen: { branch: "tool", order: 1, get name() { return t("skill.sharpen"); }, icon: "⌁", get description() { return t("skill.sharpenDesc"); }, max: 5, base: 88, growth: 1.85, effects: { damage: 1 } },
        steel: { branch: "tool", order: 2, get name() { return t("skill.steel"); }, icon: "◇", get description() { return t("skill.steelDesc"); }, max: 10, base: 352, growth: 1.95, requires: "sharpen", effects: { sale: 0.15 } },
        heft: { branch: "tool", order: 3, get name() { return t("skill.heft"); }, icon: "⋈", get description() { return t("skill.heftDesc"); }, max: 6, base: 8200, growth: 2.05, requires: "steel", effects: { double: 0.05 } },
        hammer: { branch: "tool", order: 4, fork: -1, get name() { return t("skill.hammer"); }, icon: "⚒", get description() { return t("skill.hammerDesc"); }, max: 2, base: 43680, growth: 2.25, requires: "heft", effects: { damage: 2, sale: 0.15 } },
        precision: { branch: "tool", order: 4, fork: 1, get name() { return t("skill.precision"); }, icon: "⊕", get description() { return t("skill.precisionDesc"); }, max: 2, base: 50320, growth: 2.25, requires: "heft", effects: { heavy: 0.08 } },
        master: { branch: "tool", order: 5, get name() { return t("skill.master"); }, icon: "✦", get description() { return t("skill.masterDesc"); }, max: 3, base: 320000, growth: 2.2, requires: "hammer", unlockPrestige: 2, effects: { damage: 3, sale: 0.2 } },
        guide: { branch: "geology", order: 1, get name() { return t("skill.guide"); }, icon: "▤", get description() { return t("skill.guideDesc"); }, max: 1, base: 456, growth: 1.25, effects: { tier: 2 } },
        sift: { branch: "geology", order: 2, get name() { return t("skill.sift"); }, icon: "≋", get description() { return t("skill.siftDesc"); }, max: 7, base: 1120, growth: 2.25, requires: "guide", effects: { luck: 0.01 } },
        expertise: { branch: "geology", order: 3, get name() { return t("skill.expertise"); }, icon: "♢", get description() { return t("skill.expertiseDesc"); }, max: 1, base: 7500, growth: 1.25, requires: "sift", effects: { tier: 3 } },
        vein: { branch: "geology", order: 4, get name() { return t("skill.vein"); }, icon: "✧", get description() { return t("skill.veinDesc"); }, max: 1, base: 160000, growth: 1.25, requires: "expertise", effects: { tier: 4, epicEvery: 120 } },
        deepVein: { branch: "geology", order: 5, get name() { return t("skill.deepVein"); }, icon: "✵", get description() { return t("skill.deepVeinDesc"); }, max: 5, base: 240000, growth: 2.1, requires: "vein", unlockPrestige: 1, effects: { luck: 0.02 } },
        descent1: { branch: "depth", order: 1, get name() { return t("skill.descent1"); }, icon: "↓", get description() { return t("skill.descent1Desc"); }, max: 1, base: 1900, growth: 1.25, effects: { depth: 6, depthSale: 0.2 } },
        descent2: { branch: "depth", order: 2, get name() { return t("skill.descent2"); }, icon: "⇓", get description() { return t("skill.descent2Desc"); }, max: 1, base: 3500, growth: 1.25, requires: "descent1", effects: { depth: 10, depthSale: 0.48 } },
        descent3: { branch: "depth", order: 3, get name() { return t("skill.descent3"); }, icon: "↡", get description() { return t("skill.descent3Desc"); }, max: 1, base: 7920, growth: 1.25, requires: "descent2", effects: { depth: 14, depthSale: 0.96 } },
        core: { branch: "depth", order: 4, get name() { return t("skill.core"); }, icon: "◉", get description() { return t("skill.coreDesc"); }, max: 1, base: 30000, growth: 1.25, requires: "descent3", effects: { depth: 20, depthSale: 2, veinEvery: 25 } },
        abyss: { branch: "depth", order: 5, get name() { return t("skill.abyss"); }, icon: "▼", get description() { return t("skill.abyssDesc"); }, max: 1, base: 96000, growth: 1.25, requires: "core", effects: { depth: 30, depthSale: 3.2 } },
        hardSeam: { branch: "zaboi", order: 1, get name() { return t("skill.hardSeam"); }, icon: "⬢", get description() { return t("skill.hardSeamDesc"); }, max: 1, base: 8000, growth: 1.25, effects: {} },
        crystalFace: { branch: "zaboi", order: 2, get name() { return t("skill.crystalFace"); }, icon: "♢", get description() { return t("skill.crystalFaceDesc"); }, max: 1, base: 270000, growth: 1.25, requires: "hardSeam", effects: {} },
        drill: { branch: "automation", order: 1, get name() { return t("skill.drill"); }, icon: "⟡", get description() { return t("skill.drillDesc"); }, max: 1, base: 3960, growth: 1.25, effects: { drill: 1 } },
        drill2: { branch: "automation", order: 2, get name() { return t("skill.drill2"); }, icon: "⟢", get description() { return t("skill.drill2Desc"); }, max: 1, base: 1560, growth: 1.25, requires: "drill", effects: { drill: 1 } },
        maintenance: { branch: "automation", order: 3, get name() { return t("skill.maintenance"); }, icon: "⚙", get description() { return t("skill.maintenanceDesc"); }, max: 7, base: 8500, growth: 1.55, earlyGrowth: 1.65, requires: "drill2", effects: { drillSpeed: 0.08 } },
        drone: { branch: "automation", order: 4, fork: 1, get name() { return t("skill.drone"); }, icon: "⇢", get description() { return t("skill.droneDesc"); }, max: 1, base: 27440, growth: 1.25, requires: "maintenance", effects: { autoSell: true } },
        nightShift: { branch: "automation", order: 4, fork: -1, get name() { return t("skill.nightShift"); }, icon: "☾", get description() { return t("skill.nightShiftDesc"); }, max: 3, base: 2400, growth: 2.1, earlyGrowth: 2, requires: "maintenance", effects: { offlineHours: 4 } },
        foreman: { branch: "automation", order: 5, get name() { return t("skill.foreman"); }, icon: "⚙", get description() { return t("skill.foremanDesc"); }, max: 5, base: 180000, growth: 2, requires: "drone", unlockPrestige: 1, effects: { drillSpeed: 0.12 } },
        jewelerTable: { branch: "jeweler", order: 1, get name() { return t("skill.jewelerTable"); }, icon: "♧", get description() { return t("skill.jewelerTableDesc"); }, max: 1, base: 7200, growth: 1.25, effects: { cutting: true } },
        accurateEye: { branch: "jeweler", order: 2, angleOffset: -6, get name() { return t("skill.accurateEye"); }, icon: "⊙", get description() { return t("skill.accurateEyeDesc"); }, max: 6, base: 1240, growth: 2.15, requires: "jewelerTable", effects: { cutZone: 0.02, cutIdeal: 0.006, cutSlow: 0.09 } },
        dutyFree: { branch: "jeweler", order: 3, get name() { return t("skill.dutyFree"); }, icon: "%", get description() { return t("skill.dutyFreeDesc"); }, max: 6, base: 7000, growth: 2.05, requires: "accurateEye", effects: { cutFeeDiscount: 0.01 } },
        diamondScheme: { branch: "jeweler", order: 4, fork: -1, get name() { return t("skill.diamondScheme"); }, icon: "♢", get description() { return t("skill.diamondSchemeDesc"); }, max: 2, base: 57440, growth: 1.25, earlyGrowth: 1.15, requires: "dutyFree", effects: { cutPerfect: 0.25, cutGood: 0.1, cutRisk: true } },
        patientHand: { branch: "jeweler", order: 4, fork: 1, get name() { return t("skill.patientHand"); }, icon: "↻", get description() { return t("skill.patientHandDesc"); }, max: 1, base: 42000, growth: 1.25, requires: "dutyFree", effects: { cutRetry: true } },
        mineralCatalog: { branch: "collector", order: 1, get name() { return t("skill.mineralCatalog"); }, icon: "▥", get description() { return t("skill.mineralCatalogDesc"); }, max: 1, base: 8160, growth: 1.25, effects: { museum: true } },
        appraiser: { branch: "collector", order: 2, get name() { return t("skill.appraiser"); }, icon: "⊙", get description() { return t("skill.appraiserDesc"); }, max: 6, base: 1280, growth: 2.05, requires: "mineralCatalog", effects: { museumPerType: 0.005 } },
        shelves: { branch: "collector", order: 3, get name() { return t("skill.shelves"); }, icon: "▦", get description() { return t("skill.shelvesDesc"); }, max: 6, base: 3920, growth: 2.15, requires: "appraiser", effects: { showcaseSlots: 1 } },
        restorer: { branch: "collector", order: 4, fork: 1, get name() { return t("skill.restorer"); }, icon: "✧", get description() { return t("skill.restorerDesc"); }, max: 1, base: 50080, growth: 1.25, requires: "shelves", effects: { museumRefund: 0.5 } },
        patron: { branch: "collector", order: 4, fork: -1, get name() { return t("skill.patron"); }, icon: "♢", get description() { return t("skill.patronDesc"); }, max: 15, base: 18800, growth: 1.25, earlyGrowth: 1.15, requires: "shelves", effects: { museumBoost: 1 / 15 } }
      },
      // Исторические границы и цены нужны только для проверки и переноса сейвов.
      legacyBalance: {
        baseHits: 6, hitsPerDepth: 2, maxHits: 30,
        minWeights: { limonite: 30, quartz: 12, pyrite: 24 },
        maxWeights: { "star-iron": 2000 },
        prices: { obsidian: 125, "star-iron": 300 },
        cutBonuses: { perfect: [0.3, 0.24], good: [0.15, 0.12] }, museumPerTypeMax: 0.04,
        skills: {
          sharpen: { base: 60, growth: 1.9 }, steel: { base: 200, growth: 1.8, requires: "sharpen" },
          heft: { base: 600, growth: 2, requires: "steel" }, hammer: { base: 2500, growth: 2, requires: "heft" }, precision: { base: 2500, growth: 2, requires: "heft" },
          guide: { base: 250, growth: 1 }, sift: { base: 500, growth: 2, requires: "guide" }, expertise: { base: 1500, growth: 1, requires: "sift" }, vein: { base: 8000, growth: 1, requires: "expertise" },
          descent1: { base: 500, growth: 1, depth: 3 }, descent2: { base: 2500, growth: 1, depth: 6, requires: "descent1" },
          descent3: { base: 10000, growth: 1, depth: 10, requires: "descent2" }, core: { base: 25000, growth: 1, depth: Infinity, requires: "descent3" },
          drill: { base: 400, growth: 1 }, drill2: { base: 3000, growth: 1, requires: "drill" }, maintenance: { base: 1200, growth: 1.9, requires: "drill2" }, drone: { base: 6000, growth: 1, requires: "maintenance" },
          jewelerTable: { base: 2000, growth: 1 }, accurateEye: { base: 3000, growth: 1.9, requires: "jewelerTable" }, dutyFree: { base: 4000, growth: 1.8, requires: "accurateEye" },
          diamondScheme: { base: 9000, growth: 1, requires: "dutyFree" }, patientHand: { base: 9000, growth: 1, requires: "dutyFree" },
          mineralCatalog: { base: 2000, growth: 1 }, appraiser: { base: 3500, growth: 1.8, requires: "mineralCatalog" }, shelves: { base: 5000, growth: 1.9, requires: "appraiser" },
          restorer: { base: 9000, growth: 1, requires: "shelves" }, patron: { base: 12000, growth: 1, max: 2, requires: "shelves" }
        },
        v1: {
          earlySkillGrowth: 1.55,
          skills: {
            sharpen: { base: 30, growth: 1.6, max: 3 }, steel: { base: 120, growth: 1.7, max: 5 },
            heft: { base: 500, growth: 1.8, max: 3 }, hammer: { base: 1100, growth: 2 }, precision: { base: 1800, growth: 2 },
            guide: { base: 80, growth: 1 }, sift: { base: 300, growth: 2, max: 4 }, expertise: { base: 1200, growth: 1, requires: "core" }, vein: { base: 8000, growth: 1 },
            descent1: { base: 400, growth: 1 }, descent2: { base: 2000, growth: 1 }, descent3: { base: 3000, growth: 1 },
            core: { base: 6000, growth: 1, requires: "patron", requiresLevel: 12 },
            drill: { base: 500, growth: 1 }, drill2: { base: 350, growth: 1 }, maintenance: { base: 1200, growth: 1.3, earlyGrowth: 1.5, max: 4 }, drone: { base: 3500, growth: 1 },
            jewelerTable: { base: 1000, growth: 1 }, accurateEye: { base: 400, growth: 1.9, max: 3 }, dutyFree: { base: 1200, growth: 1.8, max: 3 },
            diamondScheme: { base: 6000, growth: 1 }, patientHand: { base: 6000, growth: 1 },
            mineralCatalog: { base: 1000, growth: 1 }, appraiser: { base: 400, growth: 1.8, max: 3 }, shelves: { base: 1500, growth: 1.9, max: 3 },
            restorer: { base: 6000, growth: 1 }, patron: { base: 6000, growth: 1, max: 12 }
          }
        }
      }
    };
    const TREE_SIZE = 900;
    const TREE_CENTER = { x: 450, y: 450 };
    const TREE_RADII = [105, 185, 260, 330, 400];
    const treeIssues = checkSkillTree(CONFIG.skills);
    const treeCheck = treeIssues.length ? `Древо: ${treeIssues.join("; ")}`
      : `Древо: проверка пройдена · ${CONFIG.branches.length} независимых веток · ${Object.keys(CONFIG.skills).length} узла`;
    if (treeIssues.length) console.warn(treeCheck);
    let DEBUG = CONFIG.debug || new URLSearchParams(location.search).get("debug") === "1";
    const SKILL_DETAILS = {
      sharpen: { get label() { return t("detail.damage"); }, format: s => formatNumber(s.damage) },
      steel: { get label() { return t("detail.sale"); }, format: s => effectPercent(toolSaleBonus(s), true) },
      heft: { get label() { return t("detail.double"); }, format: s => effectPercent(s.doubleChance) },
      hammer: { get label() { return t("detail.damageSale"); }, format: s => `${s.damage} / ${effectPercent(toolSaleBonus(s), true)}` },
      precision: { get label() { return t("detail.heavy"); }, format: s => effectPercent(s.heavyChance) },
      master: { get label() { return t("detail.damageSale"); }, format: s => SKILL_DETAILS.hammer.format(s) },
      guide: { get label() { return t("detail.tier"); }, format: s => `${s.unlockedTier} / ${geologyTiers}` },
      sift: { get label() { return t("detail.rarity"); }, format: s => [s.chances.rare, s.chances.epic, s.chances.legendary].map(value => effectPercent(value)).join(" / ") },
      expertise: { get label() { return t("detail.tier"); }, format: s => `${s.unlockedTier} / ${geologyTiers}` },
      vein: { get label() { return t("detail.guarantee"); }, format: s => `${s.unlockedTier} / ${s.epicEvery ? t("unit.breaks", { value: formatNumber(s.epicEvery) }) : "—"}` },
      deepVein: { get label() { return t("detail.rarity"); }, format: s => SKILL_DETAILS.sift.format(s) },
      descent1: { get label() { return t("detail.depthSale"); }, format: s => `${formatNumber(s.maxDepth)} / ${effectPercent(s.depthBonus, true)}` },
      descent2: { get label() { return t("detail.depthSale"); }, format: s => `${formatNumber(s.maxDepth)} / ${effectPercent(s.depthBonus, true)}` },
      descent3: { get label() { return t("detail.depthSale"); }, format: s => `${formatNumber(s.maxDepth)} / ${effectPercent(s.depthBonus, true)}` },
      core: { get label() { return t("detail.depthVein"); }, format: (s, level) => `${formatNumber(s.maxDepth)} / ${effectPercent(s.depthBonus, true)} / ${level ? t("unit.breaks", { value: `${CONFIG.skills.core.effects.veinEvery} → ${CONFIG.deepVeinEvery}` }) : "—"}` },
      abyss: { get label() { return t("detail.depthSale"); }, format: (s, level) => `${formatNumber(s.maxDepth)} / ${effectPercent(level ? CONFIG.skills.abyss.effects.depthSale : s.depthBonus, true)}` },
      hardSeam: { get label() { return t("detail.hard"); }, format: (_, level) => t(level ? "detail.unlocked" : "detail.locked") },
      crystalFace: { get label() { return t("detail.crystal"); }, format: (_, level) => t(level ? "detail.unlocked" : "detail.locked") },
      drill: { get label() { return t("detail.drillCountPeriod"); }, format: s => `${s.drillCount} / ${s.drillEnabled ? t("unit.seconds", { value: effectFormatter.format(s.drillPeriod) }) : "—"}` },
      drill2: { get label() { return t("detail.drillCountPeriod"); }, format: s => `${s.drillCount} / ${s.drillEnabled ? t("unit.seconds", { value: effectFormatter.format(s.drillPeriod) }) : "—"}` },
      maintenance: { get label() { return t("detail.drillPeriod"); }, format: s => t("unit.seconds", { value: effectFormatter.format(s.drillPeriod) }) },
      drone: { get label() { return t("settings.autoSellTitle"); }, format: s => t(s.autoSellUnlocked ? "detail.unlocked" : "detail.locked") },
      nightShift: { get label() { return t("detail.offlineCap"); }, format: s => t("unit.hours", { value: s.offlineLimitHours }) },
      foreman: { get label() { return t("detail.drillPeriod"); }, format: s => SKILL_DETAILS.maintenance.format(s) },
      jewelerTable: { get label() { return t("detail.cutFee"); }, format: s => s.cuttingUnlocked ? `${t("detail.unlocked")} / ${effectPercent(s.cutFeeRate)}` : t("detail.locked") },
      accurateEye: { get label() { return t("detail.cutZones"); }, format: s => `${effectPercent(s.cutZoneWidth)} / ±${effectPercent(s.cutIdealHalfWidth)} / ${t("unit.seconds", { value: effectFormatter.format(s.cutPassSeconds) })}` },
      dutyFree: { get label() { return t("detail.fee"); }, format: s => effectPercent(s.cutFeeRate) },
      diamondScheme: { get label() { return t("detail.cutMultipliers"); }, format: s => [s.cutMultipliers.perfect, s.cutMultipliers.good, s.cutMultipliers.chip].map(value => "×" + effectFormatter.format(value)).join(" / ") },
      patientHand: { get label() { return t("detail.retries"); }, get description() { return t("detail.retriesDesc"); }, format: s => formatNumber(Number(s.cutRetryUnlocked)) },
      mineralCatalog: { get label() { return t("menu.museum"); }, get description() { return t("detail.catalogDesc"); }, format: s => t(s.museumUnlocked ? "detail.museumOpen" : "detail.museumClosed") },
      appraiser: { get label() { return t("detail.typeBonus"); }, format: (s, level) => effectPercent(museumSkillBonus("appraiser", level) - museumSkillBonus("appraiser", 0), true) },
      shelves: { get label() { return t("detail.displaySlots"); }, format: s => formatNumber(s.showcaseSlots) },
      restorer: { get label() { return t("detail.refund"); }, get description() { return t("detail.refundDesc"); }, format: s => effectPercent(s.museumRefundRate) },
      patron: { get label() { return t("detail.museumMultiplier"); }, format: (s, level) => "×" + effectFormatter.format(museumSkillBonus("patron", level) / museumSkillBonus("patron", 0)) }
    };
    const SHAPES = {
      quartz: [[-0.20, -0.32], [-0.09, -0.12], [0.03, -0.57], [0.25, -0.34], [0.21, -0.04], [0.39, -0.22], [0.42, 0.24], [0.02, 0.49], [-0.41, 0.25], [-0.39, -0.15]],
      pyrite: [[-0.32, -0.45], [0.20, -0.48], [0.45, -0.20], [0.47, 0.22], [0.23, 0.42], [-0.26, 0.45], [-0.47, 0.19], [-0.48, -0.18]],
      amethyst: [[-0.02, -0.58], [0.31, -0.29], [0.29, 0.21], [0.08, 0.52], [-0.20, 0.41], [-0.34, 0.17], [-0.28, -0.27], [-0.12, -0.44]],
      emerald: [[-0.06, -0.55], [0.23, -0.38], [0.27, -0.12], [0.25, 0.31], [0.02, 0.53], [-0.22, 0.31], [-0.28, -0.22], [-0.24, -0.37]],
      ruby: [[-0.15, -0.52], [0.24, -0.34], [0.37, -0.04], [0.22, 0.27], [0.02, 0.50], [-0.32, 0.24], [-0.37, -0.12], [-0.30, -0.35]],
      diamond: [[-0.12, -0.48], [0.20, -0.43], [0.39, -0.23], [0.40, -0.10], [0.15, 0.36], [0, 0.56], [-0.19, 0.33], [-0.40, -0.09], [-0.35, -0.26], [-0.23, -0.39]],
      cryolite: [[-0.12, -0.53], [0.19, -0.35], [0.29, -0.06], [0.17, 0.08], [0.31, 0.28], [0.07, 0.53], [-0.22, 0.30], [-0.29, 0.07], [-0.19, -0.10], [-0.31, -0.27]],
      topaz: [[0.04, -0.59], [0.24, -0.36], [0.28, 0.28], [0.08, 0.53], [-0.2, 0.41], [-0.24, -0.37]],
      sapphire: [[-0.14, -0.45], [0.24, -0.40], [0.42, -0.12], [0.31, 0.28], [0.06, 0.44], [-0.32, 0.32], [-0.46, 0.04], [-0.34, -0.26]],
      alexandrite: [[-0.24, -0.42], [0.22, -0.48], [0.43, -0.18], [0.36, 0.31], [0.11, 0.48], [-0.32, 0.39], [-0.46, 0.09], [-0.41, -0.16]],
      "star-iron": [[-0.2, -0.48], [0.25, -0.45], [0.47, -0.22], [0.44, 0.15], [0.23, 0.4], [-0.14, 0.46], [-0.45, 0.25], [-0.51, -0.08]],
      obsidian: [[0.16, -0.58], [0.36, -0.15], [0.19, -0.05], [0.45, 0.24], [0.06, 0.54], [-0.14, 0.25], [-0.39, 0.42], [-0.24, -0.02], [-0.40, -0.24], [-0.10, -0.35]]
    };
    const DEPTH_PALETTES = [
      { from: 1, stone: "#38475d", layer: "#1a293c", glow: "#22b9de" },
      { from: 7, stone: "#47425d", layer: "#29233e", glow: "#9f76e3" },
      { from: 11, stone: "#55342f", layer: "#3d2026", glow: "#ff754f" },
      { from: 15, stone: "#43335b", layer: "#2f1d43", glow: "#d38bff" },
      { from: 21, stone: "#26364b", layer: "#152238", glow: "#7b9eff" }
    ];
    const mineralsById = Object.fromEntries(CONFIG.minerals.map(mineral => [mineral.id, mineral]));
    const artifactsById = Object.fromEntries(CONFIG.artifacts.map(artifact => [artifact.id, artifact]));
    const rarityOrder = Object.keys(CONFIG.rarities);
    const mineralsByTier = rarityOrder.map((_, index) => CONFIG.minerals.filter(mineral => mineral.tier === index + 1));
    const geologyTiers = CONFIG.skills.vein.effects.tier;
    const zaboiIds = Object.keys(CONFIG.zaboi);
    const achievementsById = Object.fromEntries(CONFIG.achievements.map(achievement => [achievement.id, achievement]));
    const achievementsByCategory = Object.fromEntries(CONFIG.achievementCategories.map(category => [category.id, CONFIG.achievements.filter(achievement => achievement.category === category.id)]));
    const priceFormatter = mineNumberFormat({ maximumFractionDigits: 0 });
    const weightFormatter = mineNumberFormat({ maximumFractionDigits: 1, useGrouping: false });
    const effectFormatter = mineNumberFormat({ maximumFractionDigits: 2, useGrouping: false });

    function newMineralFindCount(s) {
      return ["smoky-quartz", "azurite", "malachite", "fluorite", "kyanite", "watermelon-tourmaline", "rhodochrosite", "morganite", "moonstone", "black-opal"]
        .filter(id => s.foundTypes.has(id)).length;
    }

    function skillPredecessor(config, skills = CONFIG.skills) {
      const parent = Object.hasOwn(skills, config.requires) ? skills[config.requires] : null;
      return parent && parent.branch === config.branch && parent.order === config.order - 1 ? parent : null;
    }

    function checkSkillTree(skills) {
      const issues = [], entries = Object.entries(skills);
      for (const branch of CONFIG.branches) {
        const nodes = entries.filter(([, node]) => node.branch === branch.id).map(([, node]) => node);
        const orders = branch.orders ?? 4, forkOrder = branch.forkOrder ?? orders;
        for (let order = 1; order <= orders; order++) {
          const row = nodes.filter(node => node.order === order);
          if (row.length === 1 && row[0].fork === undefined) continue;
          if (order === forkOrder && row.length === 2 && row.some(node => node.fork === -1) && row.some(node => node.fork === 1)) continue;
          issues.push(`неверный порядок или вилка: ${branch.name}`);
          break;
        }
      }
      for (const [id, node] of entries) {
        const parent = Object.hasOwn(skills, node.requires) ? skills[node.requires] : null;
        const branch = CONFIG.branches.find(branch => branch.id === node.branch), orders = branch?.orders ?? 4;
        const forkOrder = branch?.forkOrder ?? orders;
        if (parent && parent.branch !== node.branch) issues.push(`межветочная ссылка: ${id} → ${node.requires}`);
        if (!branch || !TREE_RADII[node.order - 1] || node.order > orders
          || (node.angleOffset !== undefined && (![2, 3].includes(node.order) || !Number.isFinite(node.angleOffset) || Math.abs(node.angleOffset) > 10))
          || (node.order !== forkOrder && node.fork !== undefined) || (node.requiresLevel ?? 1) !== 1
          || (node.order === 1 ? node.requires !== undefined : !skillPredecessor(node, skills))) issues.push(`неверный узел или зависимость: ${id}`);
      }
      return issues;
    }
