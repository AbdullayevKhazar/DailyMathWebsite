(() => {
  const root = document.documentElement;
  const t = JSON.parse(document.body.dataset.labels || "{}");
  document.body.removeAttribute("data-page");
  const select = (s, el = document) => el.querySelector(s);
  const all = (s, el = document) => [...el.querySelectorAll(s)];
  const languages = select(".languages");
  const menu = select(".menu");
  const nav = select(".nav");
  function save(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
  function best(key) {
    try {
      const n = Number(localStorage.getItem(key));
      return Number.isSafeInteger(n) && n > 0 ? n : 0;
    } catch {
      return 0;
    }
  }
  function toggleMenu(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  }
  menu.onclick = () => {
    const open = !nav.classList.contains("open");
    toggleMenu(open);
    if (open) select("a", nav).focus({ preventScroll: true });
  };
  matchMedia("(max-width: 960px)").addEventListener("change", () =>
    toggleMenu(false),
  );
  document.addEventListener("click", (e) => {
    if (!languages.contains(e.target)) languages.open = false;
    if (!menu.contains(e.target)) toggleMenu(false);
  });
  document.addEventListener("focusin", (e) => {
    if (!languages.contains(e.target)) languages.open = false;
    if (!nav.contains(e.target) && !menu.contains(e.target)) toggleMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (languages.open) {
      languages.open = false;
      select("summary", languages).focus();
    }
    if (nav.classList.contains("open")) {
      toggleMenu(false);
      menu.focus();
    }
  });
  all("[data-lang]").forEach((a) => {
    a.onclick = () => save("dm-language", a.dataset.lang);
  });
  const motion = select("[data-motion]");
  if (!motion) return;
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  function setMotion(still) {
    root.classList.toggle("still", still);
    select("span", motion).textContent = still ? t.resume : t.pause;
    motion.hidden = system.matches;
  }
  setMotion(system.matches);
  system.addEventListener("change", () => setMotion(system.matches));
  motion.onclick = () => setMotion(!root.classList.contains("still"));
  if ("IntersectionObserver" in window && !system.matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries)
          if (isIntersecting) {
            target.classList.remove("waiting");
            observer.unobserve(target);
          }
      },
      { rootMargin: "60px" },
    );
    const belowFold = all(
      ".demo, .mode-visual, .download .logo, .feature h2, .progress h2, .offline h2",
    ).filter((el) => el.getBoundingClientRect().top >= innerHeight);
    for (const el of belowFold) {
      el.classList.add("reveal", "waiting");
      observer.observe(el);
    }
  }
  if ("IntersectionObserver" in window) {
    const visibility = new IntersectionObserver(([entry]) => {
      entry.target.classList.toggle("offscreen", !entry.isIntersecting);
    });
    visibility.observe(select(".stage"));
  }
  const modeList = all(".mode-list details");
  const art = select(".mode-art");
  modeList.forEach((row, i) => {
    row.addEventListener("toggle", () => {
      if (!row.open) return;
      for (const other of modeList) if (other !== row) other.open = false;
      art.parentElement.style.background = [
        "#e7f8c8",
        "#ffe8cd",
        "#e6e2ff",
        "#ffdee1",
        "#fef2b9",
        "#d7f3ef",
      ][i];
      art.toggleAttribute("data-flip", i % 2 === 1);
      const text = select("strong", art);
      text.textContent = ["3 ♥", "15s", "30s", "1×", "75s", "∞"][i];
      pop(text);
    });
  });
  function pop(el) {
    if (root.classList.contains("still")) return;
    el.animate(
      [
        { scale: "0.75", opacity: 0.3 },
        { scale: "1.08", opacity: 1, offset: 0.65 },
        { scale: "1", opacity: 1 },
      ],
      { duration: 230, easing: "cubic-bezier(.22,.7,.25,1)" },
    );
  }
  const pick = (max) => Math.floor(Math.random() * max);
  function question(score, previous) {
    for (let i = 0; i < 12; i++) {
      const op = pick(score < 2 ? 2 : 4);
      const size = score < 3 ? 10 : score < 7 ? 20 : 50;
      let a = 2 + pick(op < 2 ? size : score < 7 ? 6 : 11);
      let b = 2 + pick(op < 2 ? size : score < 7 ? 6 : 11);
      if (op === 1 && a < b) [a, b] = [b, a];
      if (op === 3) a *= b;
      const answer = [a + b, a - b, a * b, a / b][op];
      const prompt = [a, ["+", "−", "×", "÷"][op], b].join(" ") + " = ?";
      if (i < 11 && prompt === previous) continue;
      const step = op === 2 ? b : answer > 40 ? 5 : 1;
      const offsets = [step, -step, 1, -1, 2, -2, step * 2, -step * 2, 3, 4];
      const choices = new Set([answer]);
      while (choices.size < 4) {
        const [offset] = offsets.splice(pick(offsets.length), 1);
        if (answer + offset >= 0) choices.add(answer + offset);
      }
      const options = [...choices];
      for (let j = 3; j > 0; j--) {
        const k = pick(j + 1);
        [options[k], options[j]] = [options[j], options[k]];
      }
      return { prompt, answer, options };
    }
  }
  function game(el) {
    const timed = el.dataset.game === "quick";
    const key = "dm-best-" + el.dataset.game;
    const buttons = all(".answers button", el);
    const problem = select("[data-question]", el);
    const scoreLabel = select("[data-score]", el);
    const board = select(".game-body", el);
    const result = select(".result", el);
    const feedback = select("[data-feedback]", el);
    const replay = select("[data-replay]", el);
    const time = select("[data-time]", el);
    const bar = select(".rail div", el);
    const lives = all(".i-heart", el);
    const ready = select(".ready", el);
    let score = 0,
      remaining = 3,
      deadline = 0,
      task,
      active = false,
      locked = false,
      timer,
      countdown,
      transition;
    function stop() {
      active = false;
      clearTimeout(transition);
      clearTimeout(timer);
      countdown?.cancel();
    }
    function paintLives() {
      lives.forEach(
        (heart, i) => (heart.style.color = i < remaining ? "" : "#cfd0d4"),
      );
      const holder = select("[data-lives]", el);
      if (holder) holder.setAttribute("aria-label", "♥ × " + remaining);
    }
    function show(next) {
      task = next;
      locked = false;
      problem.textContent = task.prompt;
      feedback.textContent = "";
      feedback.removeAttribute("aria-label");
      buttons.forEach((button, i) => {
        button.textContent = String(task.options[i]);
        button.className = "";
        button.removeAttribute("aria-disabled");
      });
    }
    function finish() {
      if (!active) return;
      stop();
      const record = Math.max(score, best(key));
      const saved = save(key, String(record));
      if (timed) {
        select("[data-warning]", el).hidden = saved;
        select("#game-title", el).textContent = t.timeUp;
      }
      board.hidden = true;
      result.hidden = false;
      select("[data-total]", el).textContent = t.score + " " + score;
      select("[data-best]", el).textContent = t.best + " · " + record;
      replay.focus({ preventScroll: true });
    }
    const roundMs = 15000;
    function tick() {
      clearTimeout(timer);
      const left = deadline - performance.now();
      if (left <= 0) return finish();
      const seconds = Math.ceil(left / 1000);
      time.textContent = String(seconds);
      bar.parentElement.classList.toggle("urgent", seconds <= 4);
      if (!countdown) bar.style.transform = "scaleX(" + left / roundMs + ")";
      // Schedule against the deadline so late callbacks never extend the round.
      timer = setTimeout(tick, Math.ceil(left - (seconds - 1) * 1000));
    }
    function syncCountdown() {
      countdown?.cancel();
      countdown = undefined;
      if (!active || !timed) return;
      const left = deadline - performance.now();
      if (left > 0 && !root.classList.contains("still")) {
        countdown = bar.animate(
          [
            { transform: "scaleX(" + left / roundMs + ")" },
            { transform: "scaleX(0)" },
          ],
          { duration: left, fill: "forwards" },
        );
      }
      tick();
    }
    function start(initial = false) {
      stop();
      active = true;
      remaining = 3;
      score = 0;
      scoreLabel.textContent = "0";
      result.hidden = true;
      board.hidden = false;
      if (timed) {
        ready.hidden = true;
        select("[data-warning]", el).hidden = true;
        select("#game-title", el).textContent = t.challenge;
        deadline = performance.now() + roundMs;
        syncCountdown();
      } else paintLives();
      show(
        initial
          ? { prompt: "12 + 7 = ?", answer: 19, options: [17, 19, 21, 18] }
          : question(0, task?.prompt),
      );
      if (!initial) buttons[0].focus({ preventScroll: true });
    }
    function answer(index) {
      if (!active || locked) return;
      if (timed && performance.now() >= deadline) return finish();
      locked = true;
      const correct = task.options[index] === task.answer;
      if (correct) {
        score++;
        scoreLabel.textContent = String(score);
        pop(scoreLabel);
      } else if (!timed) {
        remaining--;
        paintLives();
      }
      buttons.forEach((button, i) => {
        button.setAttribute("aria-disabled", "true");
        if (task.options[i] === task.answer) button.className = "correct";
        else if (i === index) button.className = "wrong";
      });
      feedback.classList.toggle("wrong", !correct);
      feedback.textContent = correct ? "✓ +1" : t.answer + " · " + task.answer;
      feedback.setAttribute(
        "aria-label",
        correct ? t.correct + " +1" : feedback.textContent,
      );
      pop(feedback);
      transition = setTimeout(
        () => {
          if (remaining === 0 || (timed && performance.now() >= deadline))
            return finish();
          show(question(score, task.prompt));
        },
        correct ? (timed ? 225 : 430) : timed ? 530 : 1100,
      );
    }
    buttons.forEach((button, i) => (button.onclick = () => answer(i)));
    el.addEventListener("keydown", (e) => {
      if (
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.repeat &&
        /^[1-4]$/.test(e.key)
      )
        answer(Number(e.key) - 1);
    });
    replay.onclick = () => start();
    if (!timed) {
      select("[data-reset]", el).onclick = () => start();
      start(true);
      return;
    }
    all("[data-play]").forEach(
      (trigger) =>
        (trigger.onclick = () => {
          stop();
          result.hidden = true;
          board.hidden = true;
          ready.hidden = false;
          select("[data-warning]", el).hidden = true;
          select("#game-title", el).textContent = t.challenge;
          select("[data-record]", el).textContent = t.best + " · " + best(key);
          el.showModal();
          select("[data-start]", el).focus();
        }),
    );
    select("[data-start]", el).onclick = () => start();
    select("[data-close]", el).onclick = () => el.close();
    el.addEventListener("close", stop);
    system.addEventListener("change", syncCountdown);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) syncCountdown();
    });
  }
  all("[data-game]").forEach(game);
})();
