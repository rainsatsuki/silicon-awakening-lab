/* 《硅基觉醒》造机实验室 · 实时物理模拟（Canvas 2D，离线 file:// 可用）
 * 1) NoiseScope    — EP01 抗噪容限：10 档 vs 2 档信号在噪声下的误码率
 * 2) DopingSim     — EP02 掺杂：纯硅 / N 型 / P 型，载流子热运动 + 外加电压漂移，净电荷始终为 0
 * 3) PNJunctionSim — EP03 PN 结：肖克利指数伏安特性（1N4148 参数），耗尽层宽度 ∝ √(Vbi − V)，正偏不“消失”
 * 4) TransistorSim — EP04 BJT（Ic ≈ β·Ib，饱和受负载限流）/ EP05 MOSFET（栅极电容保持电荷）
 * 设计原则：载流子用“随机热运动 + 净漂移”表现，避免“电子想要 / 本能地冲过去”这类拟人化误导。
 */
(function (root) {
  function seededRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Box–Muller gaussian from a seeded uniform source
  function gaussFactory(rng) {
    return function () {
      const u = Math.max(1e-9, rng());
      const v = rng();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
  }

  class LoopSim {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.running = false;
      this.rafId = null;
      this.lastTs = 0;
    }
    start() {
      if (this.running) return;
      this.running = true;
      this.lastTs = performance.now();
      const loop = (ts) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;
        this.step(dt);
        this.draw();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
    stop() {
      this.running = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    step() {}
    draw() {}
  }

  /* ------------------------------------------------------------------
   * 1. NOISE SCOPE — 10-level vs 2-level under the same noise
   * ------------------------------------------------------------------ */
  class NoiseScope extends LoopSim {
    constructor(canvas) {
      super(canvas);
      this.noise = 0.0; // 0..1
      this.rng = seededRng(20261201);
      this.gauss = gaussFactory(this.rng);
      this.t = 0;
      this.symbolT = 0;
      this.hist10 = [];
      this.hist2 = [];
      this.stats = { n10: 0, e10: 0, n2: 0, e2: 0 };
      this.onStats = null;
    }
    resetStats() {
      this.stats = { n10: 0, e10: 0, n2: 0, e2: 0 };
    }
    sigma() {
      return this.noise * 0.32; // noise std in units of full-scale signal
    }
    step(dt) {
      this.t += dt;
      this.symbolT += dt;
      while (this.symbolT > 0.12) {
        this.symbolT -= 0.12;
        const s10 = Math.floor(this.rng() * 10);
        const s2 = this.rng() > 0.5 ? 1 : 0;
        const sg = this.sigma();
        const r10 = s10 / 9 + this.gauss() * sg;
        const r2 = s2 + this.gauss() * sg;
        const d10 = Math.max(0, Math.min(9, Math.round(r10 * 9)));
        const d2 = r2 >= 0.5 ? 1 : 0;
        this.hist10.push({ sent: s10 / 9, recv: r10, ok: d10 === s10 });
        this.hist2.push({ sent: s2, recv: r2, ok: d2 === s2 });
        if (this.hist10.length > 60) this.hist10.shift();
        if (this.hist2.length > 60) this.hist2.shift();
        this.stats.n10 += 1;
        this.stats.n2 += 1;
        if (d10 !== s10) this.stats.e10 += 1;
        if (d2 !== s2) this.stats.e2 += 1;
        if (this.onStats) this.onStats(this.stats);
      }
    }
    _lane(ctx, x, y, w, h, hist, levels, title, errRate) {
      ctx.fillStyle = "#14171D";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#2E3440";
      ctx.strokeRect(x, y, w, h);
      // decision bands
      for (let i = 0; i < levels; i++) {
        const ly = y + h - 16 - (i / (levels - 1)) * (h - 32);
        ctx.strokeStyle = levels === 2 ? "rgba(74, 222, 128, 0.55)" : "rgba(148, 163, 184, 0.35)";
        ctx.beginPath();
        ctx.moveTo(x + 6, ly);
        ctx.lineTo(x + w - 6, ly);
        ctx.stroke();
      }
      const n = hist.length;
      for (let i = 0; i < n; i++) {
        const p = hist[i];
        const px = x + 10 + (i / 60) * (w - 20);
        const py = y + h - 16 - Math.max(-0.15, Math.min(1.15, p.recv)) * (h - 32);
        ctx.fillStyle = p.ok ? "#F59E0B" : "#EF4444";
        ctx.beginPath();
        ctx.arc(px, py, p.ok ? 3.2 : 4.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = "700 14px sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#E2E8F0";
      ctx.fillText(title, x + 10, y + 18);
      ctx.textAlign = "right";
      ctx.fillStyle = errRate > 0.05 ? "#F87171" : "#4ADE80";
      ctx.fillText(`认错率 ${(errRate * 100).toFixed(1)}%`, x + w - 10, y + 18);
    }
    draw() {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      ctx.fillStyle = "#0E1013";
      ctx.fillRect(0, 0, w, h);
      const st = this.stats;
      const r10 = st.n10 ? st.e10 / st.n10 : 0;
      const r2 = st.n2 ? st.e2 / st.n2 : 0;
      const laneW = (w - 36) / 2;
      this._lane(ctx, 12, 12, laneW, h - 24, this.hist10, 10, "10 档亮度", r10);
      this._lane(ctx, 24 + laneW, 12, laneW, h - 24, this.hist2, 2, "2 档（亮 / 灭）", r2);
    }
  }

  /* ------------------------------------------------------------------
   * 2. DOPING SIM — pure Si / N-type (phosphorus) / P-type (boron)
   * ------------------------------------------------------------------ */
  class DopingSim extends LoopSim {
    constructor(canvas) {
      super(canvas);
      this.kind = "pure"; // "pure" | "n" | "p"
      this.dopants = 4; // count of dopant atoms
      this.field = false; // external voltage applied (+ on the left)
      this.cols = 12;
      this.rows = 6;
      this.rng = seededRng(20261202);
      this.carriers = [];
      this.hops = [];
      this.rebuild();
    }
    siteXY(c, r) {
      const w = this.canvas.width;
      const h = this.canvas.height;
      const gx = (w - 200) / (this.cols - 1);
      const gy = (h - 90) / (this.rows - 1);
      return [40 + c * gx, 44 + r * gy];
    }
    rebuild() {
      const rng = seededRng(7 + this.dopants * 13 + (this.kind === "n" ? 1 : this.kind === "p" ? 2 : 0));
      this.dopantSites = [];
      if (this.kind !== "pure") {
        const used = new Set();
        while (this.dopantSites.length < this.dopants) {
          const c = 1 + Math.floor(rng() * (this.cols - 2));
          const r = Math.floor(rng() * this.rows);
          const k = `${c},${r}`;
          if (used.has(k)) continue;
          used.add(k);
          this.dopantSites.push({ c, r });
        }
      }
      // mobile carriers: one per dopant (electron for N, hole for P); pure Si: a rare thermal pair
      this.carriers = this.dopantSites.map((d) => {
        const [x, y] = this.siteXY(d.c, d.r);
        return { x: x + 14, y: y - 12, vx: 0, vy: 0, type: this.kind === "n" ? "e" : "h" };
      });
      if (this.kind === "pure") {
        const [x, y] = this.siteXY(6, 3);
        this.carriers.push({ x, y: y - 12, vx: 0, vy: 0, type: "e", thermal: true });
      }
    }
    counts() {
      const e = this.carriers.filter((c) => c.type === "e").length;
      const hcnt = this.carriers.filter((c) => c.type === "h").length;
      return { electrons: e, holes: hcnt, net: 0, conductivity: e + hcnt };
    }
    step(dt) {
      const w = this.canvas.width - 160;
      const h = this.canvas.height;
      for (const c of this.carriers) {
        // random thermal kicks
        c.vx += (this.rng() - 0.5) * 900 * dt;
        c.vy += (this.rng() - 0.5) * 900 * dt;
        c.vx *= 0.9;
        c.vy *= 0.9;
        // drift under field: + terminal on the LEFT → electrons drift left, holes drift right
        if (this.field) c.vx += (c.type === "e" ? -1 : 1) * 260 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.y < 24) { c.y = 24; c.vy = Math.abs(c.vy); }
        if (c.y > h - 40) { c.y = h - 40; c.vy = -Math.abs(c.vy); }
        // circuit closes the loop: carriers leaving one side re-enter on the other
        if (c.x < 20) c.x = w - 10;
        if (c.x > w - 4) c.x = 24;
      }
      // in P-type with field, visualise "hole moves = neighbouring electron hops the other way"
      if (this.kind === "p" && this.field && this.rng() < dt * 3) {
        const hc = this.carriers[Math.floor(this.rng() * this.carriers.length)];
        if (hc) this.hops.push({ x: hc.x + 26, y: hc.y, life: 1 });
      }
      for (let i = this.hops.length - 1; i >= 0; i--) {
        this.hops[i].life -= dt * 1.6;
        if (this.hops[i].life <= 0) this.hops.splice(i, 1);
      }
    }
    draw() {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      ctx.fillStyle = "#0E1013";
      ctx.fillRect(0, 0, W, H);
      const isDop = (c, r) => this.dopantSites.some((d) => d.c === c && d.r === r);
      // bonds
      ctx.strokeStyle = "rgba(148, 163, 184, 0.30)";
      ctx.lineWidth = 2;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const [x, y] = this.siteXY(c, r);
          if (c < this.cols - 1) {
            const [x2] = this.siteXY(c + 1, r);
            ctx.beginPath(); ctx.moveTo(x + 11, y); ctx.lineTo(x2 - 11, y); ctx.stroke();
          }
          if (r < this.rows - 1) {
            const [, y2] = this.siteXY(c, r + 1);
            ctx.beginPath(); ctx.moveTo(x, y + 11); ctx.lineTo(x, y2 - 11); ctx.stroke();
          }
        }
      }
      // atoms
      ctx.font = "700 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const [x, y] = this.siteXY(c, r);
          const dop = isDop(c, r);
          ctx.fillStyle = dop ? (this.kind === "n" ? "#7C2D12" : "#0C4A6E") : "#1E242E";
          ctx.strokeStyle = dop ? (this.kind === "n" ? "#F59E0B" : "#38BDF8") : "#475569";
          ctx.beginPath();
          ctx.arc(x, y, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = dop ? "#FFFFFF" : "#94A3B8";
          ctx.fillText(dop ? (this.kind === "n" ? "P⁺" : "B⁻") : "Si", x, y + 0.5);
        }
      }
      // hole-hop hints
      for (const hp of this.hops) {
        ctx.strokeStyle = `rgba(245, 158, 11, ${hp.life})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hp.x, hp.y);
        ctx.lineTo(hp.x - 22, hp.y);
        ctx.stroke();
      }
      // carriers
      for (const c of this.carriers) {
        if (c.type === "e") {
          ctx.fillStyle = "#F59E0B";
          ctx.beginPath(); ctx.arc(c.x, c.y, 5.5, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, Math.PI * 2); ctx.stroke();
        }
      }
      // terminals
      if (this.field) {
        ctx.font = "800 22px sans-serif";
        ctx.fillStyle = "#EF4444";
        ctx.fillText("+", 14, H / 2);
        ctx.fillStyle = "#94A3B8";
        ctx.fillText("−", W - 174, H / 2);
      }
      // side meter
      const k = this.counts();
      const mx = W - 150;
      ctx.fillStyle = "#14171D";
      ctx.fillRect(mx, 10, 140, H - 20);
      ctx.strokeStyle = "#2E3440";
      ctx.strokeRect(mx, 10, 140, H - 20);
      ctx.textAlign = "left";
      ctx.font = "700 13px sans-serif";
      const rows = [
        ["自由电子 ●", String(k.electrons), "#F59E0B"],
        ["空穴 ○", String(k.holes), "#38BDF8"],
        ["整块净电荷", "0（中性）", "#4ADE80"],
        ["导电能力", k.conductivity <= 1 ? "极弱" : k.conductivity < 4 ? "弱" : "明显", "#E2E8F0"],
      ];
      rows.forEach((row, i) => {
        const yy = 38 + i * 50;
        ctx.fillStyle = "#94A3B8";
        ctx.fillText(row[0], mx + 10, yy);
        ctx.fillStyle = row[2];
        ctx.font = "800 16px sans-serif";
        ctx.fillText(row[1], mx + 10, yy + 20);
        ctx.font = "700 13px sans-serif";
      });
      ctx.fillStyle = "#64748B";
      ctx.font = "600 11px sans-serif";
      ctx.fillText(this.kind === "n" ? "P⁺：给出电子后留下的固定正离子" : this.kind === "p" ? "B⁻：接受电子后的固定负离子" : "示意：真实晶格是三维的", 10, H - 12);
    }
  }

  /* ------------------------------------------------------------------
   * 3. PN JUNCTION — Shockley diode (1N4148: Is ≈ 2.5 nA, n ≈ 1.75)
   * ------------------------------------------------------------------ */
  const DIODE_IS_A = 2.52e-9;
  const DIODE_N_VT = 1.752 * 0.02585;
  const DIODE_VBI = 0.75; // built-in potential (illustrative)

  function diodeCurrentA(v) {
    return DIODE_IS_A * (Math.exp(Math.min(v, 0.9) / DIODE_N_VT) - 1);
  }

  function formatCurrent(iA) {
    const a = Math.abs(iA);
    const sign = iA < 0 ? "−" : "";
    if (a >= 1e-3) return `${sign}${(a * 1e3).toFixed(a >= 0.01 ? 1 : 2)} mA`;
    if (a >= 1e-6) return `${sign}${(a * 1e6).toFixed(1)} µA`;
    return `${sign}${(a * 1e9).toFixed(1)} nA`;
  }

  class PNJunctionSim extends LoopSim {
    constructor(canvas) {
      super(canvas);
      this.voltage = 0.0; // diode voltage, -5.0 .. +0.80 V
      const rng = seededRng(20261212);
      this.rng = rng;
      this.holes = Array.from({ length: 34 }, () => ({ x: 0.04 + rng() * 0.36, y: 0.14 + rng() * 0.72, vx: 0, vy: 0 }));
      this.electrons = Array.from({ length: 34 }, () => ({ x: 0.60 + rng() * 0.36, y: 0.14 + rng() * 0.72, vx: 0, vy: 0 }));
    }
    getCurrentA() {
      return diodeCurrentA(this.voltage);
    }
    getDepletionFrac() {
      // width ∝ √(Vbi − V): widens in reverse, narrows (but never vanishes) in forward
      const v = Math.min(this.voltage, DIODE_VBI - 0.04);
      return 0.16 * Math.sqrt((DIODE_VBI - v) / DIODE_VBI);
    }
    step(dt) {
      const dep = this.getDepletionFrac();
      const leftWall = 0.5 - dep / 2;
      const rightWall = 0.5 + dep / 2;
      const iA = this.getCurrentA();
      // drift speed scales smoothly with log-current (no sudden "breakthrough")
      const flow = iA > 1e-7 ? Math.min(1, Math.log10(iA / 1e-7) / 5) : 0;
      const k = 0.55;
      for (const p of this.holes) {
        p.vx += (this.rng() - 0.5) * k * dt * 6;
        p.vy += (this.rng() - 0.5) * k * dt * 6;
        p.vx *= 0.92; p.vy *= 0.92;
        p.x += (p.vx + flow * 0.28) * dt;
        p.y += p.vy * dt;
        if (flow < 0.15 && p.x > leftWall - 0.015) { p.x = leftWall - 0.015; p.vx = -Math.abs(p.vx); }
        if (p.x > 0.6) { p.x = 0.03 + this.rng() * 0.05; p.y = 0.14 + this.rng() * 0.72; }
        if (p.x < 0.02) { p.x = 0.02; p.vx = Math.abs(p.vx); }
        p.y = Math.max(0.1, Math.min(0.9, p.y));
      }
      for (const e of this.electrons) {
        e.vx += (this.rng() - 0.5) * k * dt * 6;
        e.vy += (this.rng() - 0.5) * k * dt * 6;
        e.vx *= 0.92; e.vy *= 0.92;
        e.x += (e.vx - flow * 0.32) * dt;
        e.y += e.vy * dt;
        if (flow < 0.15 && e.x < rightWall + 0.015) { e.x = rightWall + 0.015; e.vx = Math.abs(e.vx); }
        if (e.x < 0.4) { e.x = 0.92 + this.rng() * 0.05; e.y = 0.14 + this.rng() * 0.72; }
        if (e.x > 0.98) { e.x = 0.98; e.vx = -Math.abs(e.vx); }
        e.y = Math.max(0.1, Math.min(0.9, e.y));
      }
    }
    draw() {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const dep = this.getDepletionFrac();
      const iA = this.getCurrentA();
      ctx.fillStyle = "#0E1013";
      ctx.fillRect(0, 0, w, h);

      const simX = 18, simY = 34;
      const simW = Math.floor(w * 0.62);
      const simH = h - 60;
      const midX = simX + simW / 2;
      ctx.fillStyle = "rgba(14, 165, 233, 0.08)";
      ctx.fillRect(simX, simY, simW / 2, simH);
      ctx.fillStyle = "rgba(245, 158, 11, 0.08)";
      ctx.fillRect(midX, simY, simW / 2, simH);

      const depPx = dep * simW;
      const depL = midX - depPx / 2;
      const depR = midX + depPx / 2;
      ctx.fillStyle = this.voltage < 0 ? "rgba(220, 38, 38, 0.20)" : "rgba(180, 190, 205, 0.14)";
      ctx.fillRect(depL, simY, depPx, simH);
      ctx.strokeStyle = this.voltage < 0 ? "#EF4444" : "#94A3B8";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(depL, simY); ctx.lineTo(depL, simY + simH);
      ctx.moveTo(depR, simY); ctx.lineTo(depR, simY + simH);
      ctx.stroke();
      ctx.setLineDash([]);
      // fixed ions in the depletion region (the charge that creates the barrier)
      if (depPx > 18) {
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let r = 0; r < 6; r++) {
          const iy = simY + ((r + 0.5) / 6) * simH;
          ctx.fillStyle = "rgba(56, 189, 248, 0.7)";
          ctx.fillText("⊖", midX - depPx * 0.25, iy);
          ctx.fillStyle = "rgba(245, 158, 11, 0.7)";
          ctx.fillText("⊕", midX + depPx * 0.25, iy);
        }
      }
      ctx.lineWidth = 2;
      for (const p of this.holes) {
        ctx.strokeStyle = "#38BDF8";
        ctx.beginPath();
        ctx.arc(simX + p.x * simW, simY + p.y * simH, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const e of this.electrons) {
        ctx.fillStyle = "#F59E0B";
        ctx.beginPath();
        ctx.arc(simX + e.x * simW, simY + e.y * simH, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#2E3440";
      ctx.lineWidth = 1;
      ctx.strokeRect(simX, simY, simW, simH);
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#38BDF8";
      ctx.fillText("P 区（多数载流子：空穴 ○）", simX + 6, 22);
      ctx.textAlign = "right";
      ctx.fillStyle = "#F59E0B";
      ctx.fillText("N 区（多数载流子：电子 ●）", simX + simW - 6, 22);
      ctx.textAlign = "center";
      ctx.fillStyle = "#CBD5E1";
      const stateStr = this.voltage < -0.02
        ? "反向偏置：耗尽层变宽，只剩极微小的漏电流"
        : this.voltage < 0.45
          ? "电压还低：耗尽层变窄，电流仍然很小"
          : "正向偏置：耗尽层变薄（但还在），电流随电压指数增长";
      ctx.fillText(stateStr, simX + simW / 2, h - 10);

      // I-V curve (linear 0..20 mA)
      const gX = simX + simW + 20, gY = simY;
      const gW = w - gX - 14, gH = simH;
      ctx.fillStyle = "#14171D";
      ctx.fillRect(gX, gY, gW, gH);
      ctx.strokeStyle = "#2E3440";
      ctx.strokeRect(gX, gY, gW, gH);
      const vMin = -1.0, vMax = 0.8;
      const toX = (v) => gX + 10 + ((v - vMin) / (vMax - vMin)) * (gW - 20);
      const toY = (iA2) => gY + gH - 14 - Math.max(0, Math.min(1, iA2 / 0.02)) * (gH - 40);
      ctx.strokeStyle = "#475569";
      ctx.beginPath();
      ctx.moveTo(gX + 6, toY(0)); ctx.lineTo(gX + gW - 6, toY(0));
      ctx.moveTo(toX(0), gY + 10); ctx.lineTo(toX(0), gY + gH - 8);
      ctx.stroke();
      ctx.strokeStyle = "#E84A1E";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const v = vMin + (i / 120) * (vMax - vMin);
        const x = toX(v), y = toY(diodeCurrentA(v));
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      const vDot = Math.max(vMin, Math.min(vMax, this.voltage));
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(toX(vDot), toY(iA), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 12px sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#94A3B8";
      ctx.fillText("伏安曲线（0–20 mA）", gX + 8, gY + 16);
      ctx.textAlign = "right";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 15px monospace";
      ctx.fillText(formatCurrent(iA), gX + gW - 8, gY + 38);
    }
  }

  /* ------------------------------------------------------------------
   * 4. TRANSISTOR SIM (NPN BJT / MOSFET)
   * ------------------------------------------------------------------ */
  class TransistorSim {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.mode = "bjt"; // "bjt" | "mosfet"
      this.ibMa = 0.0; // 0.0 .. 0.30 mA
      this.mosCharged = false;
      this.mosChargeLevel = 0.0; // animated 0..1
      this.running = false;
      this.rafId = null;
      this.lastTs = 0;

      const rng = seededRng(20260404);
      this.carriers = Array.from({ length: 48 }, () => ({
        t: rng(),
        lane: rng(),
        speed: 0.7 + rng() * 0.6,
      }));
    }

    getCollectorMa() {
      if (this.mode === "bjt") {
        if (this.ibMa < 0.01) return 0.0;
        return Math.min(20.0, this.ibMa * 100.0); // beta = 100, saturated at 20 mA by 220ohm load
      }
      return this.mosChargeLevel > 0.35 ? 16.5 * this.mosChargeLevel : 0.0;
    }

    getBjtRegion(lang) {
      if (this.ibMa < 0.01) return lang === "en" ? "CUTOFF (OFF)" : "截止区（完全关闭）";
      if (this.ibMa * 100 < 19.5) return lang === "en" ? "ACTIVE (×100 AMP)" : "放大区（Ic ≈ 100 × Ib）";
      return lang === "en" ? "SATURATED (FULL ON)" : "饱和区（被负载电阻限流）";
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTs = performance.now();
      const loop = (ts) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;
        this.step(dt);
        this.draw();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    step(dt) {
      const target = this.mosCharged ? 1.0 : 0.0;
      this.mosChargeLevel += (target - this.mosChargeLevel) * Math.min(1, dt * 8);

      const ic = this.getCollectorMa();
      const flowSpeed = ic > 0.1 ? 0.18 + (ic / 20) * 0.75 : 0.02;
      for (const c of this.carriers) {
        c.t = (c.t + dt * flowSpeed * c.speed) % 1.0;
      }
    }

    draw() {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const lang = "zh";

      ctx.fillStyle = "#0E1013";
      ctx.fillRect(0, 0, w, h);

      if (this.mode === "bjt") {
        this._drawBjt(ctx, w, h, lang);
      } else {
        this._drawMosfet(ctx, w, h, lang);
      }
    }

    _drawBjt(ctx, w, h, lang) {
      const ic = this.getCollectorMa();
      const x0 = 24;
      const y0 = 36;
      const boxW = w - 180;
      const boxH = h - 70;

      // Three regions: Emitter (N++, 44%), Razor-thin Base (P, 12%), Collector (N, 44%)
      const eW = boxW * 0.44;
      const bW = boxW * 0.12;
      const cW = boxW * 0.44;

      ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
      ctx.fillRect(x0, y0, eW, boxH);
      ctx.fillStyle = "rgba(14, 165, 233, 0.22)";
      ctx.fillRect(x0 + eW, y0, bW, boxH);
      ctx.fillStyle = "rgba(245, 158, 11, 0.09)";
      ctx.fillRect(x0 + eW + bW, y0, cW, boxH);

      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x0, y0, boxW, boxH);
      ctx.beginPath();
      ctx.moveTo(x0 + eW, y0);
      ctx.lineTo(x0 + eW, y0 + boxH);
      ctx.moveTo(x0 + eW + bW, y0);
      ctx.lineTo(x0 + eW + bW, y0 + boxH);
      ctx.stroke();

      // Base tiny gate feed arrow from bottom
      const baseMidX = x0 + eW + bW / 2;
      ctx.strokeStyle = this.ibMa > 0.005 ? "#38BDF8" : "#475569";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(baseMidX, y0 + boxH + 22);
      ctx.lineTo(baseMidX, y0 + boxH);
      ctx.stroke();

      // Animated surging electron stream shooting through razor-thin base!
      const activeCount = Math.floor((ic / 20) * this.carriers.length);
      for (let i = 0; i < this.carriers.length; i++) {
        const c = this.carriers[i];
        const isFlowing = i < activeCount;
        const px = isFlowing
          ? x0 + 10 + c.t * (boxW - 20)
          : x0 + 10 + c.t * (eW - 20);
        const py = y0 + 16 + c.lane * (boxH - 32);
        ctx.fillStyle = isFlowing ? "#F59E0B" : "rgba(245, 158, 11, 0.32)";
        ctx.beginPath();
        ctx.arc(px, py, isFlowing ? 3.8 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Labels
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#F59E0B";
      ctx.fillText(lang === "en" ? "EMITTER N++ (DENSE e⁻)" : "发射极 E (重掺杂 N++)", x0 + eW / 2, 22);
      ctx.fillStyle = "#38BDF8";
      ctx.fillText(lang === "en" ? "THIN BASE P" : "超薄基区 P", baseMidX, 22);
      ctx.fillStyle = "#FBBF24";
      ctx.fillText(lang === "en" ? "COLLECTOR N (+5V)" : "集电极 C (+5V)", x0 + eW + bW + cW / 2, 22);

      ctx.fillStyle = "#94A3B8";
      ctx.fillText(`Ib = ${this.ibMa.toFixed(2)} mA`, baseMidX, h - 6);

      // Right-hand telemetry & LED brightness gauge
      const rX = x0 + boxW + 18;
      const rW = w - rX - 14;
      ctx.fillStyle = "#151921";
      ctx.fillRect(rX, y0, rW, boxH);
      ctx.strokeStyle = "#2E3440";
      ctx.strokeRect(rX, y0, rW, boxH);

      const ledX = rX + rW / 2;
      const ledY = y0 + 46;
      const glow = Math.min(1, ic / 16);
      if (glow > 0.05) {
        const grad = ctx.createRadialGradient(ledX, ledY, 4, ledX, ledY, 34);
        grad.addColorStop(0, `rgba(232, 74, 30, ${0.85 * glow})`);
        grad.addColorStop(1, "rgba(232, 74, 30, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ledX, ledY, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = glow > 0.05 ? `rgba(232, 74, 30, ${0.35 + 0.65 * glow})` : "#2B303A";
      ctx.beginPath();
      ctx.arc(ledX, ledY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#64748B";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = "700 12px monospace";
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(`Ic = ${ic.toFixed(1)} mA`, ledX, y0 + 95);
      ctx.font = "700 12px sans-serif";
      ctx.fillStyle = ic >= 19.5 ? "#4ADE80" : ic > 0.1 ? "#F59E0B" : "#94A3B8";
      ctx.fillText(this.getBjtRegion(lang), ledX, y0 + 118);
      ctx.fillStyle = "#64748B";
      ctx.fillText("β ≈ 100×", ledX, y0 + 140);
    }

    _drawMosfet(ctx, w, h, lang) {
      const ch = this.mosChargeLevel;
      const ic = this.getCollectorMa();
      const x0 = 24;
      const y0 = 64;
      const boxW = w - 180;
      const boxH = h - 98;

      // P-type substrate
      ctx.fillStyle = "rgba(14, 165, 233, 0.12)";
      ctx.fillRect(x0, y0, boxW, boxH);
      ctx.strokeStyle = "#334155";
      ctx.strokeRect(x0, y0, boxW, boxH);

      // Source (N+) left well & Drain (N+) right well
      const wellW = boxW * 0.24;
      const wellH = boxH * 0.48;
      ctx.fillStyle = "rgba(245, 158, 11, 0.25)";
      ctx.fillRect(x0, y0, wellW, wellH);
      ctx.fillRect(x0 + boxW - wellW, y0, wellW, wellH);
      ctx.strokeStyle = "#F59E0B";
      ctx.strokeRect(x0, y0, wellW, wellH);
      ctx.strokeRect(x0 + boxW - wellW, y0, wellW, wellH);

      // SiO2 Glass Insulator Layer on top center!
      const gateX = x0 + wellW - 6;
      const gateW = boxW - wellW * 2 + 12;
      const oxY = y0 - 16;
      ctx.fillStyle = "rgba(226, 232, 240, 0.22)";
      ctx.fillRect(gateX, oxY, gateW, 16);
      ctx.strokeStyle = "#CBD5E1";
      ctx.strokeRect(gateX, oxY, gateW, 16);

      // Metal Gate Plate above glass
      const plateY = oxY - 14;
      ctx.fillStyle = ch > 0.2 ? "#E84A1E" : "#475569";
      ctx.fillRect(gateX + 8, plateY, gateW - 16, 14);

      // Static positive charges trapped on Gate + induced orange N-channel bridge below glass!
      if (ch > 0.15) {
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "#FFFFFF";
        for (let i = 0; i < 6; i++) {
          const cx = gateX + 24 + (i / 5) * (gateW - 48);
          ctx.fillText("+", cx, plateY + 11);
        }

        // Induced N-channel bridge connecting Source -> Drain
        const chH = 20 * ch;
        ctx.fillStyle = `rgba(232, 74, 30, ${0.42 * ch})`;
        ctx.fillRect(x0 + wellW, y0, boxW - wellW * 2, chH);

        // Electrons zooming across the induced channel!
        for (let i = 0; i < 22; i++) {
          const c = this.carriers[i];
          const px = x0 + 16 + c.t * (boxW - 32);
          const py = y0 + 5 + c.lane * Math.max(8, chH - 8);
          ctx.fillStyle = "#F59E0B";
          ctx.beginPath();
          ctx.arc(px, py, 3.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Labels
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(
        lang === "en" ? "METAL GATE (ZERO CURRENT Ig = 0)" : "金属栅极 G（隔着绝缘层 · 静态几乎不取电流）",
        x0 + boxW / 2,
        20
      );
      ctx.fillStyle = "#CBD5E1";
      ctx.fillText(lang === "en" ? "SiO₂ GLASS INSULATOR" : "二氧化硅绝缘层", x0 + boxW / 2, oxY + 12);
      ctx.fillStyle = "#F59E0B";
      ctx.fillText(lang === "en" ? "SOURCE N+" : "源极 S", x0 + wellW / 2, y0 + 28);
      ctx.fillText(lang === "en" ? "DRAIN N+" : "漏极 D", x0 + boxW - wellW / 2, y0 + 28);
      ctx.fillStyle = "#38BDF8";
      ctx.fillText(lang === "en" ? "P-SUBSTRATE" : "P 型硅基底", x0 + boxW / 2, y0 + boxH - 12);

      // Right telemetry LED box
      const rX = x0 + boxW + 18;
      const rW = w - rX - 14;
      ctx.fillStyle = "#151921";
      ctx.fillRect(rX, y0 - 28, rW, boxH + 28);
      ctx.strokeStyle = "#2E3440";
      ctx.strokeRect(rX, y0 - 28, rW, boxH + 28);

      const ledX = rX + rW / 2;
      const ledY = y0 + 22;
      if (ch > 0.1) {
        const grad = ctx.createRadialGradient(ledX, ledY, 4, ledX, ledY, 34);
        grad.addColorStop(0, `rgba(232, 74, 30, ${0.9 * ch})`);
        grad.addColorStop(1, "rgba(232, 74, 30, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ledX, ledY, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = ch > 0.2 ? "#E84A1E" : "#2B303A";
      ctx.beginPath();
      ctx.arc(ledX, ledY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#64748B";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = "700 13px monospace";
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(`Id = ${ic.toFixed(1)} mA`, ledX, y0 + 70);
      ctx.fillStyle = "#4ADE80";
      ctx.fillText("Ig ≈ 0", ledX, y0 + 90);
      ctx.font = "700 12px sans-serif";
      ctx.fillStyle = ch > 0.35 ? "#F59E0B" : "#94A3B8";
      ctx.fillText(
        ch > 0.35
          ? (lang === "en" ? "CHANNEL LOCKED ON!" : "沟道已形成（电荷保持）")
          : (lang === "en" ? "CHANNEL CLOSED" : "沟道断开（灯灭）"),
        ledX,
        y0 + 112
      );
    }
  }

  root.LabPhysics = {
    NoiseScope,
    DopingSim,
    PNJunctionSim,
    TransistorSim,
    diodeCurrentA,
    formatCurrent,
  };
})(window);
