    "use strict";

    function seededRandom(seed) {
      return function () {
        seed |= 0;
        seed = seed + 0x6D2B79F5 | 0;
        let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
        value ^= value + Math.imul(value ^ value >>> 7, 61 | value);
        return ((value ^ value >>> 14) >>> 0) / 4294967296;
      };
    }

    function stoneSize(weightGrams) {
      return Math.max(18, Math.min(90, 18 + 26 * Math.log10(1 + weightGrams / 10)));
    }

    function shade(hex, lightness = 0, alpha = 1) {
      const rgb = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
      const channels = rgb.map(value => Math.round(lightness > 0 ? value + (255 - value) * lightness : value * (1 + lightness)));
      return `rgba(${channels.join(",")},${alpha})`;
    }

    function polygon(points) {
      const path = new Path2D();
      path.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) path.lineTo(points[i].x, points[i].y);
      path.closePath();
      return path;
    }

    function boundsOf(points) {
      return {
        left: Math.min(...points.map(point => point.x)), right: Math.max(...points.map(point => point.x)),
        top: Math.min(...points.map(point => point.y)), bottom: Math.max(...points.map(point => point.y))
      };
    }

    function between(a, b, amount) {
      return { x: a.x + (b.x - a.x) * amount, y: a.y + (b.y - a.y) * amount };
    }

    function makeOutline(mineral, size, random) {
      let raw;
      if (mineral.id === "limonite" || mineral.id === "meteorite") {
        const count = mineral.id === "limonite" ? 11 : 13;
        const aspect = mineral.id === "limonite" ? 0.72 : 0.86;
        raw = Array.from({ length: count }, (_, index) => {
          const angle = (index + (random() - 0.5) * 0.28) / count * Math.PI * 2;
          const radius = 0.40 + random() * 0.16;
          return [Math.cos(angle) * radius, Math.sin(angle) * radius * aspect];
        });
      } else {
        raw = SHAPES[mineral.shape ?? mineral.id].map(([x, y]) => [x + (random() - 0.5) * 0.055, y + (random() - 0.5) * 0.055]);
      }
      const rotation = (random() - 0.5) * 0.42 + (mineral.id === "amethyst" ? -0.12 : 0);
      const rotated = raw.map(([x, y]) => ({ x: x * Math.cos(rotation) - y * Math.sin(rotation), y: x * Math.sin(rotation) + y * Math.cos(rotation) }));
      const box = boundsOf(rotated);
      // size — максимальный габарит, не радиус.
      const scale = size / Math.max(box.right - box.left, box.bottom - box.top);
      return rotated.map(point => ({ x: 70 + (point.x - (box.left + box.right) / 2) * scale, y: 65 + (point.y - (box.top + box.bottom) / 2) * scale }));
    }

    function isInside(point, points) {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i], b = points[j];
        if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
      }
      return inside;
    }

    function interiorPoint(points, box, random) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const point = { x: box.left + random() * (box.right - box.left), y: box.top + random() * (box.bottom - box.top) };
        if (isInside(point, points)) return point;
      }
      return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    }

    function drawInclusions(ctx, mineral, points, box, size, random) {
      const count = 6 + Math.floor(random() * 4);
      for (let i = 0; i < count; i++) {
        const point = interiorPoint(points, box, random);
        const radius = Math.max(1.2, size * (0.025 + random() * 0.035));
        ctx.save();
        ctx.translate(point.x, point.y);
        ctx.rotate((random() - 0.5) * 1.4);
        if (mineral.id === "pyrite") {
          const cubeFaces = [
            [[0, -1], [0.86, -0.5], [0, 0], [-0.86, -0.5]],
            [[-0.86, -0.5], [0, 0], [0, 1], [-0.86, 0.5]],
            [[0, 0], [0.86, -0.5], [0.86, 0.5], [0, 1]]
          ];
          cubeFaces.forEach((face, index) => {
            ctx.fillStyle = shade(mineral.inclusion, [0.2, -0.1, -0.4][index], 0.9);
            ctx.fill(polygon(face.map(([x, y]) => ({ x: x * radius, y: y * radius }))));
          });
        } else {
          const chip = polygon([{ x: -radius * 0.55, y: 0 }, { x: 0, y: -radius }, { x: radius * 0.65, y: -radius * 0.2 }, { x: radius * 0.2, y: radius }]);
          ctx.fillStyle = shade(mineral.inclusion, random() * 0.25, 0.75);
          ctx.fill(chip);
          ctx.beginPath(); ctx.moveTo(0, -radius); ctx.lineTo(radius * 0.2, radius);
          ctx.strokeStyle = shade(mineral.inclusion, 0.45, 0.65); ctx.lineWidth = 0.65; ctx.stroke();
        }
        ctx.restore();
      }
      if (mineral.id === "meteorite") {
        for (let i = 0; i < 4; i++) {
          const point = interiorPoint(points, box, random);
          const radius = size * (0.04 + random() * 0.05);
          const crater = Array.from({ length: 6 }, (_, j) => ({ x: point.x + Math.cos(j / 6 * Math.PI * 2) * radius, y: point.y + Math.sin(j / 6 * Math.PI * 2) * radius * 0.65 }));
          ctx.fillStyle = shade(mineral.color, -0.7, 0.65); ctx.fill(polygon(crater));
          ctx.strokeStyle = shade(mineral.color, 0.4, 0.3); ctx.lineWidth = 0.7; ctx.stroke(polygon(crater));
        }
      }
    }

    function drawCrystalPlane(ctx, mineral, points, core) {
      let plane;
      if (mineral.id === "diamond") {
        plane = points.map((point, index) => between(core, point, 0.36 + (index % 2) * 0.06));
      } else {
        const tip = mineral.id === "quartz" ? 2 : 0;
        const bottom = mineral.id === "quartz" ? 7 : Math.floor(points.length / 2);
        plane = [between(core, points[tip], 0.84), between(core, points[(tip + 2) % points.length], 0.44), between(core, points[bottom], 0.84), between(core, points[(tip + points.length - 2) % points.length], 0.44)];
      }
      const path = polygon(plane);
      ctx.fillStyle = shade(mineral.color, mineral.id === "diamond" ? 0.5 : 0.2, 0.28);
      ctx.fill(path);
      ctx.strokeStyle = mineral.highlight || shade(mineral.color, 0.65, 0.42);
      ctx.lineWidth = 0.75;
      ctx.stroke(path);
    }

    // Рендер галереи: тот же силуэт, фасеты, включения и блики; теперь на любом контексте и в любом размере.
    function drawStone(ctx, mineral, specimen, x, y, size = stoneSize(specimen.weight), pixelScale = dpr, silhouette = false) {
      ctx.save();
      ctx.translate(x - 70, y - 65);
      const random = seededRandom(specimen.seed);
      const points = makeOutline(mineral, size, random);
      const box = boundsOf(points);
      const core = { x: 70 + (random() - 0.5) * size * 0.12, y: 65 + (random() - 0.5) * size * 0.10 };
      const outline = polygon(points);
      if (silhouette) {
        ctx.fillStyle = "#202c3f"; ctx.fill(outline);
        ctx.strokeStyle = "#51607866"; ctx.lineWidth = 1; ctx.stroke(outline);
        ctx.restore();
        return;
      }
      const rarity = CONFIG.rarities[mineral.rarity].color, mythic = mineral.rarity === "mythic";
      const surface = mineral.id === "obsidian" ? "#3b235a" : mineral.color;

      const aura = ctx.createRadialGradient(70, 65, size * 0.1, 70, 65, size * 0.82);
      aura.addColorStop(0, shade(rarity, 0, 0.065));
      aura.addColorStop(1, shade(rarity, 0, 0));
      ctx.fillStyle = aura; ctx.fillRect(70 - size, 65 - size, size * 2, size * 2);
      const floorY = box.bottom + Math.max(3, size * 0.1);
      ctx.save(); ctx.translate(70, floorY); ctx.scale(1, 0.15);
      const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.5);
      shadow.addColorStop(0, "rgba(0,0,0,0.4)"); shadow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = shadow; ctx.fillRect(-size, -size, size * 2, size * 2); ctx.restore();

      ctx.fillStyle = shade(mineral.color, -0.58); ctx.fill(outline);
      const gradient = ctx.createLinearGradient(box.left, box.top, box.right, box.bottom);
      gradient.addColorStop(0, shade(surface, mineral.kind === "shard" ? 0.08 : 0.24));
      gradient.addColorStop(0.3, shade(surface, 0.02));
      gradient.addColorStop(0.65, shade(mineral.secondary || mineral.color, -0.2));
      gradient.addColorStop(1, shade(mineral.secondary || mineral.color, -0.68));
      ctx.fillStyle = gradient; ctx.fill(outline);

      ctx.save();
      ctx.clip(outline);
      const faces = points.map((point, index) => {
        const next = points[(index + 1) % points.length];
        const middle = between(point, next, 0.5);
        return { path: polygon([core, point, next]), light: -((middle.x - 70) * 0.7 + (middle.y - 65) * 0.9) / size };
      });
      faces.forEach(face => {
        const base = face.light < 0 && mineral.secondary ? mineral.secondary : surface;
        const light = face.light * 0.65 + (random() - 0.5) * 0.24 - 0.04;
        ctx.fillStyle = shade(base, mythic ? light * 0.27 : light, 0.7);
        ctx.fill(face.path);
      });

      ctx.beginPath();
      points.forEach(point => { ctx.moveTo(core.x, core.y); ctx.lineTo(point.x, point.y); });
      ctx.strokeStyle = shade(surface, 0.55, 0.32); ctx.lineWidth = 0.75; ctx.stroke();
      const highlights = [...faces].sort((a, b) => b.light - a.light).slice(0, 2 + Math.floor(random() * 2));
      highlights.forEach(face => { ctx.fillStyle = shade(surface, 0.34 + random() * 0.06, mythic ? 0.1 : mineral.id === "obsidian" ? 0.25 : 0.5); ctx.fill(face.path); });

      if (mineral.kind === "ore") drawInclusions(ctx, mineral, points, box, size, random);
      if (mineral.kind === "crystal" || mineral.kind === "cluster") drawCrystalPlane(ctx, mineral, points, core);
      if (mineral.kind === "shard") {
        const iridescence = ctx.createLinearGradient(box.left, box.top, box.right, box.bottom);
        iridescence.addColorStop(0, "rgba(183,130,255,0.75)");
        iridescence.addColorStop(0.5, "rgba(90,214,236,0.55)");
        iridescence.addColorStop(1, "rgba(161,75,236,0.6)");
        ctx.strokeStyle = iridescence; ctx.lineWidth = 1.1;
        for (const index of [1, 4, 7]) {
          const bend = between(points[index], core, 0.55);
          const end = between(core, points[(index + 3) % points.length], 0.55);
          ctx.beginPath(); ctx.moveTo(points[index].x, points[index].y); ctx.lineTo(bend.x, bend.y); ctx.lineTo(end.x, end.y); ctx.stroke();
        }
      }
      ctx.restore();

      ctx.lineJoin = "round";
      ctx.lineWidth = 1.65;
      ctx.strokeStyle = shade(rarity, mythic ? 0.68 : 0, 0.88);
      // Canvas shadowBlur не масштабируется transform, поэтому учитываем DPR отдельно.
      ctx.shadowColor = rarity; ctx.shadowBlur = 9 * pixelScale; ctx.stroke(outline); ctx.shadowBlur = 0;
      ctx.save(); ctx.clip(outline);
      const sparkleCount = 3 + Math.floor(random() * 4);
      for (let i = 0; i < sparkleCount; i++) {
        const point = interiorPoint(points, box, random);
        const diameter = 1 + random();
        ctx.fillStyle = shade(mineral.id === "obsidian" ? "#b99aff" : mineral.color, 0.8, 0.88);
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 2 * pixelScale;
        ctx.fillRect(point.x - diameter / 2, point.y - diameter / 2, diameter, diameter);
      }
      ctx.restore();
      ctx.restore();
    }
    function drawFindStone() {
      if (!find || find.action) return;
      const width = ui.findStone.clientWidth, height = ui.findStone.clientHeight;
      find.ctx = sizeCanvas(ui.findStone, width, height);
      find.width = width; find.height = height; find.size = Math.min(236, width - 20);
      // Сложные фасеты рисуются один раз: во время мини-игры меняются только блики и маркер.
      find.image = document.createElement("canvas");
      const ctx = sizeCanvas(find.image, width, height), mineral = mineralsById[find.stone.type];
      drawStone(ctx, mineral, find.stone, width / 2, height / 2, find.size);
      const points = makeOutline(mineral, find.size, seededRandom(find.stone.seed)).map(point => ({ x: point.x + width / 2 - 70, y: point.y + height / 2 - 65 }));
      find.outline = polygon(points);
      if (mineral.rarity === "mythic") {
        const random = seededRandom(find.stone.seed ^ 0x3489da11), box = boundsOf(points);
        find.voidDots = Array.from({ length: 24 }, (_, i) => ({ ...between(interiorPoint(points, box, random), { x: width / 2, y: height / 2 }, 0.1),
          radius: 0.7 + random() * 1.5, drift: 3 + random() * 10, phase: random() * Math.PI * 2, color: i % 3 ? "#c5a2ff" : "#fff" }));
      }
      if (!ui.cutControls.hidden) buildCutMeter();
      renderFindStone();
    }

    function renderFindStone() {
      if (!find || find.action || !find.image) return;
      const ctx = find.ctx, cx = find.width / 2, cy = find.height / 2, cut = find.stone.cut;
      const age = find.cutResultElapsed, perfect = cut?.quality === "perfect", chipped = cut?.quality === "chip";
      ctx.clearRect(0, 0, find.width, find.height);
      if (cut?.phase === "cutting") {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(reduceMotion ? 0 : find.cutElapsed * 0.8);
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 8; i++) {
          ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.translate(find.size * 0.51, 0); ctx.scale(5, 9);
          ctx.fillStyle = i % 2 ? "#55edc94a" : "#bcfff5ad"; ctx.fill(cutFacetPath);
          ctx.restore();
        }
        ctx.restore();
      }
      const flash = !reduceMotion && perfect ? Math.max(0, 1 - age / 0.28) : 0;
      if (flash > 0) {
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, find.width * 0.65);
        glow.addColorStop(0, shade("#fff0b7", 0, flash * 0.85)); glow.addColorStop(1, "#ffe09300");
        ctx.fillStyle = glow; ctx.fillRect(0, 0, find.width, find.height);
      }
      ctx.save();
      if (chipped && !reduceMotion) ctx.translate(Math.sin(age * 110) * 4 * Math.max(0, 1 - age / 0.28), 0);
      ctx.globalAlpha = chipped ? 0.52 : 1;
      ctx.drawImage(find.image, 0, 0, find.width, find.height); ctx.globalAlpha = 1;
      if (find.voidDots) {
        ctx.save(); ctx.clip(find.outline);
        const t = reduceMotion ? 0 : find.voidElapsed;
        for (const dot of find.voidDots) {
          const phase = t * 1.25 + dot.phase;
          ctx.globalAlpha = 0.58 + Math.sin(phase * 1.4) * 0.32;
          ctx.fillStyle = dot.color; ctx.beginPath();
          ctx.arc(dot.x + Math.sin(phase) * dot.drift, dot.y + Math.cos(phase * 0.74) * dot.drift, dot.radius, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      if (flash > 0) { ctx.fillStyle = shade("#ffffff", 0, flash * 0.95); ctx.fill(find.outline); }
      if (chipped) {
        ctx.save(); ctx.clip(find.outline);
        ctx.beginPath(); ctx.moveTo(cx - find.size * 0.25, cy - find.size * 0.4);
        ctx.lineTo(cx + find.size * 0.03, cy - find.size * 0.08); ctx.lineTo(cx - find.size * 0.08, cy + find.size * 0.1); ctx.lineTo(cx + find.size * 0.2, cy + find.size * 0.45);
        ctx.moveTo(cx - find.size * 0.08, cy + find.size * 0.1); ctx.lineTo(cx - find.size * 0.35, cy + find.size * 0.23);
        ctx.strokeStyle = "#02050b"; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = "#f0838f70"; ctx.lineWidth = 0.7; ctx.stroke(); ctx.restore();
      }
      ctx.restore();
      if (!reduceMotion && cut?.phase === "result" && age < 0.85) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        find.cutSparks.forEach(spark => {
          const radius = find.size * 0.25 + spark.speed * age;
          ctx.save(); ctx.translate(cx + Math.cos(spark.angle) * radius, cy + Math.sin(spark.angle) * radius + age * age * 35);
          ctx.rotate(spark.angle + age * spark.spin); ctx.scale(spark.size, spark.size);
          ctx.globalAlpha = Math.max(0, 1 - age / 0.85);
          ctx.fillStyle = spark.color; ctx.fill(cutFacetPath); ctx.restore();
        });
        ctx.restore();
      }
    }

    function buildCutMeter() {
      const width = ui.cutMeter.clientWidth, height = ui.cutMeter.clientHeight;
      find.meterWidth = width; find.meterHeight = height; find.meterCtx = sizeCanvas(ui.cutMeter, width, height);
      find.meterImage = document.createElement("canvas");
      const ctx = sizeCanvas(find.meterImage, width, height), length = width - 16, center = width / 2;
      ctx.fillStyle = "#142535"; ctx.fillRect(8, 15, length, 10);
      ctx.strokeStyle = "#52697a55"; ctx.lineWidth = 1; ctx.strokeRect(8, 15, length, 10);
      for (let i = 0; i <= 10; i++) { ctx.fillStyle = "#647b905e"; ctx.fillRect(8 + length * i / 10, 29, 1, i % 5 ? 3 : 5); }
      const zone = length * stats.cutZoneWidth, ideal = length * stats.cutIdealHalfWidth * 2;
      ctx.shadowColor = "#55edc9"; ctx.shadowBlur = 7 * dpr; ctx.fillStyle = "#35cdb0";
      ctx.fillRect(center - zone / 2, 13, zone, 14);
      ctx.fillStyle = "#cbfff1"; ctx.shadowColor = "#a5ffdf"; ctx.fillRect(center - ideal / 2, 10, ideal, 20); ctx.shadowBlur = 0;
      drawCutMeter();
    }

    function drawCutMeter() {
      if (!find?.meterImage || ui.cutControls.hidden) return;
      const ctx = find.meterCtx, width = find.meterWidth, height = find.meterHeight;
      const position = find.stone.cut.phase === "result" ? find.stone.cut.position : find.marker, x = 8 + position * (width - 16);
      ctx.clearRect(0, 0, width, height); ctx.drawImage(find.meterImage, 0, 0, width, height);
      ctx.fillStyle = find.stone.cut.quality === "chip" ? "#ffa3af" : "#ffffff";
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 6 * dpr; ctx.fillRect(x - 1.5, 5, 3, 30);
      ctx.beginPath(); ctx.moveTo(x - 5, 2); ctx.lineTo(x + 5, 2); ctx.lineTo(x, 7); ctx.fill(); ctx.shadowBlur = 0;
    }

    function projectRockPoint(local) {
      const pose = rockPose(), scene = scenePose();
      return { x: sceneWidth / 2 + scene.x + (pose.x + local.x * pose.scale) * scene.scale, y: sceneHeight * 0.49 + scene.y + (pose.y + local.y * pose.scale) * scene.scale };
    }

    function sizeCanvas(canvas, width, height, pixelRatio = dpr) {
      canvas.width = Math.max(1, Math.round(width * pixelRatio));
      canvas.height = Math.max(1, Math.round(height * pixelRatio));
      const ctx = canvas.getContext("2d");
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      return ctx;
    }

    function mixColor(a, b, amount) {
      return "#" + [1, 3, 5].map(offset => Math.round(parseInt(a.slice(offset, offset + 2), 16) * (1 - amount) + parseInt(b.slice(offset, offset + 2), 16) * amount).toString(16).padStart(2, "0")).join("");
    }

    function depthPalette(depth) {
      const index = Math.max(0, DEPTH_PALETTES.findLastIndex(band => depth >= band.from));
      const from = DEPTH_PALETTES[index], to = DEPTH_PALETTES[index + 1];
      if (!to || depth <= from.from) return from;
      const t = (depth - from.from) / (to.from - from.from), blend = t * t * (3 - 2 * t);
      return { from: from.from, stone: mixColor(from.stone, to.stone, blend), layer: mixColor(from.layer, to.layer, blend), glow: mixColor(from.glow, to.glow, blend) };
    }

    function buildBoulder(size) {
      const { depth, zaboi, rock: { seed } } = saveState;
      const random = seededRandom(seed), palette = depthPalette(depth), faceColor = CONFIG.zaboi[zaboi].color;
      const hard = zaboi === "hard", crystal = zaboi === "crystal";
      const stone = hard ? mixColor(palette.stone, "#344762", 0.52) : crystal ? mixColor(palette.stone, "#422653", 0.55) : palette.stone;
      const radius = size / 2;
      const corners = hard ? 12 : crystal ? 15 : depth >= 11 ? 19 : 17;
      const points = Array.from({ length: corners }, (_, i) => {
        const angle = i / corners * Math.PI * 2 + (random() - 0.5) * 0.1;
        const length = radius * (0.85 + random() * 0.17) * (crystal && i % 3 === 0 ? 1.1 : depth >= 11 && i % 3 === 0 ? 0.86 : 1);
        return { x: Math.cos(angle) * length, y: Math.sin(angle) * length * (hard ? 0.68 : crystal ? 0.86 : 0.8) };
      });
      const outline = polygon(points);
      const box = boundsOf(points);
      const side = Math.ceil(size + 70);
      const canvas = document.createElement("canvas");
      const ctx = sizeCanvas(canvas, side, side);
      ctx.translate(side / 2, side / 2);
      const core = { x: -radius * 0.13, y: -radius * 0.16 };
      const gradient = ctx.createLinearGradient(-radius, -radius, radius * 0.8, radius);
      gradient.addColorStop(0, shade(stone, 0.10)); gradient.addColorStop(0.5, shade(stone, -0.23)); gradient.addColorStop(1, shade(stone, -0.65));
      ctx.fillStyle = gradient;
      ctx.fill(outline);
      ctx.save(); ctx.clip(outline);
      points.forEach((point, i) => {
        const next = points[(i + 1) % points.length];
        const middle = between(point, next, 0.5);
        const light = -(middle.x * 0.55 + middle.y * 0.8) / size;
        const face = polygon([core, point, next]);
        ctx.fillStyle = shade(stone, light * 0.7 + (random() - 0.5) * 0.19 - 0.13, 0.8);
        ctx.fill(face);
        ctx.strokeStyle = "#9daec211"; ctx.lineWidth = 0.8; ctx.stroke(face);
        if (i % 3 === 0) {
          ctx.fillStyle = "#090e171e";
          ctx.fill(polygon([point, next, between(core, middle, 0.45)]));
        }
      });
      for (let i = 0; i < 65 + Math.min(depth, 18) * 2; i++) {
        const point = interiorPoint(points, box, random);
        const r = 1 + random() * size * 0.012;
        ctx.fillStyle = random() > 0.6 ? "#a4b7c713" : "#050a1645";
        ctx.fill(polygon([{ x: point.x - r, y: point.y }, { x: point.x, y: point.y - r }, { x: point.x + r * 0.7, y: point.y + r * 0.6 }]));
      }
      if (hard) {
        for (let i = -3; i <= 3; i++) {
          const y = i * size * 0.1 + random() * size * 0.025;
          ctx.beginPath(); ctx.moveTo(box.left, y + size * 0.13); ctx.lineTo(-radius * 0.2, y + size * 0.02);
          ctx.lineTo(radius * 0.28, y + size * 0.01); ctx.lineTo(box.right, y - size * 0.17);
          ctx.strokeStyle = "#070e1ba8"; ctx.lineWidth = 4; ctx.stroke();
          ctx.strokeStyle = shade(faceColor, 0, 0.38); ctx.lineWidth = 0.95; ctx.stroke();
        }
      } else {
        for (let i = 0; i < (crystal ? 6 : 3); i++) {
          const point = crystal ? { x: (i - 2.5) * radius * 0.31, y: Math.sin(i * 1.8) * radius * 0.37 } : interiorPoint(points, box, random);
          ctx.save(); ctx.globalAlpha = crystal ? 0.9 : 0.45;
          const id = crystal ? ["amethyst", "cryolite", "sapphire"][i % 3] : depth >= 11 ? "obsidian" : "quartz";
          drawStone(ctx, mineralsById[id], { weight: 30, seed: (seed + i * 651) >>> 0 }, point.x, point.y, crystal ? size * (0.15 + random() * 0.15) : 7 + random() * 5);
          ctx.restore();
        }
      }
      if (!hard && depth >= 11) {
        ctx.strokeStyle = shade(palette.glow, 0.1, 0.5); ctx.lineWidth = 1.25;
        for (const index of [1, 7, 13]) {
          const bend = between(points[index], core, 0.56), end = between(core, points[(index + 5) % corners], 0.75);
          ctx.beginPath(); ctx.moveTo(points[index].x, points[index].y); ctx.lineTo(bend.x, bend.y); ctx.lineTo(end.x, end.y); ctx.stroke();
        }
      }
      ctx.restore();
      ctx.lineJoin = "round"; ctx.lineWidth = 1.2;
      ctx.strokeStyle = shade(crystal ? faceColor : palette.glow, 0.45, crystal ? 0.8 : 0.46);
      ctx.shadowColor = crystal ? faceColor : palette.glow; ctx.shadowBlur = (crystal ? 12 : 5) * dpr; ctx.stroke(outline);
      const crackRandom = seededRandom(seed ^ 0x4c71b239);
      const cracks = [11, 2, 6].map(index => {
        const start = points[index], end = { x: (crackRandom() - 0.5) * radius * 0.2, y: (crackRandom() - 0.5) * radius * 0.2 };
        const joints = [start, ...[0.23, 0.46, 0.72, 1].map(amount => {
          const point = between(start, end, amount);
          return { x: point.x + (crackRandom() - 0.5) * radius * 0.14, y: point.y + (crackRandom() - 0.5) * radius * 0.12 };
        })];
        const path = new Path2D();
        path.moveTo(start.x, start.y);
        joints.slice(1).forEach(point => path.lineTo(point.x, point.y));
        for (const joint of [1, 3]) {
          const branch = between(joints[joint], points[(index + joint + 2) % points.length], 0.30);
          const bend = between(joints[joint], branch, 0.5);
          path.moveTo(joints[joint].x, joints[joint].y);
          path.lineTo(bend.x + radius * 0.04, bend.y - radius * 0.025);
          path.lineTo(branch.x, branch.y);
        }
        return path;
      });
      return { canvas, side, size, points, outline, box, cracks };
    }

    function buildCave(depth, zaboi = saveState.zaboi) {
      const canvas = document.createElement("canvas"), ctx = sizeCanvas(canvas, sceneWidth, sceneHeight);
      const palette = depthPalette(depth), random = seededRandom(80331 + palette.from * 719);
      const face = CONFIG.zaboi[zaboi].color, layer = zaboi === "soft" ? palette.layer : mixColor(palette.layer, face, .14);
      const light = zaboi === "soft" ? palette.glow : mixColor(palette.glow, face, .24);
      const cx = sceneWidth / 2, cy = sceneHeight * 0.49, floor = cy + boulder.size * 0.38 + 12;
      const background = ctx.createLinearGradient(0, 0, 0, sceneHeight);
      background.addColorStop(0, "#080d16"); background.addColorStop(1, shade(layer, -0.57));
      ctx.fillStyle = background; ctx.fillRect(0, 0, sceneWidth, sceneHeight);
      const count = 9 + Math.min(palette.from, 14) * 2, spacing = (floor + 70) / count;
      for (let i = 0; i < count; i++) {
        const y = -35 + i * spacing;
        const ridge = Array.from({ length: 7 }, (_, j) => ({ x: -20 + j / 6 * (sceneWidth + 40), y: y + (random() - 0.5) * spacing * 0.48 }));
        const bottom = ridge.map(point => ({ x: point.x, y: point.y + spacing * (1.05 + random() * 0.2) })).reverse();
        ctx.fillStyle = shade(layer, (random() - 0.5) * 0.4, 0.42);
        ctx.fill(polygon([...ridge, ...bottom]));
        ctx.beginPath(); ctx.moveTo(ridge[0].x, ridge[0].y);
        ridge.slice(1).forEach(point => ctx.lineTo(point.x, point.y));
        ctx.strokeStyle = shade(light, 0, i % 3 === 0 ? 0.09 : 0.04); ctx.lineWidth = 1; ctx.stroke();
      }
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, boulder.size * 0.85);
      glow.addColorStop(0, shade(light, 0, 0.09)); glow.addColorStop(1, shade(light, 0, 0));
      ctx.fillStyle = glow; ctx.fillRect(0, 0, sceneWidth, sceneHeight);
      ctx.fillStyle = "#04081085";
      ctx.fill(polygon([{ x: 0, y: 0 }, { x: sceneWidth * 0.13, y: 0 }, { x: sceneWidth * 0.05, y: floor * 0.6 }, { x: 0, y: floor }]));
      ctx.fill(polygon([{ x: sceneWidth, y: 0 }, { x: sceneWidth * 0.92, y: 0 }, { x: sceneWidth * 0.95, y: floor * 0.75 }, { x: sceneWidth, y: floor }]));
      const radius = Math.min(sceneWidth / 2 - 9, boulder.size * 0.67);
      const ledge = [{ x: cx - radius, y: floor + 5 }, { x: cx - radius * 0.65, y: floor - 10 }, { x: cx + radius * 0.68, y: floor - 7 }, { x: cx + radius, y: floor + 5 }, { x: cx + radius * 0.75, y: floor + 14 }, { x: cx - radius * 0.78, y: floor + 16 }];
      ctx.fillStyle = shade(palette.stone, -0.69);
      ctx.fill(polygon([ledge[0], ledge[3], { x: cx + radius * 0.84, y: floor + 37 }, { x: cx - radius * 0.85, y: floor + 40 }]));
      ctx.fillStyle = shade(palette.stone, -0.43); ctx.fill(polygon(ledge));
      ctx.strokeStyle = shade(palette.glow, 0, 0.11); ctx.lineWidth = 1; ctx.stroke(polygon(ledge));
      for (let i = 0; i < 7; i++) {
        const x = cx - radius * 0.8 + i / 7 * radius * 1.6;
        ctx.fillStyle = shade(palette.stone, -0.55 - random() * 0.3);
        ctx.fill(polygon([{ x, y: floor + 12 }, { x: x + radius * 0.27, y: floor + 9 }, { x: x + radius * 0.16, y: floor + 34 + random() * 8 }]));
      }
      ctx.fillStyle = "#02050ab0"; ctx.beginPath(); ctx.ellipse(cx, floor, boulder.size * 0.40, boulder.size * 0.045, 0, 0, Math.PI * 2); ctx.fill();
      return canvas;
    }

    function paintCave(ctx) {
      const px = reduceMotion ? 0 : parallax.x, py = reduceMotion ? 0 : parallax.y;
      if (px || py) { ctx.save(); ctx.fillStyle = "#070b12"; ctx.fillRect(0, 0, sceneWidth, sceneHeight); ctx.translate(px, py); }
      const t = caveTransition && !reduceMotion ? easeOut(Math.min(1, caveTransition.elapsed / transitionSeconds)) : 1;
      if (t < 1) {
        ctx.drawImage(caveTransition.canvas, 0, 0, sceneWidth, sceneHeight);
        ctx.globalAlpha = t;
      }
      ctx.drawImage(cave, 0, caveTransition?.travel ? 12 * (1 - t) : 0, sceneWidth, sceneHeight);
      ctx.globalAlpha = 1;
      if (px || py) ctx.restore();
    }

    function transitionCave(fromDepth, fromZaboi = saveState.zaboi) {
      let previous = cave;
      if (!reduceMotion && caveTransition) {
        previous = document.createElement("canvas");
        paintCave(sizeCanvas(previous, sceneWidth, sceneHeight));
      }
      caveTransition = reduceMotion ? null : { canvas: previous, fromDepth, fromZaboi, travel: fromDepth !== saveState.depth, elapsed: 0 };
      cave = buildCave(saveState.depth);
    }

    function buildAtmosphere() {
      vignette = document.createElement("canvas");
      const ctx = sizeCanvas(vignette, sceneWidth, sceneHeight), cx = sceneWidth / 2, cy = sceneHeight * 0.49;
      const edge = ctx.createRadialGradient(cx, cy, Math.min(sceneWidth, sceneHeight) * 0.18, cx, cy, Math.max(sceneWidth, sceneHeight) * 0.65);
      edge.addColorStop(0, "#02050a00"); edge.addColorStop(0.6, "#02050a35"); edge.addColorStop(1, "#02050aca");
      ctx.fillStyle = edge; ctx.fillRect(0, 0, sceneWidth, sceneHeight);
      mist = document.createElement("canvas");
      const fogCtx = sizeCanvas(mist, sceneWidth + 60, 100), radius = (sceneWidth + 60) * 0.6;
      fogCtx.translate((sceneWidth + 60) / 2, 58); fogCtx.scale(1, 0.18);
      const fog = fogCtx.createRadialGradient(0, 0, 0, 0, 0, radius);
      fog.addColorStop(0, "#8ba8c02b"); fog.addColorStop(0.55, "#667f9e12"); fog.addColorStop(1, "#667f9e00");
      fogCtx.fillStyle = fog; fogCtx.fillRect(-radius, -radius, radius * 2, radius * 2);
      dustImage = document.createElement("canvas");
      const dustCtx = sizeCanvas(dustImage, 128, 128), dust = dustCtx.createRadialGradient(64, 64, 0, 64, 64, 62);
      dust.addColorStop(0, "#a2b3c76b"); dust.addColorStop(0.4, "#8196ae35"); dust.addColorStop(1, "#8196ae00");
      dustCtx.fillStyle = dust; dustCtx.fillRect(0, 0, 128, 128);
    }

    function rebuildBoulder() {
      const { paddingLeft, paddingRight, paddingTop, paddingBottom } = getComputedStyle(ui.game);
      const width = sceneWidth - 2 * Math.max(parseFloat(paddingLeft), parseFloat(paddingRight));
      const height = sceneHeight - 2 * Math.max(parseFloat(paddingTop), parseFloat(paddingBottom));
      boulder = buildBoulder(Math.max(1, Math.min(width, height, ui.stage.clientHeight) * 0.9));
      boulder.auras = Object.fromEntries(rarityOrder.slice(1).map(rarity => {
        const glow = sceneCtx.createRadialGradient(sceneWidth / 2, sceneHeight * 0.49, 0, sceneWidth / 2, sceneHeight * 0.49, boulder.size * 0.95);
        glow.addColorStop(0, shade(CONFIG.rarities[rarity].color, 0.1, 0.20)); glow.addColorStop(0.4, shade(CONFIG.rarities[rarity].color, 0, 0.08)); glow.addColorStop(1, shade(CONFIG.rarities[rarity].color, 0, 0));
        return [rarity, glow];
      }));
    }

    function rockPose() {
      const amount = impact / 0.14;
      const motion = reduceMotion ? 0 : 1, arrival = reduceMotion ? 0 : Math.pow(spawnRemaining / 0.26, 3);
      const restingY = boulder ? boulder.size * 0.38 + 7 - boulder.box.bottom : 0;
      const recoil = amount > 0 ? Math.exp(-(1 - amount) * 6) * Math.cos((1 - amount) * 26) : 0;
      return { x: recoil * 3.2 * impactStrength * motion, y: restingY + recoil * 2 * impactStrength * motion + 12 * arrival, scale: 1 - 0.025 * amount * motion };
    }

    function scenePose() {
      const amount = reduceMotion ? 0 : Math.min(1, screenShake / 0.1) ** 2;
      return { x: Math.sin(clock * 190) * 1.5 * amount, y: Math.cos(clock * 170) * amount, scale: 1 + 0.05 * zoomRemaining / 0.15 * (reduceMotion ? 0 : 1) };
    }

    function renderDrone(ctx, behind) {
      if (!stats.drillEnabled) return;
      for (let index = 0; index < stats.drillCount; index++) renderDrill(ctx, behind, index);
    }

    function renderDrill(ctx, behind, index) {
      const angle = (reduceMotion ? 0 : clock * 0.9) - 1.8 + index * Math.PI, cx = sceneWidth / 2, cy = sceneHeight * 0.49;
      const orbit = { x: cx + Math.cos(angle) * (boulder.size * 0.58 + 14), y: cy + Math.sin(angle) * boulder.size * 0.30 };
      const local = drillTarget(index), pose = rockPose();
      const target = { x: cx + pose.x + local.x * pose.scale, y: cy + pose.y + local.y * pose.scale };
      const elapsed = index === 0 ? drillElapsed : drillElapsed2, hit = index === 0 ? drillHit : drillHit2;
      const approach = saveState.rock.hp > 0 ? Math.max(0, (elapsed / stats.drillPeriod - 0.88) / 0.12) : 0;
      const lunge = reduceMotion ? 0 : Math.min(1, Math.max(approach, hit / 0.18));
      const point = between(orbit, target, lunge);
      if ((point.y < cy) !== behind) return;
      ctx.save(); ctx.translate(point.x, point.y); ctx.rotate(Math.sin(angle) * 0.25 + lunge * 0.6);
      ctx.globalAlpha = behind ? 0.65 : 1;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.shadowColor = index === 0 ? "#22e0ff" : "#7de3bd"; ctx.shadowBlur = 6 * dpr;
      ctx.strokeStyle = index === 0 ? "#65e8ff" : "#7de3bd"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-14, 5); ctx.lineTo(-8, 3); ctx.moveTo(8, 3); ctx.lineTo(14, 5); ctx.stroke();
      ctx.fillStyle = "#163e55";
      const body = polygon([{ x: 0, y: -3 }, { x: 7, y: 3 }, { x: 4, y: 9 }, { x: -4, y: 9 }, { x: -7, y: 3 }]);
      ctx.fill(body); ctx.stroke(body); ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(-5, 13); ctx.lineTo(5, -7); ctx.strokeStyle = "#93b7cd"; ctx.lineWidth = 2.2; ctx.stroke();
      const head = polygon([{ x: -9, y: -4 }, { x: -3, y: -10 }, { x: 6, y: -9 }, { x: 13, y: -3 }, { x: 5, y: -6 }, { x: -2, y: -7 }]);
      ctx.fillStyle = "#33bdd4"; ctx.fill(head); ctx.strokeStyle = "#c1f9ff"; ctx.lineWidth = 0.7; ctx.stroke(head);
      ctx.fillStyle = "#b4f9ff"; ctx.fillRect(-1, 2, 2, 2);
      ctx.restore();
    }

    function renderScene() {
      const ctx = sceneCtx;
      ctx.clearRect(0, 0, sceneWidth, sceneHeight);
      if (!boulder || !cave) return;
      const cx = sceneWidth / 2, cy = sceneHeight * 0.49;
      const scene = scenePose(), motionClock = reduceMotion ? 0 : clock;
      paintCave(ctx);
      ctx.save(); ctx.translate(cx + scene.x, cy + scene.y); ctx.scale(scene.scale, scene.scale); ctx.translate(-cx, -cy);
      renderMotes(ctx, false);
      if (rarePulse && !reduceMotion) {
        ctx.globalAlpha = Math.sin(Math.PI * rarePulse.elapsed / 0.7);
        ctx.fillStyle = boulder.auras[rarePulse.rarity]; ctx.fillRect(0, 0, sceneWidth, sceneHeight);
        ctx.globalAlpha = 1;
      }
      renderDrone(ctx, true);
      const pose = rockPose();
      ctx.save();
      ctx.translate(cx + pose.x, cy + pose.y); ctx.scale(pose.scale, pose.scale);
      const visibility = saveState.rock.hp > 0 ? (reduceMotion ? 1 : 1 - Math.pow(spawnRemaining / 0.26, 3)) : (reduceMotion ? 0 : breakFlash / 0.15);
      if (visibility > 0) {
        const switchT = zaboiTransition && !reduceMotion ? easeOut(Math.min(1, zaboiTransition.elapsed / transitionSeconds)) : 1;
        const previous = zaboiTransition?.previous;
        if (switchT < 1 && previous) {
          ctx.globalAlpha = 1 - switchT;
          const lastY = previous.size * .38 + 7 - previous.box.bottom;
          paintBoulder(ctx, previous, zaboiTransition.cracks, lastY - pose.y - 8 * switchT);
        }
        ctx.globalAlpha = visibility * switchT;
        paintBoulder(ctx, boulder, crackVisual, 10 * (1 - switchT));
      }
      if (breakFlash > 0 && !reduceMotion) {
        ctx.globalAlpha = breakFlash / 0.15;
        ctx.strokeStyle = "#c9faff"; ctx.lineWidth = 3;
        ctx.stroke(boulder.outline);
      }
      ctx.restore();
      ripples.forEach(ripple => {
        const t = ripple.age / ripple.life, radius = 8 + t * 38;
        ctx.save();
        ctx.globalAlpha = (1 - t) ** 2 * .55;
        ctx.strokeStyle = ripple.color; ctx.lineWidth = 2.2 * (1 - t) + .4;
        ctx.beginPath(); ctx.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = (1 - t) ** 2 * .3;
        ctx.drawImage(dustImage, ripple.x - radius, ripple.y - radius, radius * 2, radius * 2);
        ctx.restore();
      });
      if (!reduceMotion) {
        dustClouds.forEach(cloud => {
          const t = cloud.age / 0.4, width = (boulder.size * 0.6 + t * 90) * cloud.scale, height = width * 0.5;
          ctx.save(); ctx.globalAlpha = (1 - t) ** 2 * cloud.scale * .75;
          ctx.drawImage(dustImage, cloud.x - width / 2, cloud.y - height / 2 + t * 20, width, height);
          ctx.restore();
        });
        particles.forEach(particle => {
          ctx.save(); ctx.translate(particle.x, particle.y); ctx.rotate(particle.angle); ctx.scale(particle.size, particle.size);
          ctx.globalAlpha = 1 - particle.age / particle.life;
          ctx.fillStyle = "#8793a5"; ctx.fill(chipPath);
          ctx.strokeStyle = "#c0c9d6"; ctx.lineWidth = 0.65 / particle.size; ctx.stroke(chipPath);
          ctx.restore();
        });
        swings.forEach(swing => {
          const t = swing.age / 0.1;
          ctx.save(); ctx.translate(swing.x, swing.y); ctx.rotate(swing.angle);
          ctx.globalAlpha = (1 - t) ** 2 * .42; ctx.drawImage(dustImage, -16, -16, 32, 32);
          ctx.globalAlpha = 1 - t; ctx.strokeStyle = swing.color; ctx.lineWidth = 2.3; ctx.lineCap = "round";
          ctx.beginPath(); ctx.arc(-13, -10, 29, -1.3 + t * 1.6, 0.2 + t * 1.6); ctx.stroke();
          ctx.lineWidth = 1.2; ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const angle = i * Math.PI / 2 + 0.5, near = 2 + t * 5, far = 7 + t * 8;
            ctx.moveTo(Math.cos(angle) * near, Math.sin(angle) * near); ctx.lineTo(Math.cos(angle) * far, Math.sin(angle) * far);
          }
          ctx.stroke();
          ctx.restore();
        });
      }
      renderDrone(ctx, false);
      renderMotes(ctx, true);
      ctx.drawImage(mist, -30 + Math.sin(motionClock * 0.17) * 14 + (reduceMotion ? 0 : parallax.x * 1.4), cy + boulder.size * 0.38 - 38 + (reduceMotion ? 0 : parallax.y * 1.2), sceneWidth + 60, 100);
      ctx.drawImage(vignette, 0, 0, sceneWidth, sceneHeight);
      ctx.restore();
    }

    function paintBoulder(ctx, rock, stage, y) {
      ctx.drawImage(rock.canvas, -rock.side / 2, y - rock.side / 2, rock.side, rock.side);
      if (!stage) return;
      const whole = Math.floor(stage), fraction = stage - whole, count = Math.min(rock.cracks.length, Math.ceil(stage)), baseAlpha = ctx.globalAlpha;
      ctx.save(); ctx.translate(0, y); ctx.clip(rock.outline); ctx.lineJoin = "round"; ctx.lineCap = "round";
      for (let i = 0; i < count; i++) {
        const partial = i < whole ? 1 : fraction;
        if (partial <= 0.02) continue;
        ctx.globalAlpha = baseAlpha * partial;
        const crack = rock.cracks[i];
        ctx.strokeStyle = "#020610ef"; ctx.lineWidth = 2.8; ctx.stroke(crack);
        ctx.save(); ctx.translate(0.8, -0.6);
        ctx.strokeStyle = "#93bad483"; ctx.lineWidth = 0.9; ctx.stroke(crack); ctx.restore();
      }
      ctx.restore();
    }

    function renderMotes(ctx, near) {
      if (reduceMotion) return;
      const drift = clock * (near ? 1.6 : .6), split = 10;
      ctx.fillStyle = "#91b2ca";
      for (let i = near ? split : 0, end = near ? motes.length : split; i < end; i++) {
        const mote = motes[i], size = mote.size * (near ? 1.15 : .8);
        const x = ((mote.x + drift * mote.speed) % 1) * sceneWidth + Math.sin(drift * .3 + mote.phase) * 5;
        const y = (0.1 + ((mote.y + drift * mote.speed * .18) % 1) * .72) * sceneHeight;
        ctx.globalAlpha = mote.alpha * (near ? .6 : .5);
        ctx.fillRect(x, y, size, size);
      }
      const fall = (clock + 4) % 9;
      if (near && fall < .85) {
        const mote = motes[Math.floor((clock + 4) / 9) % motes.length];
        ctx.save(); ctx.translate(sceneWidth * mote.x, sceneHeight * (.08 + fall ** 2 * .65));
        ctx.rotate(mote.phase + fall * 4); ctx.scale(2, 2);
        ctx.globalAlpha = Math.sin(Math.PI * fall / .85) * .21; ctx.fill(chipPath); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    function resize() {
      resizeFrame = 0;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      sceneWidth = Math.max(1, ui.scene.clientWidth); sceneHeight = Math.max(1, ui.scene.clientHeight);
      sizeCanvas(ui.scene, sceneWidth, sceneHeight);
      rebuildBoulder();
      if (caveTransition) caveTransition.canvas = buildCave(caveTransition.fromDepth, caveTransition.fromZaboi);
      cave = buildCave(saveState.depth);
      buildAtmosphere();
      showcaseCanvases.forEach((canvas, stone) => drawShowcaseStone(stone, canvas));
      if (!ui.museumOverlay.hidden) museumCanvases.forEach((canvas, mineral) => drawMuseumStone(mineral, canvas));
      drawFindStone(); scaleSkillTree();
      positionAchievementToasts();
      renderScene();
    }

    function scheduleResize() {
      if (!resizeFrame && !document.hidden) resizeFrame = requestAnimationFrame(resize);
    }

    function watchPixelRatio() {
      matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener("change", () => { scheduleResize(); watchPixelRatio(); }, { once: true });
    }
