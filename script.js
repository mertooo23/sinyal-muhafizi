/*
 * SİNYAL MUHAFIZI - Merkezi Oyun Motoru (Vanilla JS)
 * Durum Yönetimi: MENU, READY, PLAYING, PAUSED, STAGE_COMPLETE, GAME_OVER
 * İnternet bağlantısı veya harici kütüphane gerektirmez.
 */

(function () {
  "use strict";

  const STATES = Object.freeze({
    MENU: "MENU",
    READY: "READY",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    STAGE_COMPLETE: "STAGE_COMPLETE",
    GAME_OVER: "GAME_OVER"
  });

  const STAGES = [
    {
      id: 1,
      name: "Görsel Tarama",
      story: "Fırtına sonrası bozulan güneş panelleri arasında doğru enerji çekirdeklerini hızlıca ayırt etmelisin.",
      taskText: "Hedef sembolü bul ve seç",
      goal: 6,
      duration: 45,
      basePoints: 100
    },
    {
      id: 2,
      name: "Ritim Hattı",
      story: "Enerji kablolarında dolaşan yeşil sinyalleri yakala; kırmızı parazitlere dokunmaktan kaçın!",
      taskText: "Yeşil düğümleri yakala, kırmızılardan kaçın",
      goal: 7,
      duration: 45,
      basePoints: 120
    },
    {
      id: 3,
      name: "Seçici Filtre",
      story: "Şehrin yönlendirme kulesi renk-kelime karmaşasına girdi. Sadece YAZININ RENGİNE odaklanıp doğru butonu seç!",
      taskText: "Kelimeye değil, yazının RENGİNE tıkla",
      goal: 8,
      duration: 45,
      basePoints: 140
    },
    {
      id: 4,
      name: "Ana Reaktör (Final)",
      story: "Son adım! Görsel tarama, hızlı koordinasyon ve seçici dikkat görevlerini art arda tamamlayarak şehri kurtar.",
      taskText: "Karışık final görevlerini tamamla",
      goal: 9,
      duration: 55,
      basePoints: 160
    }
  ];

  const SYMBOLS = ["⚡", "🔷", "🌟", "🔺", "💎", "🛰️", "🔆", "🧲"];
  const COLOR_ITEMS = [
    { name: "MAVİ", hex: "#38bdf8", key: "blue" },
    { name: "YEŞİL", hex: "#22c55e", key: "green" },
    { name: "KIRMIZI", hex: "#ef4444", key: "red" },
    { name: "SARI", hex: "#facc15", key: "yellow" }
  ];

  const MAX_LIVES = 3;
  const MAX_SCORE = 99999;

  // Merkezi Oyun Durumu
  const game = {
    state: STATES.MENU,
    soundEnabled: true,
    stageIndex: 0,
    score: 0,
    lives: MAX_LIVES,
    timeLeft: 0,
    stageProgress: 0,
    stageScore: 0,
    stageCorrect: 0,
    stageWrong: 0,
    totalCorrect: 0,
    totalWrong: 0,
    totalElapsed: 0,
    combo: 0,
    completedStages: 0,
    lockedInput: false,
    currentTaskId: 0,
    lastTimerId: null,
    spawnTimerId: null,
    toastTimerId: null,
    stage4SubType: 0,
    filterTargetKey: null,
    scanTargetSymbol: null,
    audioCtx: null
  };

  // DOM Referansları
  const el = {
    hud: document.getElementById("hud"),
    hudStage: document.getElementById("hud-stage"),
    hudScore: document.getElementById("hud-score"),
    hudTimer: document.getElementById("hud-timer"),
    hudLives: document.getElementById("hud-lives"),
    hudProgressBar: document.getElementById("hud-progress-bar"),
    hudTaskText: document.getElementById("hud-task-text"),
    btnSoundHud: document.getElementById("btn-sound-hud"),
    btnSoundMenu: document.getElementById("btn-sound-menu"),
    btnPause: document.getElementById("btn-pause"),

    screenMenu: document.getElementById("screen-menu"),
    screenReady: document.getElementById("screen-ready"),
    screenPlay: document.getElementById("screen-play"),
    screenPaused: document.getElementById("screen-paused"),
    screenStageComplete: document.getElementById("screen-stage-complete"),
    screenGameOver: document.getElementById("screen-gameover"),

    readyBadge: document.getElementById("ready-badge"),
    readyTitle: document.getElementById("ready-title"),
    readyStory: document.getElementById("ready-story"),
    readyRuleGoal: document.getElementById("ready-rule-goal"),
    readyRuleTime: document.getElementById("ready-rule-time"),

    stageContent: document.getElementById("stage-content"),
    feedbackToast: document.getElementById("feedback-toast"),

    scTitle: document.getElementById("sc-title"),
    scMessage: document.getElementById("sc-message"),
    scPoints: document.getElementById("sc-points"),
    scBonus: document.getElementById("sc-bonus"),
    scAccuracy: document.getElementById("sc-accuracy"),

    goChip: document.getElementById("go-chip"),
    goTitle: document.getElementById("go-title"),
    goSummaryText: document.getElementById("go-summary-text"),
    goScore: document.getElementById("go-score"),
    goStages: document.getElementById("go-stages"),
    goCorrect: document.getElementById("go-correct"),
    goWrong: document.getElementById("go-wrong"),
    goAccuracy: document.getElementById("go-accuracy"),
    goTime: document.getElementById("go-time"),
    goBadges: document.getElementById("go-badges")
  };

  /* -------------------- SES SİSTEMİ (Web Audio API) -------------------- */
  function playTone(freq, duration, type = "sine", gainVal = 0.08) {
    if (!game.soundEnabled) return;
    try {
      if (!game.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        game.audioCtx = new AudioCtx();
      }
      if (game.audioCtx.state === "suspended") {
        game.audioCtx.resume();
      }
      const osc = game.audioCtx.createOscillator();
      const gain = game.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, game.audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, game.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, game.audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(game.audioCtx.destination);
      osc.start();
      osc.stop(game.audioCtx.currentTime + duration);
    } catch (_) {
      // Ses tarayıcı tarafından engellenirse oyunu etkileme
    }
  }

  function soundSuccess() {
    playTone(580, 0.12, "triangle", 0.09);
    setTimeout(() => playTone(820, 0.16, "triangle", 0.08), 80);
  }

  function soundError() {
    playTone(210, 0.22, "sawtooth", 0.07);
  }

  function soundStageClear() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.18, "triangle", 0.09), idx * 90);
    });
  }

  /* -------------------- DURUM VE ZAMANLAYICI YÖNETİMİ -------------------- */
  function clearTimers() {
    if (game.lastTimerId !== null) {
      clearInterval(game.lastTimerId);
      game.lastTimerId = null;
    }
    if (game.spawnTimerId !== null) {
      clearTimeout(game.spawnTimerId);
      game.spawnTimerId = null;
    }
  }

  function setState(nextState) {
    if (!Object.values(STATES).includes(nextState)) return;
    game.state = nextState;

    const allScreens = [
      el.screenMenu,
      el.screenReady,
      el.screenPlay,
      el.screenPaused,
      el.screenStageComplete,
      el.screenGameOver
    ];
    allScreens.forEach(s => s.classList.remove("active"));

    if (nextState === STATES.MENU) {
      el.hud.classList.add("hidden");
      el.screenMenu.classList.add("active");
    } else if (nextState === STATES.READY) {
      el.hud.classList.remove("hidden");
      el.screenReady.classList.add("active");
    } else if (nextState === STATES.PLAYING) {
      el.hud.classList.remove("hidden");
      el.screenPlay.classList.add("active");
    } else if (nextState === STATES.PAUSED) {
      el.hud.classList.remove("hidden");
      el.screenPaused.classList.add("active");
    } else if (nextState === STATES.STAGE_COMPLETE) {
      el.hud.classList.remove("hidden");
      el.screenStageComplete.classList.add("active");
    } else if (nextState === STATES.GAME_OVER) {
      el.hud.classList.add("hidden");
      el.screenGameOver.classList.add("active");
    }
  }

  function updateHUD() {
    const stage = STAGES[game.stageIndex] || STAGES[0];
    el.hudStage.textContent = `${stage.id} / ${STAGES.length}`;
    el.hudScore.textContent = String(game.score);
    el.hudTimer.textContent = String(Math.max(0, game.timeLeft));
    el.hudLives.textContent = "♥".repeat(Math.max(0, game.lives)) + "♡".repeat(Math.max(0, MAX_LIVES - game.lives));
    const pct = Math.min(100, Math.round((game.stageProgress / stage.goal) * 100));
    el.hudProgressBar.style.width = `${pct}%`;
    el.hudTaskText.textContent = `${stage.taskText} (${game.stageProgress}/${stage.goal})`;
  }

  function showToast(text, isOk) {
    if (game.toastTimerId) clearTimeout(game.toastTimerId);
    el.feedbackToast.textContent = text;
    el.feedbackToast.className = `feedback-toast ${isOk ? "ok" : "err"}`;
    game.toastTimerId = setTimeout(() => {
      el.feedbackToast.classList.add("hidden");
    }, 850);
  }

  /* -------------------- MERKEZİ PUANLAMA ALGORİTMASI -------------------- */
  function calculateAndApplyScore(isCorrect, timeBonus = 0) {
    const stage = STAGES[game.stageIndex];
    if (isCorrect) {
      game.combo += 1;
      const comboBonus = Math.min(40, (game.combo - 1) * 10);
      const gained = stage.basePoints + comboBonus + timeBonus;
      game.score = Math.min(MAX_SCORE, game.score + gained);
      game.stageScore += gained;
      game.stageCorrect += 1;
      game.totalCorrect += 1;
      soundSuccess();
      showToast(game.combo > 1 ? `+${gained} Puan! (${game.combo}x Seri)` : `+${gained} Puan!`, true);
      return gained;
    } else {
      game.combo = 0;
      const penalty = Math.min(game.score, 40);
      game.score = Math.max(0, game.score - penalty);
      game.stageWrong += 1;
      game.totalWrong += 1;
      game.lives = Math.max(0, game.lives - 1);
      soundError();
      showToast(penalty > 0 ? `Dikkat! -${penalty} Puan` : "Yanlış hamle, tekrar odaklan!", false);
      return -penalty;
    }
  }

  /* -------------------- OYUN AKIŞI -------------------- */
  function resetGameData() {
    clearTimers();
    game.stageIndex = 0;
    game.score = 0;
    game.lives = MAX_LIVES;
    game.timeLeft = 0;
    game.stageProgress = 0;
    game.stageScore = 0;
    game.stageCorrect = 0;
    game.stageWrong = 0;
    game.totalCorrect = 0;
    game.totalWrong = 0;
    game.totalElapsed = 0;
    game.combo = 0;
    game.completedStages = 0;
    game.lockedInput = false;
    game.currentTaskId = 0;
  }

  function prepareStage(index) {
    clearTimers();
    game.stageIndex = index;
    const stage = STAGES[index];
    game.timeLeft = stage.duration;
    game.stageProgress = 0;
    game.stageScore = 0;
    game.stageCorrect = 0;
    game.stageWrong = 0;
    game.combo = 0;
    game.lives = MAX_LIVES;
    game.lockedInput = false;

    el.readyBadge.textContent = `AŞAMA ${stage.id} / ${STAGES.length}`;
    el.readyTitle.textContent = stage.name;
    el.readyStory.textContent = stage.story;
    el.readyRuleGoal.textContent = `🎯 Hedef: ${stage.goal} Doğru Görev`;
    el.readyRuleTime.textContent = `⏱ Süre: ${stage.duration} Saniye`;

    updateHUD();
    setState(STATES.READY);
  }

  function startStage() {
    if (game.state !== STATES.READY) return;
    clearTimers();
    setState(STATES.PLAYING);
    updateHUD();
    startTimer();
    renderNextTask();
  }

  function startTimer() {
    if (game.lastTimerId !== null) clearInterval(game.lastTimerId);
    game.lastTimerId = setInterval(() => {
      if (game.state !== STATES.PLAYING) return;
      game.timeLeft = Math.max(0, game.timeLeft - 1);
      game.totalElapsed += 1;
      updateHUD();
      if (game.timeLeft <= 0) {
        finishGame(false, "Süre doldu! İstasyon senkronizasyonu tamamlanamadı.");
      }
    }, 1000);
  }

  function checkStageProgress() {
    const stage = STAGES[game.stageIndex];
    updateHUD();

    if (game.lives <= 0) {
      finishGame(false, "Tüm hata hakların tükendi. Biraz daha odaklanıp yeniden deneyebilirsin!");
      return;
    }

    if (game.stageProgress >= stage.goal) {
      clearTimers();
      game.completedStages += 1;
      const timeBonus = game.timeLeft * 5;
      game.score = Math.min(MAX_SCORE, game.score + timeBonus);
      soundStageClear();

      if (game.stageIndex === STAGES.length - 1) {
        finishGame(true, "Tüm 4 aşamayı başarıyla tamamlayarak Aydınlık Şehir’in sinyal ağını kurtardın!");
      } else {
        const totalTries = game.stageCorrect + game.stageWrong;
        const acc = totalTries > 0 ? Math.round((game.stageCorrect / totalTries) * 100) : 100;
        el.scTitle.textContent = `${stage.name} Tamamlandı!`;
        el.scMessage.textContent = "Harika odaklandın! Şimdi bir sonraki istasyona geçebilirsin.";
        el.scPoints.textContent = `+${game.stageScore}`;
        el.scBonus.textContent = `+${timeBonus}`;
        el.scAccuracy.textContent = `%${acc}`;
        setState(STATES.STAGE_COMPLETE);
      }
    }
  }

  function finishGame(isVictory, message) {
    clearTimers();
    const totalTries = game.totalCorrect + game.totalWrong;
    const accuracy = totalTries > 0 ? Math.round((game.totalCorrect / totalTries) * 100) : 0;

    el.goChip.textContent = isVictory ? "🏆 OPERASYON BAŞARILI" : "⚠ OPERASYON SONA ERDİ";
    el.goTitle.textContent = isVictory ? "Tebrikler, Sinyal Muhafızı!" : "Yeniden Denemeye Hazır mısın?";
    el.goSummaryText.textContent = message;
    el.goScore.textContent = String(game.score);
    el.goStages.textContent = `${game.completedStages} / ${STAGES.length}`;
    el.goCorrect.textContent = String(game.totalCorrect);
    el.goWrong.textContent = String(game.totalWrong);
    el.goAccuracy.textContent = `%${accuracy}`;
    el.goTime.textContent = `${game.totalElapsed} sn`;

    // Rozetler
    const badges = [];
    if (isVictory) badges.push("🏆 Şehir Kurtarıcısı");
    if (accuracy >= 85 && totalTries >= 5) badges.push("🎯 Keskin Dikkat");
    if (game.score >= 3000) badges.push("⚡ Hızlı Refleks");
    if (game.totalWrong === 0 && totalTries >= 6) badges.push("💎 Hatasız Operatör");
    if (badges.length === 0) badges.push("🌱 Yeni Kaşif");

    el.goBadges.innerHTML = badges.map(b => `<span class="badge-pill">${b}</span>`).join("");
    setState(STATES.GAME_OVER);
  }

  /* -------------------- AŞAMA GÖREV ÜRETİCİLERİ -------------------- */
  function renderNextTask() {
    if (game.state !== STATES.PLAYING) return;
    game.currentTaskId += 1;
    game.lockedInput = false;
    el.stageContent.innerHTML = "";

    const stageId = STAGES[game.stageIndex].id;
    if (stageId === 1) renderScanTask();
    else if (stageId === 2) renderCoordTask();
    else if (stageId === 3) renderFilterTask();
    else renderFinalTask();
  }

  // Aşama 1: Görsel Tarama
  function renderScanTask() {
    const taskId = game.currentTaskId;
    const pool = [...SYMBOLS].sort(() => Math.random() - 0.5);
    const target = pool[0];
    game.scanTargetSymbol = target;

    const gridItems = [];
    const targetPos = Math.floor(Math.random() * 12);
    for (let i = 0; i < 12; i++) {
      if (i === targetPos) gridItems.push(target);
      else {
        const distractors = pool.slice(1);
        gridItems.push(distractors[Math.floor(Math.random() * distractors.length)]);
      }
    }

    const banner = document.createElement("div");
    banner.className = "target-banner";
    banner.innerHTML = `<span>Bulman gereken sinyal:</span> <span class="target-icon-preview">${target}</span>`;

    const grid = document.createElement("div");
    grid.className = "scan-grid";

    gridItems.forEach((sym) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scan-tile";
      btn.textContent = sym;
      btn.addEventListener("click", () => {
        if (game.state !== STATES.PLAYING || game.lockedInput || taskId !== game.currentTaskId) return;
        game.lockedInput = true;
        if (sym === target) {
          btn.classList.add("correct");
          calculateAndApplyScore(true);
          game.stageProgress += 1;
          checkStageProgress();
          if (game.state === STATES.PLAYING) setTimeout(renderNextTask, 320);
        } else {
          btn.classList.add("wrong");
          calculateAndApplyScore(false);
          checkStageProgress();
          if (game.state === STATES.PLAYING) setTimeout(renderNextTask, 420);
        }
      });
      grid.appendChild(btn);
    });

    el.stageContent.appendChild(banner);
    el.stageContent.appendChild(grid);
  }

  // Aşama 2: El-Göz Koordinasyonu
  function renderCoordTask() {
    const taskId = game.currentTaskId;
    const arena = document.createElement("div");
    arena.className = "coord-arena";

    const maxX = Math.max(120, Math.min(580, el.stageContent.clientWidth - 90));
    const maxY = 230;

    // Yeşil hedef düğüm
    const goodOrb = document.createElement("button");
    goodOrb.type = "button";
    goodOrb.className = "coord-orb good";
    goodOrb.textContent = "⚡";
    goodOrb.style.left = `${20 + Math.floor(Math.random() * maxX)}px`;
    goodOrb.style.top = `${15 + Math.floor(Math.random() * maxY)}px`;

    // Kırmızı tuzak düğüm
    const trapOrb = document.createElement("button");
    trapOrb.type = "button";
    trapOrb.className = "coord-orb trap";
    trapOrb.textContent = "✖";
    trapOrb.style.left = `${20 + Math.floor(Math.random() * maxX)}px`;
    trapOrb.style.top = `${15 + Math.floor(Math.random() * maxY)}px`;

    goodOrb.addEventListener("click", () => {
      if (game.state !== STATES.PLAYING || game.lockedInput || taskId !== game.currentTaskId) return;
      game.lockedInput = true;
      clearTimeout(game.spawnTimerId);
      calculateAndApplyScore(true, 10);
      game.stageProgress += 1;
      checkStageProgress();
      if (game.state === STATES.PLAYING) setTimeout(renderNextTask, 220);
    });

    trapOrb.addEventListener("click", () => {
      if (game.state !== STATES.PLAYING || game.lockedInput || taskId !== game.currentTaskId) return;
      game.lockedInput = true;
      clearTimeout(game.spawnTimerId);
      calculateAndApplyScore(false);
      checkStageProgress();
      if (game.state === STATES.PLAYING) setTimeout(renderNextTask, 300);
    });

    arena.appendChild(trapOrb);
    arena.appendChild(goodOrb);

    const hint = document.createElement("div");
    hint.className = "hud-task";
    hint.textContent = "Yeşil ⚡ düğümü kaybolmadan yakala!";

    el.stageContent.appendChild(hint);
    el.stageContent.appendChild(arena);

    // Düğüm belirli sürede yer değiştirir
    const moveDelay = Math.max(1500, 2600 - game.stageProgress * 120);
    game.spawnTimerId = setTimeout(() => {
      if (game.state === STATES.PLAYING && taskId === game.currentTaskId) {
        renderNextTask();
      }
    }, moveDelay);
  }

  // Aşama 3: Seçici Filtre (Stroop-benzeri renk/kelime ayrımı)
  function renderFilterTask() {
    const taskId = game.currentTaskId;
    const wordObj = COLOR_ITEMS[Math.floor(Math.random() * COLOR_ITEMS.length)];
    let colorObj = COLOR_ITEMS[Math.floor(Math.random() * COLOR_ITEMS.length)];
    if (Math.random() > 0.25) {
      while (colorObj.key === wordObj.key) {
        colorObj = COLOR_ITEMS[Math.floor(Math.random() * COLOR_ITEMS.length)];
      }
    }
    game.filterTargetKey = colorObj.key;

    const card = document.createElement("div");
    card.className = "filter-card";
    card.innerHTML = `
      <div class="filter-rule">KURAL: Kelimeye değil, YAZININ RENGİNE odaklan!</div>
      <div class="filter-word" style="color:${colorObj.hex}">${wordObj.name}</div>
    `;

    const btnWrap = document.createElement("div");
    btnWrap.className = "filter-buttons";

    COLOR_ITEMS.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "color-btn";
      btn.style.background = item.hex;
      btn.textContent = item.name;
      if (item.key === "yellow") btn.style.color = "#0f172a";

      btn.addEventListener("click", () => {
        if (game.state !== STATES.PLAYING || game.lockedInput || taskId !== game.currentTaskId) return;
        game.lockedInput = true;
        if (item.key === colorObj.key) {
          calculateAndApplyScore(true);
          game.stageProgress += 1;
          checkStageProgress();
          if (game.state === STATES.PLAYING) setTimeout(renderNextTask, 260);
        } else {
          calculateAndApplyScore(false);
          checkStageProgress();
          if (game.state === STATES.PLAYING) setTimeout(renderNextTask, 350);
        }
      });
      btnWrap.appendChild(btn);
    });

    el.stageContent.appendChild(card);
    el.stageContent.appendChild(btnWrap);
  }

  // Aşama 4: Final (Karma Görevler)
  function renderFinalTask() {
    const mode = game.stage4SubType % 3;
    game.stage4SubType += 1;
    if (mode === 0) renderScanTask();
    else if (mode === 1) renderCoordTask();
    else renderFilterTask();
  }

  /* -------------------- EVENT DİNLEYİCİLERİ -------------------- */
  function toggleSound() {
    game.soundEnabled = !game.soundEnabled;
    el.btnSoundHud.textContent = game.soundEnabled ? "🔊" : "🔇";
    el.btnSoundMenu.textContent = game.soundEnabled ? "🔊 Ses: Açık" : "🔇 Ses: Kapalı";
  }

  document.getElementById("btn-start-game").addEventListener("click", () => {
    resetGameData();
    prepareStage(0);
  });

  document.getElementById("btn-begin-stage").addEventListener("click", startStage);
  document.getElementById("btn-ready-menu").addEventListener("click", () => {
    resetGameData();
    setState(STATES.MENU);
  });

  el.btnSoundHud.addEventListener("click", toggleSound);
  el.btnSoundMenu.addEventListener("click", toggleSound);

  el.btnPause.addEventListener("click", () => {
    if (game.state === STATES.PLAYING) {
      clearTimeout(game.spawnTimerId);
      setState(STATES.PAUSED);
    }
  });

  document.getElementById("btn-resume").addEventListener("click", () => {
    if (game.state === STATES.PAUSED) {
      setState(STATES.PLAYING);
      startTimer();
      renderNextTask();
    }
  });

  document.getElementById("btn-restart-from-pause").addEventListener("click", () => {
    resetGameData();
    prepareStage(0);
  });

  document.getElementById("btn-menu-from-pause").addEventListener("click", () => {
    resetGameData();
    setState(STATES.MENU);
  });

  document.getElementById("btn-next-stage").addEventListener("click", () => {
    if (game.state === STATES.STAGE_COMPLETE && game.stageIndex + 1 < STAGES.length) {
      prepareStage(game.stageIndex + 1);
    }
  });

  document.getElementById("btn-play-again").addEventListener("click", () => {
    resetGameData();
    prepareStage(0);
  });

  document.getElementById("btn-go-menu").addEventListener("click", () => {
    resetGameData();
    setState(STATES.MENU);
  });

  // Klavye Desteği (P / Esc: Duraklat)
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || e.key.toLowerCase() === "p") {
      if (game.state === STATES.PLAYING) {
        clearTimeout(game.spawnTimerId);
        setState(STATES.PAUSED);
      } else if (game.state === STATES.PAUSED) {
        setState(STATES.PLAYING);
        startTimer();
        renderNextTask();
      }
    }
  });

  // İlk açılış
  setState(STATES.MENU);
})();
