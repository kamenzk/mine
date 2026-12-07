    "use strict";

    window.MineTutorial = (() => {
      const events = { find: "hit", sold: "sell", tree: "tree", bought: "buy" };
      const bubble = document.createElement("aside"), ring = document.createElement("div");
      bubble.className = "tutorial-bubble"; bubble.hidden = true;
      bubble.innerHTML = '<p role="status"></p><button type="button"></button><button type="button" class="tutorial-ok" hidden></button>';
      const [message, skip, okay] = bubble.children;
      setMessage(skip, () => t("tutorial.skip")); setMessage(okay, () => t("tutorial.ok"));
      ring.className = "tutorial-ring"; ring.hidden = true; ring.setAttribute("aria-hidden", "true");
      document.body.append(ring, bubble);

      let frame = 0;
      const changes = new MutationObserver(schedule), sizes = new ResizeObserver(schedule);

      function schedule() {
        if (!frame && !saveState.tutorial.done) frame = requestAnimationFrame(position);
      }

      function hide() {
        bubble.hidden = ring.hidden = true;
      }

      function refresh() {
        const active = !saveState.tutorial.done;
        document.body.classList.toggle("tutorial-active", active);
        changes.disconnect(); sizes.disconnect();
        if (!active) { hide(); return; }
        for (const overlay of [...screens, ui.skillLayer]) changes.observe(overlay, { attributeFilter: ["class", "hidden", "inert"] });
        for (const el of [ui.treeWorld, ui.achievementToasts]) changes.observe(el, { attributeFilter: ["style"] });
        changes.observe(ui.findPrimary, { attributeFilter: ["hidden"] });
        changes.observe(ui.findSell, { attributeFilter: ["disabled"] });
        for (const el of [ui.stage, ui.findCard, ui.wallet, ui.treeCoins, ui.achievementToasts]) sizes.observe(el);
        schedule();
      }

      function anchorRect(target) {
        const rect = target.getBoundingClientRect();
        if (target === ui.scene && boulder) {
          // Холст занимает весь экран; привязываемся к породе в его центре.
          const x = rect.left + rect.width / 2, y = rect.top + rect.height * 0.49, size = boulder.size;
          return { left: x - size / 2, right: x + size / 2, top: y - size * 0.4, bottom: y + size * 0.4 };
        }
        const viewport = target.closest(".tree-scroll, .find-overlay")?.getBoundingClientRect();
        if (!viewport) return rect;
        return { left: Math.max(rect.left, viewport.left), right: Math.min(rect.right, viewport.right),
          top: Math.max(rect.top, viewport.top), bottom: Math.min(rect.bottom, viewport.bottom) };
      }

      function position() {
        frame = 0;
        const { step, done } = saveState.tutorial;
        if (done) return;
        const hint = CONFIG.tutorial[step], target = hint.target && document.querySelector(hint.target);
        const modal = ui.offlineOverlay.hidden ? screens.find(el => !el.hidden) : ui.offlineOverlay;
        if (hint.target ? !target || target.disabled || target.closest("[hidden], [inert]") : modal && modal !== ui.treeOverlay) return hide();
        if (visualMotions.has(target) || visualMotions.has(modal?.firstElementChild)) schedule();
        if (bubble.dataset.step !== hint.id) bubble.dataset.step = hint.id;

        const anchor = target && anchorRect(target);
        if (anchor && (anchor.right <= anchor.left || anchor.bottom <= anchor.top)) return hide();
        const center = anchor ? (anchor.left + anchor.right) / 2 : innerWidth / 2;
        const top = anchor?.top ?? innerHeight / 4, bottom = anchor?.bottom ?? top;
        const margin = 12, gap = 10;
        bubble.hidden = false;
        if (message.textContent !== hint.text) message.textContent = hint.text;
        okay.hidden = hint.id !== "depth";
        const w = bubble.offsetWidth, h = bubble.offsetHeight;
        const x = Math.max(margin, Math.min(innerWidth - margin - w, center - w / 2));
        const coins = modal === ui.findOverlay ? ui.findPrice : modal === ui.treeOverlay ? ui.treeCoins : ui.wallet;
        const reserved = modal === ui.findOverlay ? [coins, ui.achievementToasts, ui.findActions] : [coins, ui.achievementToasts];
        const avoid = reserved.map(el => el.getBoundingClientRect())
          .filter(rect => rect.height > 0 && rect.left < x + w && rect.right > x);
        const sides = anchor && top >= 120 ? [true, false] : [false, true];
        const spots = sides.map(above => ({ above, y: above ? top - gap - h : bottom + gap }));
        // Сначала точный зазор, затем ближайшее место за тостом или ценой.
        const clear = ({ y }) => y >= margin && y + h <= innerHeight - margin
          && avoid.every(rect => y + h + 4 <= rect.top || y >= rect.bottom + 4);
        const spot = spots.find(clear) ?? spots.flatMap(({ above, y }) => avoid.map(rect => ({ above,
          y: above ? Math.min(y, rect.top - h - 4) : Math.max(y, rect.bottom + 4)
        }))).filter(clear).sort((a, b) => Math.abs(a.y + h / 2 - (top + bottom) / 2) - Math.abs(b.y + h / 2 - (top + bottom) / 2))[0];
        if (!spot) return hide();

        bubble.style.transform = `translate(${x}px, ${spot.y}px)`;
        bubble.dataset.side = anchor ? spot.above ? "above" : "below" : "free";
        bubble.style.setProperty("--tutorial-arrow", `${Math.max(13, Math.min(w - 13, center - x))}px`);
        ring.hidden = !anchor;
        if (anchor) {
          ring.style.transform = `translate(${anchor.left}px, ${anchor.top}px)`;
          ring.style.width = `${anchor.right - anchor.left}px`; ring.style.height = `${anchor.bottom - anchor.top}px`;
        }
      }

      function notify(event) {
        const state = saveState.tutorial;
        if (state.done || CONFIG.tutorial[state.step].id !== events[event]) return false;
        state.step++;
        if (event !== "tree") MineAudio.play("ui"); // Кнопка древа уже звучит через общий обработчик.
        schedule();
        return true;
      }

      function finish() {
        if (saveState.tutorial.done) return;
        saveState.tutorial.done = true;
        persistSave(); refresh();
      }

      function restart() {
        saveState.tutorial = { step: 0, done: false };
        persistSave(); refresh();
      }

      skip.addEventListener("click", finish);
      okay.addEventListener("click", finish);
      window.addEventListener("resize", schedule);
      window.addEventListener("orientationchange", schedule);
      window.addEventListener("scroll", schedule, { capture: true, passive: true });
      return { notify, refresh, restart };
    })();
