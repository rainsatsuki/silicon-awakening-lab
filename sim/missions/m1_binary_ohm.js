/* EP01 · 二进制与欧姆定律
 * A 抗噪：先预测 → 拖噪声 → 看 10 档 vs 2 档的认错率
 * B 欧姆：先算 → 再拖电阻实测（10–20 mA 以内都算安全，没有唯一答案）
 * C 概念冲突：电阻挪到 LED 后面，电流变不变（针对“顺序模型”）
 * D 迁移：换电源电压 / 换 LED 颜色重新计算
 */
(function (root) {
  const Lab = root.Lab;
  const Physics = root.LabPhysics;
  const Audio = root.LabAudio;
  const R_LIST = [0, 10, 47, 100, 150, 220, 330, 470, 680, 1000, 2200, 4700, 10000];
  let scope = null;

  function rLabel(r) {
    if (r === 0) return "0Ω（只有导线）";
    return r >= 1000 ? `${r / 1000}kΩ` : `${r}Ω`;
  }

  function currentMa(s) {
    if (!s.powerOn) return 0;
    const r = R_LIST[s.rIdx];
    if (r === 0) return Infinity;
    return 3000 / r; // (5V − 2V) / R, ideal model
  }

  function ledState(s) {
    const i = currentMa(s);
    if (!s.powerOn) return { cls: "", txt: "未通电", glow: 0 };
    if (i === Infinity) return { cls: "danger", txt: "电流 >100 mA：LED 很快烧坏", glow: 1.2 };
    if (i > 20) return { cls: "danger", txt: "超过 20 mA：长期会过热损坏", glow: 1.1 };
    if (i >= 1) return { cls: "ok", txt: i >= 8 ? "安全，明亮" : "安全，偏暗", glow: Math.min(1, i / 20) };
    return { cls: "warn", txt: "很暗（暗处才看得见）", glow: 0.08 };
  }

  function benchSvg(s) {
    const i = currentMa(s);
    const st = ledState(s);
    const on = s.powerOn;
    const hot = st.cls === "danger";
    const wire = !on ? "#9CA3AF" : hot ? "#DC2626" : "#E84A1E";
    const r = R_LIST[s.rIdx];
    const resX = s.rAfter ? 430 : 300;
    const ledX = s.rAfter ? 300 : 430;
    const ledFill = !on ? "#444852" : hot ? "#EF4444" : st.cls === "ok" ? "#E84A1E" : "#8A5A4A";
    const glowR = 18 + 26 * st.glow;
    const resBody =
      r === 0
        ? `<line x1="${resX - 40}" y1="70" x2="${resX + 40}" y2="70" stroke="${wire}" stroke-width="4"/>`
        : `<rect x="${resX - 34}" y="60" width="68" height="20" rx="7" fill="#E6C79C" stroke="#854D0E" stroke-width="1.4"/>
           <rect x="${resX - 20}" y="60" width="6" height="20" fill="#DC2626"/><rect x="${resX - 8}" y="60" width="6" height="20" fill="#DC2626"/>
           <rect x="${resX + 4}" y="60" width="6" height="20" fill="#78350F"/><rect x="${resX + 20}" y="60" width="5" height="20" fill="#D97706"/>`;
    return `
      <svg class="breadboard-svg" viewBox="0 0 640 250" aria-label="欧姆定律面包板">
        <rect x="4" y="4" width="632" height="242" rx="6" fill="#FAF8F4" stroke="#B9B2A4" stroke-width="1.5"/>
        <path d="M 80 125 L 80 70 L 150 70 M 214 70 L ${Math.min(resX, ledX) - 40} 70 M ${Math.min(resX, ledX) + 40} 70 L ${Math.max(resX, ledX) - 40} 70 M ${Math.max(resX, ledX) + 40} 70 L 540 70 L 540 210 L 80 210 L 80 165"
              fill="none" stroke="${wire}" stroke-width="4" stroke-linejoin="round"/>
        <rect x="46" y="105" width="68" height="64" rx="4" fill="#181A1F"/>
        <text x="80" y="134" text-anchor="middle" font-size="16" font-weight="800" fill="#E84A1E">5V</text>
        <text x="80" y="154" text-anchor="middle" font-size="12" fill="#CBD5E1">电源</text>
        <g class="slot-interactive" data-action="m1-power">
          <rect x="150" y="50" width="64" height="40" rx="4" fill="${on ? "#16181C" : "#FFFFFF"}" stroke="#16181C" stroke-width="1.8"/>
          <circle cx="182" cy="70" r="10" fill="${on ? "#E84A1E" : "#CBD5E1"}"/>
          <text x="182" y="108" text-anchor="middle" font-size="13" font-weight="700" fill="#16181C">开关 ${on ? "开" : "关"}</text>
        </g>
        ${resBody}
        <text x="${resX}" y="104" text-anchor="middle" font-size="14" font-weight="800" fill="#16181C">${rLabel(r)}</text>
        ${on && st.glow > 0.05 ? `<circle cx="${ledX}" cy="70" r="${glowR}" fill="${hot ? "rgba(220,38,38,0.25)" : "rgba(232,74,30,0.22)"}"/>` : ""}
        <circle cx="${ledX}" cy="70" r="16" fill="${ledFill}" stroke="#16181C" stroke-width="2"/>
        <text x="${ledX}" y="104" text-anchor="middle" font-size="14" font-weight="800" fill="#16181C">红色 LED</text>
        <text x="320" y="178" text-anchor="middle" font-size="14" fill="#4E535C">${s.rAfter ? "电阻在 LED 后面" : "电阻在 LED 前面"} · 理想模型（忽略电源和 LED 的内阻）</text>
        <text x="560" y="140" font-size="15" font-weight="800" fill="${hot ? "#DC2626" : st.cls === "ok" ? "#15803D" : "#4E535C"}">${!on ? "0 mA" : i === Infinity ? ">100 mA" : i.toFixed(1) + " mA"}</text>
      </svg>`;
  }

  Lab.register({
    id: "m1",
    ep: "EP01",
    label: "欧姆定律与二进制",
    badge: "先预测，再动手",
    title: "LED 为什么会烧？电脑为什么只用 0 和 1？",
    story: "两个问题，各做一个实验。每一步都先写下你的预测，再看结果——猜错了正好，那是最值得弄明白的地方。",

    init() {
      return { noise: 0, sawNoiseHigh: false, rIdx: 0, powerOn: false, sawOver: false, passedSafe: false, rAfter: false, toggledPos: false };
    },

    isDone(s) {
      const U = Lab.ui;
      return (
        U.poeDone("m1-noise") && s.sawNoiseHigh && U.poeDone("m1-ohm") && s.sawOver && s.passedSafe &&
        U.poeDone("m1-pos") && s.toggledPos && U.poeDone("m1-t1") && U.poeDone("m1-t2") && U.recallDone("m1")
      );
    },

    renderStage(s) {
      const U = Lab.ui;
      const noiseUnlocked = U.poeDone("m1-noise");
      const benchUnlocked = U.poeDone("m1-ohm");
      const posUnlocked = U.poeDone("m1-pos");
      const st = ledState(s);
      return `
        <div class="panel-header"><div class="panel-title">① 第一块电路：给 LED 选电阻</div></div>
        <div class="panel-body">
          <div class="meter-strip">
            <div class="meter-box"><div class="meter-label">电源</div><div class="meter-value">${s.powerOn ? "5.0 V" : "0 V"}</div></div>
            <div class="meter-box"><div class="meter-label">电流</div><div class="meter-value ${st.cls}">${!s.powerOn ? "0 mA" : currentMa(s) === Infinity ? ">100 mA" : currentMa(s).toFixed(1) + " mA"}</div></div>
            <div class="meter-box"><div class="meter-label">LED 状态</div><div class="meter-value ${st.cls}" style="font-size:15px;padding-top:6px">${st.txt}</div></div>
          </div>
          <div class="breadboard-shell">${benchSvg(s)}</div>
          <div class="control-row">
            <button class="btn ${s.powerOn ? "btn-dark" : "btn-primary"}" data-action="m1-power" ${benchUnlocked ? "" : "disabled"}>${s.powerOn ? "断开电源" : "接通电源"}</button>
            <div class="slider-row light" style="flex:1;min-width:240px">
              <label for="r-slider">电阻</label>
              <input id="r-slider" type="range" min="0" max="${R_LIST.length - 1}" step="1" value="${s.rIdx}" ${benchUnlocked ? "" : "disabled"}/>
              <span id="r-readout" class="slider-readout">${rLabel(R_LIST[s.rIdx])}</span>
            </div>
          </div>
          <div class="control-row">
            <button class="btn btn-sm" data-action="m1-move-r" ${posUnlocked ? "" : "disabled"}>↔ 把电阻挪到 LED ${s.rAfter ? "前面" : "后面"}</button>
            ${posUnlocked ? "" : `<span class="muted-note">（B 题预测后解锁）</span>`}
          </div>
          ${benchUnlocked ? "" : `<div class="lock-note">先在右侧算出你的预测值，面包板才会通电。</div>`}
        </div>

        <div class="panel-header"><div class="panel-title">② 抗噪容限：10 档 vs 2 档</div></div>
        <div class="panel-body">
          <div class="darkroom-box" style="margin-top:0">
            <canvas id="noise-canvas" class="darkroom-canvas" width="760" height="230"></canvas>
            <div class="darkroom-controls">
              <div class="slider-row">
                <label for="noise-slider">线路噪声</label>
                <input id="noise-slider" type="range" min="0" max="1" step="0.02" value="${s.noise}" ${noiseUnlocked ? "" : "disabled"}/>
                <span id="noise-readout" class="slider-readout">${Math.round(s.noise * 100)}%</span>
              </div>
              <div style="font-size:13px;color:#CBD5E1">${noiseUnlocked ? "橙点 = 认对，红点 = 认错。两边受到的是完全相同的噪声。" : "先在右侧写下你的预测，滑块才会解锁。"}</div>
            </div>
          </div>
        </div>`;
    },

    renderGuide(s) {
      const U = Lab.ui;
      const pieces = [];
      {
        pieces.push(
          U.poe({
            key: "m1-ohm",
            prompt: "A. 5V 电源、红色 LED（自己用掉约 2V）、串一颗 220Ω 电阻，电流是多少毫安？",
            kind: "number",
            unit: "mA",
            check: (v) => Math.abs(v - 13.6) <= 1.0,
            hints: ["先想：电阻两端实际分到多少伏？", "剩下的电压 = 5V − 2V = 3V", "电流 = 3V ÷ 220Ω，单位是安培；乘 1000 换成毫安"],
            observeHtml: "答案：(5V − 2V) ÷ 220Ω ≈ 0.0136 A = <strong>13.6 mA</strong>。去左边拖电阻实测：先试试 0Ω 会怎样，再找出所有“安全又能亮”的电阻。",
            explain: "<strong>欧姆定律 I = U ÷ R</strong>。LED 长期电流一般不超过 20 mA。220Ω、330Ω、470Ω、1kΩ 都安全，电阻越大越暗——选电阻是在亮度和余量之间取舍，没有唯一正确答案。",
          })
        );
      }
      if (U.poeDone("m1-ohm")) {
        pieces.push(
          U.checklist([
            ["接通电源，试一次 0Ω 或很小的电阻，看看会发生什么（网页里随便烧）", s.sawOver],
            ["找到一颗让电流落在 1–20 mA 的电阻（不止一个答案）", s.passedSafe],
          ])
        );
      }
      if (s.passedSafe) {
        pieces.push(
          U.poe({
            key: "m1-pos",
            prompt: "B. 保持同一颗电阻，把它从 LED 前面挪到 LED 后面，电流会？",
            kind: "choice",
            choices: [["up", "变大"], ["down", "变小"], ["same", "不变"]],
            check: (v) => v === "same",
            observeHtml: s.toggledPos ? "实测：电流完全一样。" : "点左边「把电阻挪到 LED 后面」试试。",
            explain: "很多人以为电流从正极出发，要先“撞上”电阻才会被削弱。但电路是一个闭合的环：<strong>串成一圈的电路里，每一处电流都相同</strong>。就像一圈首尾相连的水管，任何一处变窄，整圈的水流一起变慢。",
          })
        );
      }
      if (U.poeDone("m1-pos") && s.toggledPos) {
        pieces.push(
          U.poe({
            key: "m1-noise",
            prompt: "C. 把线路噪声慢慢加大，哪一种信号会先开始认错？",
            kind: "choice",
            choices: [["10", "10 档亮度先错"], ["2", "2 档先错"], ["same", "差不多同时"]],
            check: (v) => v === "10",
            observeHtml: s.sawNoiseHigh
              ? "实测：噪声到 40% 左右，10 档的认错率已经很高，2 档几乎为 0。"
              : "现在去左边把噪声拖到 40% 以上，观察两边的认错率。",
            explain: "10 档信号相邻两档只隔 1/9 的电压，噪声稍大就越过分界线；2 档之间隔着整整一半的电压，这段余量就是<strong>抗噪容限</strong>。代价是每次只传 1 位——这是一种取舍，不是铁律（有些闪存一个格子存 16 档，要靠纠错兜底）。",
          })
        );
      }
      if (U.poeDone("m1-noise")) {
        pieces.push(
          U.poe({
            key: "m1-t1",
            prompt: "D1 迁移. 换成三节五号电池（约 4.5V），还是红色 LED + 220Ω，电流约多少 mA？",
            kind: "number",
            unit: "mA",
            check: (v) => Math.abs(v - 11.4) <= 1.0,
            hints: ["和 A 题一样：先减掉 LED 的约 2V", "(4.5V − 2V) ÷ 220Ω"],
            explain: "(4.5V − 2V) ÷ 220Ω ≈ 0.0114 A ≈ <strong>11.4 mA</strong>，依然安全。",
          })
        );
      }
      if (U.poeDone("m1-t1")) {
        pieces.push(
          U.poe({
            key: "m1-t2",
            prompt: "D2 迁移. 换成蓝色 LED（自己用掉约 3V），电源 5V，想要 10 mA，电阻该选多大（Ω）？",
            kind: "number",
            unit: "Ω",
            check: (v) => v >= 170 && v <= 230,
            hints: ["这次反过来求电阻：R = 剩下的电压 ÷ 电流", "剩下 5V − 3V = 2V；10 mA = 0.01 A"],
            explain: "R = (5V − 3V) ÷ 0.01 A = <strong>200Ω</strong>，实际选最接近的标准值 220Ω（电流约 9.1 mA）。注意：不同颜色的 LED 自己用掉的电压不同，蓝色比红色高——为什么？EP03 揭晓。",
          })
        );
      }
      pieces.push(
        U.principle(
          "为什么用“水”来类比电？类比的边界在哪？",
          "电压像水位<strong>高度差</strong>，决定推力；电流像每秒流过的<strong>水量</strong>；电阻像水管的<strong>窄处</strong>。类比的边界：电不会从断开的导线“漏出来”，电路必须闭合才有电流；电流也不会在 LED 里被“用掉”——流进去多少就流出来多少，被用掉的是能量。"
        )
      );
      return pieces.join("");
    },

    onAction(a, el, s) {
      if (a === "m1-power") {
        s.powerOn = !s.powerOn;
        Audio.playClick(s.powerOn);
        this._track(s);
      } else if (a === "m1-move-r") {
        s.rAfter = !s.rAfter;
        s.toggledPos = true;
        Audio.playPlug();
      }
    },

    _track(s) {
      if (!s.powerOn) return;
      const i = currentMa(s);
      if (i > 20) {
        s.sawOver = true;
        Audio.playBuzzWarn();
      } else if (i >= 1) {
        s.passedSafe = true;
      }
    },

    onInput(el, s) {
      if (el.id === "noise-slider") {
        s.noise = Number(el.value);
        document.getElementById("noise-readout").textContent = `${Math.round(s.noise * 100)}%`;
        if (scope) {
          scope.noise = s.noise;
          scope.resetStats();
        }
      } else if (el.id === "r-slider") {
        s.rIdx = Number(el.value);
        const before = { over: s.sawOver, safe: s.passedSafe };
        this._track(s);
        // light re-render of the bench only (keeps the slider focused)
        const shell = document.querySelector(".breadboard-shell");
        if (shell) shell.innerHTML = benchSvg(s);
        document.getElementById("r-readout").textContent = rLabel(R_LIST[s.rIdx]);
        const st = ledState(s);
        const meters = document.querySelectorAll(".meter-strip .meter-value");
        if (meters[1]) {
          meters[1].className = `meter-value ${st.cls}`;
          meters[1].textContent = !s.powerOn ? "0 mA" : currentMa(s) === Infinity ? ">100 mA" : currentMa(s).toFixed(1) + " mA";
        }
        if (meters[2]) {
          meters[2].className = `meter-value ${st.cls}`;
          meters[2].textContent = st.txt;
        }
        if (before.over !== s.sawOver || before.safe !== s.passedSafe) Lab.refreshGuide();
      }
    },

    mount(s) {
      const c = document.getElementById("noise-canvas");
      scope = new Physics.NoiseScope(c);
      scope.noise = s.noise;
      scope.onStats = (st) => {
        if (!s.sawNoiseHigh && s.noise >= 0.4 && st.n10 >= 20) {
          s.sawNoiseHigh = true;
          Lab.refreshGuide();
        }
      };
      scope.start();
    },

    unmount() {
      if (scope) scope.stop();
      scope = null;
    },
  });
})(window);
