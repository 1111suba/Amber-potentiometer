(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI elements
  const stageBadge = document.getElementById("stage-badge");
  const stageNameEl = document.getElementById("stage-name");
  const startOverlay = document.getElementById("start-overlay");
  const clearOverlay = document.getElementById("clear-overlay");
  const victoryOverlay = document.getElementById("victory-overlay");
  const failureOverlay = document.getElementById("failure-overlay");
  const victoryStats = document.getElementById("victory-stats");
  const failureStats = document.getElementById("failure-stats");
  const failureDesc = document.getElementById("failure-desc");
  const retryStageBtn = document.getElementById("retry-stage-btn");
  const restartAllBtn = document.getElementById("restart-all-btn");
  const clearTitle = document.getElementById("clear-title");
  const clearDesc = document.getElementById("clear-desc");
  const clearStats = document.getElementById("clear-stats");
  const startBtn = document.getElementById("start-btn");
  const nextBtn = document.getElementById("next-btn");
  const replayBtn = document.getElementById("replay-btn");
  const audioBtn = document.getElementById("audio-btn");
  const resetBtn = document.getElementById("reset-btn");
  const levelsBtn = document.getElementById("levels-btn");
  const levelGrid = document.getElementById("level-grid");
  const hudVin = document.getElementById("hud-vin");
  const hudVa = document.getElementById("hud-va");
  const hudVb = document.getElementById("hud-vb");
  const hudStatusA = document.getElementById("hud-status-a");
  const hudStatusB = document.getElementById("hud-status-b");
  const hudScore = document.getElementById("hud-score");
  const hudBest = document.getElementById("hud-best");
  const hudTimer = document.getElementById("hud-timer");

  // ------------------------------------------------------------------
  // Stages: Two-node potentiometer voltage-division puzzles
  // R_total = 100 Ω split into R1 = n1*100, R2 = (n2-n1)*100, R3 = (1-n2)*100
  // VA = Vin * (R1/R_total)  -> drives Motor A
  // VBridge = Vin * (R2/R_total) -> drives Central Amber Clutch
  // VB = Vin * (R3/R_total)  -> drives Motor B
  // ------------------------------------------------------------------
  const STAGES = [
    {
      name: "Resin Awakening",
      difficulty: "EASY",
      diffClass: "diff-easy",
      vin: 12.0,
      rTotal: 100,
      loadA: 1.0,
      loadB: 1.0,
      targetA: 4.5, tolA: 0.7,
      targetB: 4.5, tolB: 0.7,
      useBridge: false,
      targetBridge: 3.0, tolBridge: 1.2,
      maxSafeV: 9.5,
      holdTime: 2.2,
      surgeAmp: 0.0,
      initN1: 0.18,
      initN2: 0.78,
      desc: "Balance Motor A and Motor B at equal voltage to spin the coupled gears in harmony."
    },
    {
      name: "Fossil Load Split",
      difficulty: "MEDIUM",
      diffClass: "diff-medium",
      vin: 12.0,
      rTotal: 100,
      loadA: 1.45,
      loadB: 0.85,
      targetA: 5.8, tolA: 0.45,
      targetB: 3.2, tolB: 0.45,
      useBridge: false,
      targetBridge: 3.0, tolBridge: 1.0,
      maxSafeV: 9.4,
      holdTime: 3.0,
      surgeAmp: 0.5,
      initN1: 0.25,
      initN2: 0.65,
      desc: "Motor A bears heavier amber crust. Route more voltage to R₁ while keeping Motor B steady."
    },
    {
      name: "The Amber Bridge",
      difficulty: "HARD",
      diffClass: "diff-hard",
      vin: 15.0,
      rTotal: 100,
      loadA: 1.1,
      loadB: 1.1,
      targetA: 4.5, tolA: 0.32,
      targetB: 4.5, tolB: 0.32,
      useBridge: true,
      targetBridge: 6.0, tolBridge: 0.50,
      maxSafeV: 10.6,
      holdTime: 3.8,
      surgeAmp: 0.85,
      initN1: 0.16,
      initN2: 0.82,
      desc: "The middle resistance R₂ powers the central Amber Clutch. Align VA, VB, and the Bridge!"
    },
    {
      name: "Crystal Overvolt",
      difficulty: "HARD",
      diffClass: "diff-hard",
      vin: 24.0,
      rTotal: 100,
      loadA: 0.9,
      loadB: 1.25,
      targetA: 6.4, tolA: 0.75,
      targetB: 9.2, tolB: 0.75,
      useBridge: true,
      targetBridge: 8.4, tolBridge: 1.0,
      maxSafeV: 12.5,
      holdTime: 3.0,
      surgeAmp: 0.0,
      initN1: 0.42,
      initN2: 0.56,
      desc: "A 24V amber crystal surges below. Avoid overheating either motor while locking all three zones."
    },
    {
      name: "Heart of the Cavern",
      difficulty: "EXPERT",
      diffClass: "diff-expert",
      vin: 20.0,
      rTotal: 100,
      loadA: 1.2,
      loadB: 1.2,
      targetA: 6.0, tolA: 0.85,
      targetB: 6.0, tolB: 0.85,
      useBridge: true,
      targetBridge: 8.0, tolBridge: 1.1,
      maxSafeV: 12.0,
      holdTime: 3.2,
      surgeAmp: 1.6,
      initN1: 0.15,
      initN2: 0.85,
      desc: "Cavern pressure oscillates the supply voltage! Actively ride N₁ and N₂ to hold resonance."
    }
  ];

  // Game state
  let stageIdx = 0;
  let running = false;
  let n1 = 0.2;
  let n2 = 0.8;
  let targetN1 = 0.2;
  let targetN2 = 0.8;
  let dragging = null; // 'n1' | 'n2' | null
  let hoverNode = null;
  let lockProgress = 0; // 0..1
  let stageTime = 0;
  let elapsed = 0;
  let shake = 0;
  let hudAccum = 0;
  let score = 0;
  let highScore = Number(localStorage.getItem("amberPot_highScore") || 0);
  if (hudBest) hudBest.textContent = highScore.toString();

  function addScore(pts) {
    score += pts;
    if (score > highScore) {
      highScore = score;
      try { localStorage.setItem("amberPot_highScore", String(highScore)); } catch (_) {}
    }
    hudScore.textContent = Math.floor(score).toString();
    if (hudBest) hudBest.textContent = Math.floor(highScore).toString();
  }

  // Motor physics state
  let angleA = 0;
  let angleB = 0;
  let angleMid = 0;
  let rpmA = 0;
  let rpmB = 0;
  let heatA = 0;
  let heatB = 0;

  // Coupled puzzle ring momentum state
  let ringAngleA = 0;
  let ringAngleB = 0;
  let ringAngleMid = 0;
  let ringVelA = 0;
  let ringVelB = 0;
  let ringVelMid = 0;

  // Particles & ambient cavern details
  let dust = [];
  let sparks = [];
  let popups = [];
  let inclusions = [];
  let hazards = [];
  let hitFlashN1 = 0;
  let hitFlashN2 = 0;
  let totalSamples = 0;
  let accurateSamples = 0;
  let lockMilestone = 0;

  function addPopup(x, y, text, color = "#ffd36e") {
    popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function getAccuracyPct() {
    if (totalSamples < 10) return 100;
    return Math.round((accurateSamples / totalSamples) * 100);
  }

  // Keyboard state
  const keys = {};

  // Layout metrics (computed on resize)
  let W = 1280;
  let H = 720;
  let layout = {};

  // Audio synthesizer
  let audioEnabled = true;
  let audioCtx = null;
  let motorOscA = null;
  let motorOscB = null;
  let motorGain = null;

  function initAudio() {
    if (audioCtx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
      motorGain = audioCtx.createGain();
      motorGain.gain.value = 0.0;
      motorGain.connect(audioCtx.destination);

      motorOscA = audioCtx.createOscillator();
      motorOscA.type = "triangle";
      motorOscA.frequency.value = 80;
      const gA = audioCtx.createGain();
      gA.gain.value = 0.4;
      motorOscA.connect(gA);
      gA.connect(motorGain);
      motorOscA.start();

      motorOscB = audioCtx.createOscillator();
      motorOscB.type = "sawtooth";
      const filt = audioCtx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.value = 260;
      motorOscB.frequency.value = 95;
      const gB = audioCtx.createGain();
      gB.gain.value = 0.16;
      motorOscB.connect(filt);
      filt.connect(gB);
      gB.connect(motorGain);
      motorOscB.start();
    } catch (_) {
      audioEnabled = false;
    }
  }

  function playChime(freq, dur = 0.25, vol = 0.08) {
    if (!audioEnabled || !audioCtx) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.15, audioCtx.currentTime + dur);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  }

  function computeLayout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = W * 0.5;
    const cy = H * 0.54;
    const unit = Math.min(W / 1200, H / 720);

    // Symmetrical single-screen layout:
    // Twin motors on opposite sides, two-node potentiometer in the center
    const motorR = Math.max(50, Math.min(72, 68 * unit + 14));
    const motorSpan = Math.min(W * 0.37, 420);
    const potW = Math.max(240, Math.min(motorSpan * 2 - motorR * 2 - 56, 520));
    const potX = cx - potW * 0.5;
    const potY = cy + 6;

    const gearY = cy - Math.max(120, Math.min(165, H * 0.23));
    const gearOuterR = Math.max(38, Math.min(54, 48 * unit + 8));
    const gearMidR = Math.max(48, Math.min(66, 58 * unit + 10));

    layout = {
      cx,
      cy,
      unit,
      potX,
      potY,
      potW,
      potH: 28,
      motorAX: cx - motorSpan,
      motorBX: cx + motorSpan,
      motorY: potY,
      motorR,
      gearAX: cx - (gearMidR + gearOuterR * 0.92),
      gearBX: cx + (gearMidR + gearOuterR * 0.92),
      gearY,
      gearMidX: cx,
      gearMidY: gearY,
      gearOuterR,
      gearMidR
    };
  }

  function seedCavern() {
    dust = Array.from({ length: 55 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 1 + Math.random() * 2.4,
      vx: (Math.random() - 0.5) * 14,
      vy: -8 - Math.random() * 14,
      alpha: 0.2 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2
    }));

    inclusions = [
      { x: 0.11, y: 0.28, r: 44, type: "fern", rot: -0.4 },
      { x: 0.89, y: 0.26, r: 48, type: "dragonfly", rot: 0.35 },
      { x: 0.08, y: 0.68, r: 36, type: "shell", rot: 0.2 },
      { x: 0.92, y: 0.64, r: 38, type: "fern", rot: 0.6 }
    ];

    // Drifting amber resin & ember shard hazards (two distinguishable droplet types)
    hazards = Array.from({ length: 4 }, (_, i) => ({
      type: i % 2 === 0 ? "amber" : "ember",
      x: W * (0.2 + i * 0.2),
      y: H * (0.18 + (i % 2) * 0.12),
      vx: (i % 2 === 0 ? 1 : -1) * (28 + i * 8),
      vy: 48 + i * 10,
      r: 10 + (i % 2) * 3,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 3,
      cooldown: 0
    }));
  }

  function loadStage(idx) {
    stageIdx = idx;
    const s = STAGES[stageIdx];
    n1 = s.initN1;
    n2 = s.initN2;
    targetN1 = s.initN1;
    targetN2 = s.initN2;
    lockProgress = 0;
    lockMilestone = 0;
    stageTime = 0;
    heatA = 0;
    heatB = 0;
    sparks = [];
    stageBadge.textContent = `STAGE ${stageIdx + 1} / ${STAGES.length}`;
    stageNameEl.textContent = s.name;
  }

  function getCircuitValues() {
    const s = STAGES[stageIdx];
    const surge = s.surgeAmp > 0 ? Math.sin(stageTime * 0.9) * s.surgeAmp : 0;
    const vin = Math.max(4, s.vin + surge);
    const r1 = n1 * s.rTotal;
    const r2 = (n2 - n1) * s.rTotal;
    const r3 = (1 - n2) * s.rTotal;
    const va = vin * (r1 / s.rTotal);
    const vBridge = vin * (r2 / s.rTotal);
    const vb = vin * (r3 / s.rTotal);
    const current = vin / s.rTotal; // Amps (total series current)
    return { vin, r1, r2, r3, va, vBridge, vb, current, surge };
  }

  function spawnSpark(x, y, color = "#ffd36e") {
    if (sparks.length > 90) return;
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 140;
      sparks.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
        color
      });
    }
  }

  // ------------------------------------------------------------------
  // Input Handling (Mouse / Touch / Keyboard)
  // ------------------------------------------------------------------
  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches ? e.touches[0] : e;
    return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
  }

  function hitNode(px, py) {
    const x1 = layout.potX + n1 * layout.potW;
    const x2 = layout.potX + n2 * layout.potW;
    const y = layout.potY;
    const d1 = Math.hypot(px - x1, py - y);
    const d2 = Math.hypot(px - x2, py - y);
    if (d1 < 30 && d1 <= d2) return "n1";
    if (d2 < 30) return "n2";
    return null;
  }

  function setNodeFromX(which, px) {
    const minGap = 0.08;
    const t = Math.max(0.05, Math.min(0.95, (px - layout.potX) / layout.potW));
    if (which === "n1") {
      targetN1 = Math.max(0.05, Math.min(targetN2 - minGap, t));
    } else if (which === "n2") {
      targetN2 = Math.min(0.95, Math.max(targetN1 + minGap, t));
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!running) return;
    const pos = getPointerPos(e);
    const hit = hitNode(pos.x, pos.y);
    if (hit) {
      dragging = hit;
      canvas.setPointerCapture(e.pointerId);
      playChime(hit === "n1" ? 320 : 390, 0.08, 0.04);
    } else if (Math.abs(pos.y - layout.potY) < 38 && pos.x >= layout.potX && pos.x <= layout.potX + layout.potW) {
      const t = (pos.x - layout.potX) / layout.potW;
      dragging = Math.abs(t - n1) <= Math.abs(t - n2) ? "n1" : "n2";
      setNodeFromX(dragging, pos.x);
      canvas.setPointerCapture(e.pointerId);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const pos = getPointerPos(e);
    if (dragging) {
      setNodeFromX(dragging, pos.x);
      canvas.style.cursor = "grabbing";
    } else {
      hoverNode = hitNode(pos.x, pos.y);
      canvas.style.cursor = hoverNode ? "grab" : "default";
    }
  });

  canvas.addEventListener("pointerup", () => {
    dragging = null;
    canvas.style.cursor = hoverNode ? "grab" : "default";
  });

  // Mouse wheel fine-tuning over the potentiometer track or nodes
  canvas.addEventListener("wheel", (e) => {
    if (!running) return;
    const pos = getPointerPos(e);
    if (Math.abs(pos.y - layout.potY) < 70 && pos.x >= layout.potX - 40 && pos.x <= layout.potX + layout.potW + 40) {
      e.preventDefault();
      const delta = (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 0.008 : 0.025);
      const t = (pos.x - layout.potX) / layout.potW;
      const minGap = 0.08;
      if (Math.abs(t - targetN1) <= Math.abs(t - targetN2)) {
        targetN1 = Math.max(0.05, Math.min(targetN2 - minGap, targetN1 + delta));
      } else {
        targetN2 = Math.min(0.95, Math.max(targetN1 + minGap, targetN2 + delta));
      }
    }
  }, { passive: false });

  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code)) {
      e.preventDefault();
    }
    keys[e.code] = true;
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });
  window.addEventListener("resize", computeLayout);

  // Buttons
  let selectedStartStage = 0;
  let unlockedStage = Math.max(0, Number(localStorage.getItem("amberPot_unlockedStage") || 0));

  function renderLevelGrid() {
    if (!levelGrid) return;
    levelGrid.innerHTML = "";
    STAGES.forEach((s, idx) => {
      const locked = idx > unlockedStage;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.disabled = locked;
      btn.className = `level-card${idx === selectedStartStage ? " active" : ""}`;
      if (locked) btn.style.opacity = "0.45";
      btn.innerHTML = `
        <div class="lvl-num">
          <span>LVL ${idx + 1}</span>
          <span class="diff-pill ${locked ? "" : s.diffClass}">${locked ? "LOCKED" : s.difficulty}</span>
        </div>
        <div class="lvl-name">${s.name}</div>
      `;
      btn.addEventListener("click", () => {
        if (locked) return;
        selectedStartStage = idx;
        renderLevelGrid();
        playChime(320 + idx * 45, 0.1, 0.04);
      });
      levelGrid.appendChild(btn);
    });
  }

  levelsBtn.addEventListener("click", () => {
    running = false;
    selectedStartStage = stageIdx;
    renderLevelGrid();
    clearOverlay.classList.add("hidden");
    victoryOverlay.classList.add("hidden");
    failureOverlay.classList.add("hidden");
    startOverlay.classList.remove("hidden");
  });

  startBtn.addEventListener("click", () => {
    initAudio();
    startOverlay.classList.add("hidden");
    running = true;
    loadStage(selectedStartStage);
    playChime(440, 0.35, 0.08);
  });

  renderLevelGrid();

  nextBtn.addEventListener("click", () => {
    clearOverlay.classList.add("hidden");
    loadStage(stageIdx + 1);
    running = true;
    playChime(490, 0.28, 0.07);
  });

  function instantRestart() {
    clearOverlay.classList.add("hidden");
    victoryOverlay.classList.add("hidden");
    failureOverlay.classList.add("hidden");
    startOverlay.classList.add("hidden");

    score = 0;
    totalSamples = 0;
    accurateSamples = 0;
    elapsed = 0;
    stageTime = 0;
    shake = 0;
    hitFlashN1 = 0;
    hitFlashN2 = 0;
    dragging = null;

    angleA = 0;
    angleB = 0;
    angleMid = 0;
    rpmA = 0;
    rpmB = 0;
    heatA = 0;
    heatB = 0;
    ringAngleA = 0;
    ringAngleB = 0;
    ringAngleMid = 0;
    ringVelA = 0;
    ringVelB = 0;
    ringVelMid = 0;

    sparks = [];
    popups = [];
    seedCavern();
    loadStage(0);
    hudScore.textContent = "0";
    hudTimer.textContent = "0.0s";
    running = true;
    playChime(440, 0.28, 0.07);
  }

  replayBtn.addEventListener("click", instantRestart);

  retryStageBtn.addEventListener("click", () => {
    failureOverlay.classList.add("hidden");
    sparks = [];
    popups = [];
    hitFlashN1 = 0;
    hitFlashN2 = 0;
    seedCavern();
    loadStage(stageIdx);
    running = true;
    playChime(360, 0.25, 0.06);
  });

  restartAllBtn.addEventListener("click", instantRestart);

  resetBtn.addEventListener("click", instantRestart);

  audioBtn.addEventListener("click", () => {
    initAudio();
    audioEnabled = !audioEnabled;
    audioBtn.textContent = audioEnabled ? "Sound: ON" : "Sound: OFF";
    if (!audioEnabled && motorGain) motorGain.gain.value = 0;
  });

  // ------------------------------------------------------------------
  // Update Loop
  // ------------------------------------------------------------------
  function update(dt) {
    elapsed += dt;

    // Ambient dust always floats
    for (const d of dust) {
      d.x += (d.vx + Math.sin(elapsed * 0.6 + d.phase) * 8) * dt;
      d.y += d.vy * dt;
      if (d.y < -10) { d.y = H + 10; d.x = Math.random() * W; }
      if (d.x < -10) d.x = W + 10;
      if (d.x > W + 10) d.x = -10;
    }

    // Sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 260 * dt;
      sp.life -= dt;
      if (sp.life <= 0) sparks.splice(i, 1);
    }

    // Floating instant visual feedback popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.y -= 36 * dt;
      p.life -= dt;
      if (p.life <= 0) popups.splice(i, 1);
    }

    shake = Math.max(0, shake - dt * 18);
    hitFlashN1 = Math.max(0, hitFlashN1 - dt * 3.5);
    hitFlashN2 = Math.max(0, hitFlashN2 - dt * 3.5);

    // Update drifting amber crystal hazards & accurate sprite collision detection
    const nodeX1 = layout.potX + n1 * layout.potW;
    const nodeX2 = layout.potX + n2 * layout.potW;
    const nodeY = layout.potY;
    const nodeR = 17;

    for (const h of hazards) {
      const speedMult = stageIdx === 2 ? 2.4 : stageIdx === 1 ? 1.85 : 1.0;
      h.x += h.vx * speedMult * dt;
      h.y += h.vy * speedMult * dt;
      h.rot += h.vrot * speedMult * dt;
      h.cooldown = Math.max(0, h.cooldown - dt);

      // Wrap around cavern bounds cleanly
      if (h.y > H + 20) {
        h.y = -18;
        h.x = layout.potX + Math.random() * layout.potW;
      }
      if (h.x < 16 || h.x > W - 16) h.vx *= -1;

      if (running && h.cooldown <= 0) {
        const rSum = h.r + nodeR;
        const rSumSq = rSum * rSum;
        const dx1 = h.x - nodeX1;
        const dy1 = h.y - nodeY;
        const dx2 = h.x - nodeX2;
        const dy2 = h.y - nodeY;
        const hitN1 = (dx1 * dx1 + dy1 * dy1) < rSumSq;
        const hitN2 = (dx2 * dx2 + dy2 * dy2) < rSumSq;
        if (hitN1 || hitN2) {
          h.cooldown = 0.65;
          h.vy = -Math.abs(h.vy) * 0.8; // deflect shard without blocking player wiper
          spawnSpark(hitN1 ? nodeX1 : nodeX2, nodeY, "#ff7847");
          playChime(190, 0.12, 0.05);
          shake = Math.max(shake, 3);
          if (hitN1) hitFlashN1 = 1;
          if (hitN2) hitFlashN2 = 1;
          // Small lock progress penalty without interrupting smooth player movement
          lockProgress = Math.max(0, lockProgress - 0.08);
        }
      }
    }

    if (!running) {
      angleA += dt * 0.55;
      angleB -= dt * 0.55;
      angleMid -= dt * 0.35;
      if (motorGain) motorGain.gain.value = 0;
      return;
    }

    stageTime += dt;

    // Smooth keyboard control for nodes (Shift for fine precision, Q/E to slide both together)
    const fine = keys["ShiftLeft"] || keys["ShiftRight"];
    const speed = (fine ? 0.14 : 0.45) * dt;
    const minGap = 0.08;
    if (keys["KeyA"]) targetN1 = Math.max(0.05, targetN1 - speed);
    if (keys["KeyD"]) targetN1 = Math.min(targetN2 - minGap, targetN1 + speed);
    if (keys["ArrowLeft"] || keys["KeyJ"]) targetN2 = Math.max(targetN1 + minGap, targetN2 - speed);
    if (keys["ArrowRight"] || keys["KeyL"]) targetN2 = Math.min(0.95, targetN2 + speed);

    // Slide both nodes together to shift voltage between Motor A and Motor B while keeping R2 fixed
    if (keys["KeyQ"]) {
      const shift = Math.min(speed, targetN1 - 0.05);
      targetN1 -= shift;
      targetN2 -= shift;
    }
    if (keys["KeyE"]) {
      const shift = Math.min(speed, 0.95 - targetN2);
      targetN1 += shift;
      targetN2 += shift;
    }

    // Critically-damped smooth interpolation for buttery wiper motion
    const ease = 1 - Math.exp(-16 * dt);
    n1 += (targetN1 - n1) * ease;
    n2 += (targetN2 - n2) * ease;

    const s = STAGES[stageIdx];
    const cv = getCircuitValues();

    // Motor angular speeds driven accurately by divided output voltage, static friction deadband, and load
    const startV = 0.8; // Minimum voltage to overcome static friction
    const effVA = Math.max(0, cv.va - startV);
    const effVB = Math.max(0, cv.vb - startV);
    const targetRpmA = (effVA / s.loadA) * 0.72;
    const targetRpmB = (effVB / s.loadB) * 0.72;
    const torqueRespA = Math.min(1, dt * (2.5 + effVA * 0.45));
    const torqueRespB = Math.min(1, dt * (2.5 + effVB * 0.45));
    rpmA += (targetRpmA - rpmA) * torqueRespA;
    rpmB += (targetRpmB - rpmB) * torqueRespB;

    angleA += rpmA * dt;
    angleB -= rpmB * dt;
    // Coupled central differential gear responds to both motors' speed & balance
    const velMid = (rpmB - rpmA) * 0.55 + Math.min(rpmA, rpmB) * 0.38;
    angleMid += velMid * dt;

    // Transfer angular momentum from coupled gears to neighbouring puzzle rings
    const coupling = 1 - Math.exp(-3.2 * dt);
    ringVelA += (-rpmA * 0.45 - ringVelA) * coupling;
    ringVelB += (rpmB * 0.45 - ringVelB) * coupling;
    ringVelMid += (-velMid * 0.52 - ringVelMid) * coupling;

    ringAngleA += ringVelA * dt;
    ringAngleB += ringVelB * dt;
    ringAngleMid += ringVelMid * dt;

    // Overvolt heat & sparks -> failure if sustained to 100%
    if (cv.va > s.maxSafeV) {
      heatA = Math.min(1, heatA + dt * 0.65);
      if (Math.random() < 0.35) spawnSpark(layout.motorAX, layout.motorY, "#ff7847");
      shake = Math.max(shake, 2.5);
    } else {
      heatA = Math.max(0, heatA - dt * 0.6);
    }
    if (cv.vb > s.maxSafeV) {
      heatB = Math.min(1, heatB + dt * 0.65);
      if (Math.random() < 0.35) spawnSpark(layout.motorBX, layout.motorY, "#ff7847");
      shake = Math.max(shake, 2.5);
    } else {
      heatB = Math.max(0, heatB - dt * 0.6);
    }

    if (heatA >= 1 || heatB >= 1) {
      running = false;
      shake = 10;
      const which = heatA >= 1 ? "Motor A" : "Motor B";
      failureDesc.textContent = `${which} exceeded safe voltage (${s.maxSafeV.toFixed(1)}V) and overloaded!`;
      failureStats.innerHTML = `
        <div class="stat-chip">Score<b>${score}</b></div>
        <div class="stat-chip">Best<b>${highScore}</b></div>
        <div class="stat-chip">Accuracy<b>${getAccuracyPct()}%</b></div>
      `;
      failureOverlay.classList.remove("hidden");
      playChime(140, 0.45, 0.1);
      return;
    }

    // Audio hum
    if (audioEnabled && audioCtx && motorGain) {
      motorGain.gain.setTargetAtTime(0.035, audioCtx.currentTime, 0.08);
      motorOscA.frequency.setTargetAtTime(60 + rpmA * 22, audioCtx.currentTime, 0.08);
      motorOscB.frequency.setTargetAtTime(68 + rpmB * 22, audioCtx.currentTime, 0.08);
    }

    // Check resonance conditions
    const okA = Math.abs(cv.va - s.targetA) <= s.tolA;
    const okB = Math.abs(cv.vb - s.targetB) <= s.tolB;
    const okBridge = !s.useBridge || Math.abs(cv.vBridge - s.targetBridge) <= s.tolBridge;

    totalSamples += 1;
    if (okA && okB && okBridge) accurateSamples += 1;

    // Throttle DOM HUD updates (~15Hz) to avoid layout thrashing while staying crisp
    hudAccum += dt;
    if (hudAccum >= 0.065) {
      hudAccum = 0;
      hudVin.textContent = `${cv.vin.toFixed(1)}V`;
      hudVa.textContent = `${cv.va.toFixed(1)}V`;
      hudVb.textContent = `${cv.vb.toFixed(1)}V`;
      hudScore.textContent = Math.floor(score).toString();
      hudTimer.textContent = `${stageTime.toFixed(1)}s`;

      const setStatus = (el, ok, heat) => {
        if (heat > 0.25) {
          el.textContent = "OVERHEAT";
          el.className = "status warn";
        } else if (ok) {
          el.textContent = "LOCKED";
          el.className = "status ok";
        } else {
          el.textContent = "TUNING";
          el.className = "status";
        }
      };
      setStatus(hudStatusA, okA, heatA);
      setStatus(hudStatusB, okB, heatB);
    }

    if (okA && okB && okBridge && heatA < 0.9 && heatB < 0.9) {
      lockProgress = Math.min(1, lockProgress + dt / s.holdTime);
      // Accurate live timing score while holding resonance
      const errA = Math.abs(cv.va - s.targetA) / s.tolA;
      const errB = Math.abs(cv.vb - s.targetB) / s.tolB;
      const precision = Math.max(0.5, 1.5 - (errA + errB) * 0.5);
      addScore(dt * 40 * precision);

      if (lockProgress >= 0.25 && lockMilestone < 1) {
        lockMilestone = 1;
        addPopup(layout.gearMidX, layout.gearMidY - layout.gearMidR - 12, "SYNCING!", "#ffd36e");
        playChime(392, 0.12, 0.04);
      } else if (lockProgress >= 0.5 && lockMilestone < 2) {
        lockMilestone = 2;
        addScore(50);
        addPopup(layout.gearMidX, layout.gearMidY - layout.gearMidR - 12, "HOLD STEADY +50", "#8cff9e");
        playChime(493.88, 0.14, 0.05);
      } else if (lockProgress >= 0.8 && lockMilestone < 3) {
        lockMilestone = 3;
        addScore(100);
        addPopup(layout.gearMidX, layout.gearMidY - layout.gearMidR - 12, "ALMOST LOCKED! +100", "#7dffb3");
        playChime(587.33, 0.16, 0.06);
      }

      if (Math.random() < 0.28) {
        spawnSpark(layout.gearMidX + (Math.random() - 0.5) * 40, layout.gearMidY + (Math.random() - 0.5) * 40, "#ffe48f");
      }
      if (lockProgress >= 1) {
        running = false;
        shake = 7;
        addScore(Math.max(150, Math.round(500 - stageTime * 12)));
        for (let i = 0; i < 24; i++) {
          spawnSpark(layout.gearMidX, layout.gearMidY, i % 2 ? "#ffd36e" : "#ff9b2e");
        }
        playChime(523.25, 0.35, 0.09);
        setTimeout(() => playChime(659.25, 0.4, 0.09), 110);
        setTimeout(() => playChime(783.99, 0.5, 0.09), 220);

        if (stageIdx < STAGES.length - 1) {
          if (stageIdx + 1 > unlockedStage) {
            unlockedStage = stageIdx + 1;
            try { localStorage.setItem("amberPot_unlockedStage", String(unlockedStage)); } catch (_) {}
          }
          clearTitle.textContent = `Stage ${stageIdx + 1} Unsealed`;
          clearDesc.textContent = `"${s.name}" stabilized! Level ${stageIdx + 2} (${STAGES[stageIdx + 1].name}) is now unlocked.`;
          clearStats.innerHTML = `
            <div class="stat-chip">Time<b>${stageTime.toFixed(1)}s</b></div>
            <div class="stat-chip">V<sub>A</sub> / V<sub>B</sub><b>${cv.va.toFixed(1)}V / ${cv.vb.toFixed(1)}V</b></div>
            <div class="stat-chip">Bridge<b>${cv.vBridge.toFixed(1)}V</b></div>
          `;
          clearOverlay.classList.remove("hidden");
        } else {
          victoryStats.innerHTML = `
            <div class="stat-chip">Final Score<b>${score}</b></div>
            <div class="stat-chip">Best<b>${highScore}</b></div>
            <div class="stat-chip">Accuracy<b>${getAccuracyPct()}%</b></div>
          `;
          victoryOverlay.classList.remove("hidden");
        }
      }
    } else {
      lockProgress = Math.max(0, lockProgress - dt * 0.45);
      if (lockProgress < 0.2) lockMilestone = 0;
    }
  }

  // ------------------------------------------------------------------
  // Rendering Helpers
  // ------------------------------------------------------------------
  function drawCavernBackground() {
    const isLevel2 = stageIdx === 1;
    const isLevel3 = stageIdx === 2;
    // Deep amber gradient cavern (distinct lighting per chamber)
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.38, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    if (isLevel3) {
      bg.addColorStop(0, "#7a1111");
      bg.addColorStop(0.38, "#521408");
      bg.addColorStop(0.68, "#2b0608");
      bg.addColorStop(1, "#0d0102");
    } else if (isLevel2) {
      bg.addColorStop(0, "#6b240b");
      bg.addColorStop(0.45, "#3a0e05");
      bg.addColorStop(1, "#120402");
    } else {
      bg.addColorStop(0, "#4e280d");
      bg.addColorStop(0.45, "#2b1507");
      bg.addColorStop(1, "#0f0703");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Volumetric warm light shafts from upper amber fissure
    ctx.save();
    for (let i = -1; i <= 1; i++) {
      const grad = ctx.createLinearGradient(W * 0.5 + i * 160, 0, W * 0.5 + i * 240, H * 0.85);
      if (isLevel3) {
        grad.addColorStop(0, "rgba(255, 200, 62, 0.28)");
        grad.addColorStop(0.45, "rgba(255, 92, 24, 0.14)");
        grad.addColorStop(1, "rgba(160, 12, 18, 0)");
      } else if (isLevel2) {
        grad.addColorStop(0, "rgba(255, 118, 42, 0.22)");
        grad.addColorStop(0.6, "rgba(210, 62, 18, 0.08)");
        grad.addColorStop(1, "rgba(210, 62, 18, 0)");
      } else {
        grad.addColorStop(0, "rgba(255, 190, 82, 0.14)");
        grad.addColorStop(0.6, "rgba(255, 140, 30, 0.04)");
        grad.addColorStop(1, "rgba(255, 140, 30, 0)");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + i * 120 - 40, 0);
      ctx.lineTo(W * 0.5 + i * 120 + 60, 0);
      ctx.lineTo(W * 0.5 + i * 260 + 180, H);
      ctx.lineTo(W * 0.5 + i * 260 - 120, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Glowing amber crystal clusters for Level 2
    if (isLevel2) {
      const clusters = [
        { x: W * 0.06, y: H * 0.82, dir: -1 },
        { x: W * 0.94, y: H * 0.82, dir: -1 },
        { x: W * 0.18, y: H * 0.1, dir: 1 },
        { x: W * 0.82, y: H * 0.1, dir: 1 }
      ];
      const pulse = 0.75 + Math.sin(elapsed * 2.4) * 0.25;
      for (const c of clusters) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.shadowColor = "#ff7d2b";
        ctx.shadowBlur = 24 * pulse;
        for (let k = -1; k <= 1; k++) {
          ctx.save();
          ctx.rotate(k * 0.34);
          ctx.fillStyle = k === 0 ? "rgba(255, 175, 65, 0.82)" : "rgba(235, 95, 28, 0.72)";
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(0, c.dir * (48 - Math.abs(k) * 14));
          ctx.lineTo(10, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // Glowing fossilized amber resin inclusions
    for (const inc of inclusions) {
      const ix = inc.x * W;
      const iy = inc.y * H;
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(inc.rot);
      const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, inc.r);
      rg.addColorStop(0, "rgba(255, 184, 70, 0.34)");
      rg.addColorStop(0.7, "rgba(210, 105, 18, 0.16)");
      rg.addColorStop(1, "rgba(210, 105, 18, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(0, 0, inc.r * 1.15, inc.r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trapped fossil silhouette
      ctx.strokeStyle = "rgba(42, 18, 4, 0.55)";
      ctx.lineWidth = 2;
      if (inc.type === "fern") {
        ctx.beginPath();
        ctx.moveTo(-22, 12);
        ctx.quadraticCurveTo(0, -4, 24, -14);
        ctx.stroke();
        for (let k = -14; k <= 16; k += 7) {
          ctx.beginPath();
          ctx.moveTo(k, -k * 0.35);
          ctx.lineTo(k - 4, -k * 0.35 - 10);
          ctx.moveTo(k, -k * 0.35);
          ctx.lineTo(k + 6, -k * 0.35 + 8);
          ctx.stroke();
        }
      } else if (inc.type === "dragonfly") {
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(22, 0);
        ctx.stroke();
        ctx.fillStyle = "rgba(42, 18, 4, 0.38)";
        ctx.beginPath();
        ctx.ellipse(4, -9, 14, 4, -0.3, 0, Math.PI * 2);
        ctx.ellipse(4, 9, 14, 4, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 4.5; a += 0.35) {
          const rr = a * 1.8;
          const sx = Math.cos(a) * rr;
          const sy = Math.sin(a) * rr;
          if (a === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Stalactites & stalagmites framing
    ctx.fillStyle = "#160a03";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const topPts = 14;
    for (let i = 0; i <= topPts; i++) {
      const tx = (i / topPts) * W;
      const th = i % 2 === 0 ? 18 + ((i * 37) % 24) : 48 + ((i * 53) % 44);
      ctx.lineTo(tx, th);
    }
    ctx.lineTo(W, 0);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let i = 0; i <= topPts; i++) {
      const bx = (i / topPts) * W;
      const bh = H - (i % 2 === 0 ? 14 + ((i * 29) % 20) : 34 + ((i * 41) % 30));
      ctx.lineTo(bx, bh);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Molten gold & crimson horizon glow for Level 3
    if (isLevel3) {
      const pulse = 0.72 + Math.sin(elapsed * 3.1) * 0.28;
      const lava = ctx.createRadialGradient(W * 0.5, H * 0.96, 20, W * 0.5, H * 0.96, W * 0.55);
      lava.addColorStop(0, `rgba(255, 206, 72, ${0.38 * pulse})`);
      lava.addColorStop(0.45, `rgba(255, 76, 18, ${0.22 * pulse})`);
      lava.addColorStop(1, "rgba(120, 8, 12, 0)");
      ctx.fillStyle = lava;
      ctx.fillRect(0, H * 0.45, W, H * 0.55);
    }

    // Floating amber dust spores (stronger glowing embers on Level 2 & molten gold on Level 3)
    for (const d of dust) {
      if (isLevel3) {
        ctx.save();
        ctx.shadowColor = "#ffba38";
        ctx.shadowBlur = 14;
        ctx.fillStyle = `rgba(255, 212, 92, ${Math.min(1, d.alpha * 1.5)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 1.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (isLevel2) {
        ctx.save();
        ctx.shadowColor = "#ff6a26";
        ctx.shadowBlur = 10;
        ctx.fillStyle = `rgba(255, 140, 62, ${Math.min(1, d.alpha * 1.4)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(255, 200, 110, ${d.alpha})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPuzzleRing(x, y, radius, angle, notches, color, glowAlpha = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (glowAlpha > 0.05) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 16 * glowAlpha;
    }

    // Outer engraved brass puzzle ring
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 200, 110, 0.28)";
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45 + 0.55 * glowAlpha;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // Alignment notches / amber runes around the ring
    for (let i = 0; i < notches; i++) {
      const a = (i / notches) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = glowAlpha > 0.4 ? "#8cff9e" : color;
      ctx.beginPath();
      ctx.roundRect(radius - 6, -3, 12, 6, 3);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawGear(x, y, radius, teeth, angle, fill, rim, glowAlpha = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (glowAlpha > 0.02) {
      ctx.shadowColor = "#ffb648";
      ctx.shadowBlur = 22 * glowAlpha;
    }

    const innerR = radius * 0.84;
    const outerR = radius * 1.03;
    const step = (Math.PI * 2) / teeth;

    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.18;
      const a2 = a0 + step * 0.34;
      const a3 = a0 + step * 0.62;
      const a4 = a0 + step * 0.78;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
      ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
    }
    ctx.closePath();

    const g = ctx.createRadialGradient(-radius * 0.25, -radius * 0.25, radius * 0.1, 0, 0, radius);
    g.addColorStop(0, fill);
    g.addColorStop(1, rim);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255, 224, 150, 0.38)";
    ctx.stroke();

    // Spokes
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#1d0f05";
    for (let i = 0; i < 6; i++) {
      const sa = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(sa) * radius * 0.48, Math.sin(sa) * radius * 0.48, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center amber hub
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = "#ffb648";
    ctx.fill();
    ctx.strokeStyle = "#4d2407";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.restore();
  }

  function drawWire(points, color, current, dashed = false) {
    ctx.save();
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = "rgba(50, 26, 10, 0.9)";
    ctx.lineWidth = 8;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    if (dashed) {
      ctx.setLineDash([10, 10]);
      ctx.lineDashOffset = -elapsed * (45 + current * 180);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawMotor(x, y, r, label, voltage, targetV, tol, heat, angle, ok, rpm = 0) {
    ctx.save();
    // Glow ring if resonant or overheating
    if (heat > 0.15) {
      ctx.shadowColor = "#ff4e1f";
      ctx.shadowBlur = 28 * heat;
    } else if (ok) {
      ctx.shadowColor = "#ffc452";
      ctx.shadowBlur = 24;
    }

    // Outer brass casing
    const mg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 6, x, y, r);
    mg.addColorStop(0, "#7d5324");
    mg.addColorStop(1, "#2a1608");
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = heat > 0.25 ? "#ff6838" : ok ? "#ffd46b" : "#b8823c";
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Rotating armature coils
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? "#d9822b" : "#a85c1b";
      ctx.fillRect(-8, -r * 0.72, 16, r * 0.38);
    }
    ctx.fillStyle = ok ? "#ffcf66" : "#d9923b";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Diegetic Voltage Gauge below motor
    const gw = r * 2.15;
    const gh = 14;
    const gx = x - gw * 0.5;
    const gy = y + r + 18;
    const maxV = Math.max(STAGES[stageIdx].vin * 0.85, 12);

    ctx.fillStyle = "rgba(18, 10, 4, 0.85)";
    ctx.strokeStyle = "rgba(255, 182, 72, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(gx, gy, gw, gh, 7);
    ctx.fill();
    ctx.stroke();

    // Target green/amber zone
    const tz0 = Math.max(0, (targetV - tol) / maxV) * gw;
    const tz1 = Math.min(1, (targetV + tol) / maxV) * gw;
    ctx.fillStyle = ok ? "rgba(120, 235, 140, 0.48)" : "rgba(255, 200, 90, 0.32)";
    ctx.fillRect(gx + tz0, gy + 1, Math.max(4, tz1 - tz0), gh - 2);

    // Current voltage needle
    const vx = gx + Math.max(0, Math.min(1, voltage / maxV)) * gw;
    ctx.fillStyle = heat > 0.25 ? "#ff5c33" : ok ? "#8cff9e" : "#ffd27a";
    ctx.fillRect(vx - 2.5, gy - 4, 5, gh + 8);

    // Label
    ctx.textAlign = "center";
    ctx.font = "800 14px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#ffe8c2";
    ctx.fillText(label, x, y - r - 38);

    // Prominent voltage pill above motor
    ctx.fillStyle = "rgba(18, 10, 4, 0.9)";
    ctx.strokeStyle = heat > 0.25 ? "#ff6838" : ok ? "#8cff9e" : "rgba(255, 182, 72, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 56, y - r - 30, 112, 24, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = "700 15px ui-monospace, monospace";
    ctx.fillStyle = heat > 0.25 ? "#ff7c57" : ok ? "#8cff9e" : "#ffd27a";
    ctx.fillText(`${voltage.toFixed(1)} V`, x, y - r - 13);

    ctx.font = "600 12px ui-monospace, monospace";
    ctx.fillStyle = "#e6c69c";
    const displayRpm = Math.round(rpm * 60);
    const estWatts = ((voltage * voltage) / 10).toFixed(1);
    ctx.fillText(`Target: ${targetV.toFixed(1)}V  •  ${displayRpm} RPM`, x, gy + gh + 18);
    ctx.fillStyle = "#b88b5a";
    ctx.fillText(`Power: ${estWatts} W`, x, gy + gh + 34);
    ctx.restore();
  }

  function drawPotentiometer(cv) {
    const s = STAGES[stageIdx];
    const { potX, potY, potW, potH } = layout;
    const x1 = potX + n1 * potW;
    const x2 = potX + n2 * potW;

    // Backing brass panel
    ctx.save();
    ctx.fillStyle = "rgba(28, 15, 6, 0.86)";
    ctx.strokeStyle = "rgba(255, 182, 72, 0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(potX - 38, potY - 50, potW + 76, 108, 16);
    ctx.fill();
    ctx.stroke();

    // Title & supply voltage
    ctx.font = "700 12px ui-monospace, monospace";
    ctx.fillStyle = "#ffb648";
    ctx.textAlign = "left";
    ctx.fillText(`Vin = ${cv.vin.toFixed(1)}V`, potX - 20, potY - 28);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe8c2";
    ctx.fillText(`TWO-NODE POTENTIOMETER (R = ${s.rTotal}Ω  •  I = ${(cv.current * 1000).toFixed(0)} mA)`, potX + potW * 0.5, potY - 28);
    ctx.textAlign = "right";
    ctx.fillStyle = "#c99746";
    ctx.fillText("GND 0V", potX + potW + 20, potY - 28);

    // Track segments R1, R2, R3
    ctx.lineWidth = 1;
    // R1
    ctx.fillStyle = "rgba(255, 145, 50, 0.72)";
    ctx.beginPath();
    ctx.roundRect(potX, potY - potH * 0.5, Math.max(0, x1 - potX), potH, [8, 0, 0, 8]);
    ctx.fill();
    // R2 (Bridge)
    ctx.fillStyle = s.useBridge ? "rgba(110, 210, 255, 0.65)" : "rgba(180, 120, 60, 0.42)";
    ctx.fillRect(x1, potY - potH * 0.5, Math.max(0, x2 - x1), potH);
    // R3
    ctx.fillStyle = "rgba(255, 196, 82, 0.72)";
    ctx.beginPath();
    ctx.roundRect(x2, potY - potH * 0.5, Math.max(0, potX + potW - x2), potH, [0, 8, 8, 0]);
    ctx.fill();

    // Brass frame around resistive track
    ctx.strokeStyle = "rgba(255, 220, 150, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(potX, potY - potH * 0.5, potW, potH, 8);
    ctx.stroke();

    // Segment readouts below track
    ctx.font = "600 12px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffb970";
    ctx.fillText(`R₁ ${cv.r1.toFixed(0)}Ω (${cv.va.toFixed(1)}V)`, potX + (x1 - potX) * 0.5, potY + 34);
    ctx.fillStyle = s.useBridge ? "#9be4ff" : "#caa074";
    ctx.fillText(`R₂ ${cv.r2.toFixed(0)}Ω (${cv.vBridge.toFixed(1)}V)`, (x1 + x2) * 0.5, potY + 34);
    ctx.fillStyle = "#ffe08a";
    ctx.fillText(`R₃ ${cv.r3.toFixed(0)}Ω (${cv.vb.toFixed(1)}V)`, x2 + (potX + potW - x2) * 0.5, potY + 34);

    // Draw draggable nodes N1 and N2
    const nodes = [
      { id: "n1", x: x1, label: "N₁", color: "#ff9d3b", flash: hitFlashN1 },
      { id: "n2", x: x2, label: "N₂", color: "#ffd35e", flash: hitFlashN2 }
    ];
    for (const nd of nodes) {
      const active = dragging === nd.id || hoverNode === nd.id;
      ctx.save();
      ctx.translate(nd.x, potY);
      ctx.shadowColor = nd.flash > 0.1 ? "#ff5c33" : nd.color;
      ctx.shadowBlur = nd.flash > 0.1 ? 28 : (active ? 22 : 10);

      ctx.beginPath();
      ctx.arc(0, 0, active ? 19 : 16, 0, Math.PI * 2);
      ctx.fillStyle = nd.flash > 0.1 ? "#5c1b0a" : "#2b1607";
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = nd.flash > 0.1 ? "#ff6838" : nd.color;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffe8c2";
      ctx.font = "700 12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(nd.label, 0, 1);
      ctx.restore();
    }

    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shake > 0.1) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    drawCavernBackground();

    const s = STAGES[stageIdx];
    const cv = getCircuitValues();
    const okA = Math.abs(cv.va - s.targetA) <= s.tolA;
    const okB = Math.abs(cv.vb - s.targetB) <= s.tolB;
    const okBridge = !s.useBridge || Math.abs(cv.vBridge - s.targetBridge) <= s.tolBridge;

    totalSamples += 1;
    if (okA && okB && okBridge) accurateSamples += 1;

    // Throttle DOM HUD updates (~15Hz) to avoid layout thrashing while staying crisp
    hudAccum += dt;
    if (hudAccum >= 0.065) {
      hudAccum = 0;
      hudVin.textContent = `${cv.vin.toFixed(1)}V`;
      hudVa.textContent = `${cv.va.toFixed(1)}V`;
      hudVb.textContent = `${cv.vb.toFixed(1)}V`;
      hudScore.textContent = Math.floor(score).toString();
      hudTimer.textContent = `${stageTime.toFixed(1)}s`;

      const setStatus = (el, ok, heat) => {
        if (heat > 0.25) {
          el.textContent = "OVERHEAT";
          el.className = "status warn";
        } else if (ok) {
          el.textContent = "LOCKED";
          el.className = "status ok";
        } else {
          el.textContent = "TUNING";
          el.className = "status";
        }
      };
      setStatus(hudStatusA, okA, heatA);
      setStatus(hudStatusB, okB, heatB);
    }

    const x1 = layout.potX + n1 * layout.potW;
    const x2 = layout.potX + n2 * layout.potW;

    // Copper output wires from potentiometer taps directly to twin motors (pulse speed scales with each motor's voltage)
    drawWire([[layout.potX, layout.potY], [layout.motorAX + layout.motorR, layout.motorY]], "#e8842e", cv.va * 0.08, true);
    drawWire([[layout.potX + layout.potW, layout.potY], [layout.motorBX - layout.motorR, layout.motorY]], "#f0c050", cv.vb * 0.08, true);
    drawWire([[layout.motorAX, layout.motorY - layout.motorR], [layout.motorAX, layout.gearY], [layout.gearAX - layout.gearOuterR * 0.4, layout.gearY]], "#e8842e", rpmA * 0.12, true);
    drawWire([[layout.motorBX, layout.motorY - layout.motorR], [layout.motorBX, layout.gearY], [layout.gearBX + layout.gearOuterR * 0.4, layout.gearY]], "#f0c050", rpmB * 0.12, true);
    drawWire([[x1, layout.potY - 14], [x1, layout.potY - 68], [layout.gearMidX - 18, layout.gearMidY + layout.gearMidR]], s.useBridge ? "#6cd4ff" : "#a87038", cv.vBridge * 0.08, s.useBridge);
    drawWire([[x2, layout.potY - 14], [x2, layout.potY - 68], [layout.gearMidX + 18, layout.gearMidY + layout.gearMidR]], s.useBridge ? "#6cd4ff" : "#a87038", cv.vBridge * 0.08, s.useBridge);

    // Coupled meshed gears & neighbouring momentum-driven puzzle rings
    drawPuzzleRing(layout.gearAX, layout.gearY, layout.gearOuterR + 13, ringAngleA, 6, "#ffad42", okA ? 0.9 : Math.min(0.6, Math.abs(ringVelA) * 0.4));
    drawPuzzleRing(layout.gearBX, layout.gearY, layout.gearOuterR + 13, ringAngleB, 6, "#ffd25e", okB ? 0.9 : Math.min(0.6, Math.abs(ringVelB) * 0.4));
    drawPuzzleRing(layout.gearMidX, layout.gearMidY, layout.gearMidR + 28, ringAngleMid, 8, s.useBridge ? "#6cd4ff" : "#ffb648", lockProgress > 0.05 ? 1 : (okBridge ? 0.75 : 0.2));

    drawGear(layout.gearAX, layout.gearY, layout.gearOuterR, 12, angleA, "#b87a30", "#4d270a", okA ? 0.8 : 0);
    drawGear(layout.gearBX, layout.gearY, layout.gearOuterR, 12, angleB, "#c9923a", "#522b0b", okB ? 0.8 : 0);
    drawGear(layout.gearMidX, layout.gearMidY, layout.gearMidR, 16, angleMid, "#e09d38", "#61300b", lockProgress > 0.05 ? 1 : 0);

    // Central Relic Lock Progress Ring around middle gear
    ctx.save();
    ctx.beginPath();
    ctx.arc(layout.gearMidX, layout.gearMidY, layout.gearMidR + 18, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 182, 72, 0.16)";
    ctx.lineWidth = 6;
    ctx.stroke();

    if (lockProgress > 0.01) {
      ctx.beginPath();
      ctx.arc(layout.gearMidX, layout.gearMidY, layout.gearMidR + 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lockProgress);
      ctx.strokeStyle = "#8cff9e";
      ctx.lineWidth = 6;
      ctx.shadowColor = "#8cff9e";
      ctx.shadowBlur = 16;
      ctx.stroke();
    }
    ctx.restore();

    // Bridge status badge above center gear
    if (s.useBridge) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "700 12px ui-monospace, monospace";
      ctx.fillStyle = okBridge ? "#8cff9e" : "#8be2ff";
      ctx.fillText(`BRIDGE R₂: ${cv.vBridge.toFixed(1)}V / ${s.targetBridge.toFixed(1)}V`, layout.gearMidX, layout.gearMidY - layout.gearMidR - 30);
      ctx.restore();
    }

    // Twin Motors
    drawMotor(layout.motorAX, layout.motorY, layout.motorR, "MOTOR A", cv.va, s.targetA, s.tolA, heatA, angleA * 1.4, okA, rpmA);
    drawMotor(layout.motorBX, layout.motorY, layout.motorR, "MOTOR B", cv.vb, s.targetB, s.tolB, heatB, angleB * 1.4, okB, rpmB);

    // Potentiometer
    drawPotentiometer(cv);

    // Falling droplets: two clearly distinguishable types with glowing trails & subtle particles
    for (const h of hazards) {
      const isAmber = h.type === "amber";
      const trailLen = stageIdx === 2 ? 38 : 24;

      // Glowing motion trail
      ctx.save();
      const trail = ctx.createLinearGradient(h.x, h.y - trailLen, h.x, h.y);
      if (isAmber) {
        trail.addColorStop(0, "rgba(255, 200, 70, 0)");
        trail.addColorStop(1, "rgba(255, 218, 95, 0.58)");
      } else {
        trail.addColorStop(0, "rgba(255, 85, 45, 0)");
        trail.addColorStop(1, "rgba(255, 118, 56, 0.58)");
      }
      ctx.strokeStyle = trail;
      ctx.lineWidth = isAmber ? h.r * 0.65 : h.r * 0.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(h.x - h.vx * 0.07, h.y - trailLen);
      ctx.lineTo(h.x, h.y);
      ctx.stroke();
      ctx.restore();

      // Subtle trailing particles
      if (Math.random() < (stageIdx >= 1 ? 0.35 : 0.18)) {
        sparks.push({
          x: h.x + (Math.random() - 0.5) * 6,
          y: h.y - h.r * 0.5,
          vx: (Math.random() - 0.5) * 18,
          vy: -20 - Math.random() * 25,
          life: 0.22 + Math.random() * 0.18,
          maxLife: 0.4,
          color: isAmber ? "#ffe27a" : "#ff7a47"
        });
      }

      // Droplet body (distinct shapes & colors)
      ctx.save();
      ctx.translate(h.x, h.y);
      if (isAmber) {
        // Teardrop Amber Resin Droplet
        ctx.shadowColor = "#ffca42";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "#ffc847";
        ctx.strokeStyle = "#fff4c2";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -h.r * 1.15);
        ctx.quadraticCurveTo(h.r * 0.9, h.r * 0.2, 0, h.r);
        ctx.quadraticCurveTo(-h.r * 0.9, h.r * 0.2, 0, -h.r * 1.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Rotating Crystalline Ember Shard
        ctx.rotate(h.rot);
        ctx.shadowColor = "#ff512b";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "#ff5e3a";
        ctx.strokeStyle = "#ffd3b8";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -h.r * 1.1);
        ctx.lineTo(h.r * 0.7, 0);
        ctx.lineTo(0, h.r * 1.1);
        ctx.lineTo(-h.r * 0.7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Sparks
    for (const sp of sparks) {
      const a = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.5 * a + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating instant visual feedback popups
    for (const p of popups) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = "800 14px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }

    ctx.restore();
  }

  let lastTs = 0;
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  computeLayout();
  seedCavern();
  loadStage(0);
  requestAnimationFrame(loop);
})();
