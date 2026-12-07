    "use strict";

    (() => {
      const rules = CONFIG.expedition;
      const crystalColors = ["#7de3bd", "#b99aff", "#ffe093"];
      const overlay = document.getElementById("expedition-overlay"), opener = document.getElementById("open-expedition");
      const badge = document.getElementById("expedition-dot"), close = document.getElementById("close-expedition");
      const start = document.getElementById("expedition-start"), tap = document.getElementById("expedition-tap");
      const time = document.getElementById("expedition-time"), distance = document.getElementById("expedition-distance");
      const best = document.getElementById("expedition-best"), status = document.getElementById("expedition-status");
      const canvas = document.getElementById("expedition-canvas"), ctx = canvas?.getContext("2d");
      let run = null, result = null, timer;
      let frame = 0, last = 0, visual = 0, push = 0, chips = [];
      screens.push(overlay);

      function fitCanvas() {
        const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
        const pixelW = Math.round(w * dpr), pixelH = Math.round(h * dpr);
        if (canvas.width !== pixelW) canvas.width = pixelW;
        if (canvas.height !== pixelH) canvas.height = pixelH;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return [w, h];
      }

      function burst(count, color = "#dca473") {
        if (!ctx || reduceMotion) return;
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (chips.length + count > 80) chips.splice(0, chips.length + count - 80);
        for (let i = 0; i < count; i++) {
          const angle = i * Math.PI * 2 / count + Math.random() * .8, speed = 80 + Math.random() * 200;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          chips.push({ x: w * (.5 + dx * .12), y: h * (.47 + dy * .1), vx: dx * speed, vy: dy * speed - 40,
            angle, color, size: 2 + Math.random() * 6, life: .28 + Math.random() * .34 });
        }
      }

      function startLoop() {
        if (ctx && !frame && !overlay.hidden && !document.hidden) frame = requestAnimationFrame(drawCave);
      }

      function stopLoop() {
        if (frame) cancelAnimationFrame(frame);
        frame = last = visual = push = 0;
        chips.length = 0;
        overlay.classList.remove("is-running");
      }

      function drawCave(now) {
        frame = 0;
        if (document.hidden) { last = 0; return; }
        if (overlay.hidden) { stopLoop(); return; }
        const [w, h] = fitCanvas();
        if (!w || !h) { last = 0; return; }
        const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
        last = now;
        const meters = run?.meters ?? result?.meters ?? 0;
        if (reduceMotion) {
          visual = meters; push = 0; chips.length = 0;
        } else {
          visual += (meters - visual) * (1 - Math.exp(-15 * dt));
          if (Math.abs(meters - visual) < .01) visual = meters;
          push *= Math.exp(-9 * dt);
          if (push < .01) push = 0;
        }

        const cx = w * .5 + Math.sin(now * .08) * push * 3, cy = h * .47 + Math.cos(now * .06) * push * 2;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * .72);
        glow.addColorStop(0, "#49363a"); glow.addColorStop(1, "#131018");
        ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

        const phase = visual / 12, layer = Math.floor(phase), span = Math.min(w, h);
        for (let i = 0; i < 9; i++) {
          // Keep each ridge's shape as it moves from the far end to the foreground.
          const rock = layer + i, depth = rock - phase, scale = .70 ** depth * (1 + push * .11);
          const rx = w * scale * .85, ry = h * scale * .72;
          const x = cx + Math.sin(rock * 2.1) * rx * .07, y = cy + Math.cos(rock * 1.7) * ry * .07;
          const light = Math.max(0, 1 - depth / 8);
          const crystalVertex = (rock * 7 + 3) % 24;
          let crystalX, crystalY;
          ctx.beginPath();
          for (let j = 0; j < 24; j++) {
            const angle = j * Math.PI / 12;
            const edge = 1 + Math.sin(j * 2.4 + rock * 3.7) * .09 + Math.cos(angle * 3 + rock * 1.1) * .07;
            const px = x + Math.cos(angle) * rx * edge, py = y + Math.sin(angle) * ry * edge;
            if (j === crystalVertex) { crystalX = px; crystalY = py; }
            if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          const face = ctx.createLinearGradient(x - rx * .7, y - ry * .6, x + rx * .7, y + ry * .7);
          face.addColorStop(0, `rgb(${13 + 98 * light}, ${16 + 63 * light}, ${24 + 43 * light})`);
          face.addColorStop(1, `rgb(${13 + 18 * light}, ${16 + 26 * light}, ${24 + 38 * light})`);
          ctx.fillStyle = face; ctx.fill();
          ctx.strokeStyle = `rgba(232, 182, 132, ${light * .38})`;
          ctx.lineWidth = .8 + light * 1.6; ctx.stroke();

          const size = span * scale * .15;
          ctx.save();
          ctx.translate(crystalX, crystalY);
          ctx.rotate(Math.atan2(y - crystalY, x - crystalX));
          ctx.globalAlpha = Math.min(.92, light * 1.2);
          ctx.shadowColor = ctx.fillStyle = crystalColors[rock % crystalColors.length];
          ctx.shadowBlur = 2 + light * 5;
          ctx.beginPath();
          for (let side = -1; side <= 1; side++) {
            const offset = side * size, length = size * (side ? .72 : 1);
            ctx.moveTo(0, offset * .08);
            ctx.lineTo(length * .4, offset * .22 - length * .13);
            ctx.lineTo(length, offset * .54);
            ctx.lineTo(length * .37, offset * .30 + length * .13);
            ctx.closePath();
          }
          ctx.fill(); ctx.restore();
        }

        const crystalFlash = run && !reduceMotion ? 1 - Math.max(0, now - run.crystalAt) / 600 : 0;
        if (crystalFlash > 0) {
          const color = crystalColors[run.crystals - 1];
          const flare = ctx.createRadialGradient(cx, cy, 0, cx, cy, span * (.6 - .38 * crystalFlash));
          flare.addColorStop(0, color); flare.addColorStop(1, color + "00");
          ctx.globalAlpha = crystalFlash * .5;
          ctx.fillStyle = flare; ctx.fillRect(0, 0, w, h);
          ctx.globalAlpha = 1;
        }

        for (let i = chips.length - 1; i >= 0; i--) {
          const chip = chips[i];
          chip.life -= dt;
          if (chip.life <= 0) { chips.splice(i, 1); continue; }
          chip.x += chip.vx * dt; chip.y += chip.vy * dt; chip.vy += 440 * dt; chip.angle += 7 * dt;
          const s = chip.size;
          ctx.save();
          ctx.translate(chip.x, chip.y); ctx.rotate(chip.angle);
          ctx.globalAlpha = Math.min(1, chip.life * 4);
          ctx.fillStyle = chip.color;
          ctx.beginPath(); ctx.moveTo(-s, s * .5); ctx.lineTo(s * .18, -s); ctx.lineTo(s, s * .75); ctx.closePath(); ctx.fill();
          ctx.restore();
        }

        const shade = ctx.createLinearGradient(0, 0, 0, h);
        shade.addColorStop(0, "#08070ee8"); shade.addColorStop(.31, "#08070e00");
        shade.addColorStop(.67, "#08070e00"); shade.addColorStop(1, "#08070ef5");
        ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);

        if (visual !== meters || push || chips.length || crystalFlash > 0) startLoop();
        else last = 0;
      }

      function localDay() {
        const date = new Date(), pad = value => String(value).padStart(2, "0");
        return `${String(date.getFullYear()).padStart(4, "0")}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
      }

      const usedToday = () => saveState.expedition.day >= localDay();

      function rewardFor(meters, { depth, prestigeCount }) {
        const coins = Math.max(rules.minCoins, Math.round((rules.baseCoins + rules.prestigeCoins * prestigeCount)
          * meters / 100 * (1 + Math.min(rules.depthCap, depth) * rules.depthStep) * rules.coinBonus));
        const crystals = prestigeCount > 0 ? rules.crystalDistances.filter(limit => meters >= limit).length : 0;
        const dust = depth >= CONFIG.artifactDust.minDepth ? Math.min(rules.dustCap, Math.floor(meters / rules.dustStep)) : 0;
        return { coins, crystals, dust };
      }

      function updateDock() {
        badge.hidden = usedToday();
        opener.title = t(badge.hidden ? "expedition.used" : "expedition.ready");
      }

      function renderProgress() {
        const now = performance.now();
        const seconds = run ? Math.max(0, Math.ceil((run.endsAt - now) / 1000)) : result ? 0 : rules.seconds;
        const clock = t("expedition.time", { seconds });
        const path = t("expedition.distance", { meters: priceFormatter.format(run?.meters ?? result?.meters ?? 0) });
        if (time.textContent !== clock) time.textContent = clock;
        if (distance.textContent !== path) distance.textContent = path;
        const message = run ? t(now - run.crystalAt < 1200 ? "expedition.crystalFound" : "expedition.active") : result
          ? t("expedition.reward", { coins: priceFormatter.format(result.coins) })
            + t("expedition.crystals", { count: result.crystals }) + t("expedition.dust", { count: result.dust })
          : t(start.disabled ? "expedition.used" : "expedition.ready");
        if (status.textContent !== message) status.textContent = message;
      }

      function render() {
        if (overlay.hidden) return;
        start.disabled = usedToday();
        start.hidden = close.disabled = !!run;
        tap.hidden = !run;
        renderProgress();
        best.textContent = t("expedition.best", { meters: priceFormatter.format(saveState.expedition.best) });
      }

      function finishRun() {
        const { meters } = run, { coins, crystals, dust } = rewardFor(meters, saveState);
        run = null;
        overlay.classList.remove("is-running");
        push = .18;
        const oldCrystals = saveState.crystals;
        saveState.crystals = Math.min(Number.MAX_SAFE_INTEGER, oldCrystals + crystals);
        saveState.artifactDust = Math.min(Number.MAX_SAFE_INTEGER, saveState.artifactDust + dust);
        saveState.expedition.best = Math.max(saveState.expedition.best, meters);
        result = { meters, coins, crystals: saveState.crystals - oldCrystals, dust };
        creditCoins(coins);
        if (dust > 0) notifyArtifactDust();
        animateCoins(); checkAchievements(); updateControls(); updateBestDisplay(); persistSave(false, true);
        render();
        revealItem(status);
        startLoop();
        if (!overlay.inert) close.focus({ preventScroll: true });
      }

      function tick() {
        if (overlay.hidden) { clearInterval(timer); return; }
        if (run) {
          if (performance.now() >= run.endsAt) finishRun();
          else renderProgress();
        } else if (start.disabled !== usedToday()) {
          updateDock(); render();
        }
      }

      function closeExpedition() {
        if (run || overlay.hidden || overlay.inert) return;
        clearInterval(timer);
        stopLoop();
        closeScreen(overlay); opener.focus({ preventScroll: true });
      }

      opener.addEventListener("click", () => {
        if (worldPaused()) return;
        openScreen(overlay); overlay.querySelector(".expedition-content").scrollTop = 0;
        visual = result?.meters ?? 0;
        startLoop();
        updateDock(); render(); close.focus({ preventScroll: true });
        timer = setInterval(tick, 250);
      });
      close.addEventListener("overlaypress", closeExpedition);
      start.addEventListener("overlaypress", () => {
        if (run || overlay.hidden || overlay.inert) return;
        const day = localDay();
        if (saveState.expedition.day >= day) return;
        saveState.expedition.day = day;
        persistSave(false, true);
        result = null;
        run = { endsAt: performance.now() + rules.seconds * 1000, meters: 0, crystals: 0, crystalAt: -Infinity };
        visual = 0; push = 1; chips = [];
        overlay.classList.add("is-running");
        startLoop();
        updateDock(); render(); tap.focus();
      });
      tap.addEventListener("overlaypress", () => {
        if (!run || overlay.hidden || overlay.inert) return;
        const now = performance.now();
        if (now >= run.endsAt) { finishRun(); return; }
        run.meters += 1 + Math.floor(Math.random() * rules.metersPerTap);
        push = Math.min(1.4, push + .7);
        if (saveState.prestigeCount > 0 && run.crystals < rules.crystalDistances.length
          && run.meters >= rules.crystalDistances[run.crystals]) {
          run.crystalAt = now;
          run.crystals++;
          burst(8, crystalColors[run.crystals - 1]);
        } else burst(7);
        startLoop();
        renderProgress();
      });
      document.addEventListener("keydown", event => {
        if (overlay.hidden || overlay.inert) return;
        if (event.key === "Escape") { event.preventDefault(); closeExpedition(); }
        else if (event.repeat && (event.key === " " || event.key === "Enter")) event.preventDefault();
      });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) { cancelAnimationFrame(frame); frame = last = 0; }
        else { updateDock(); tick(); startLoop(); }
      });
      motionPreference.addEventListener("change", startLoop);
      window.addEventListener("resize", startLoop);

      window.MineExpedition = {
        updateDock, render,
        reset() { clearInterval(timer); run = result = null; stopLoop(); }
      };
      updateDock();

      if (DEBUG) {
        const first = { depth: 1, prestigeCount: 0 }, veteran = { depth: 41, prestigeCount: 1 };
        const deep = { ...first, depth: CONFIG.artifactDust.minDepth };
        console.assert(rewardFor(0, first).coins === 10 && rewardFor(100, first).coins === 224
          && rewardFor(500, veteran).coins === 8700, "Монеты экспедиции");
        console.assert(rewardFor(1000, first).crystals === 0
          && [249, 250, 499, 500, 999, 1000].map(meters => rewardFor(meters, veteran).crystals).join() === "0,1,1,2,2,3",
        "Пороги кристаллов экспедиции");
        console.assert(rewardFor(1200, { ...deep, depth: deep.depth - 1 }).dust === 0
          && [299, 300, 599, 600, 899, 900, 1199, 1200, 1500].map(meters => rewardFor(meters, deep).dust).join() === "0,1,1,2,2,3,3,4,4",
        "Пороги пыли экспедиции");
      }
    })();
