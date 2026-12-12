/* EP04 · 三极管（BJT）
 * 真实需求：手指触摸开关——指尖电流太小点不亮灯 → 用小电流控制大电流
 * 目标错误概念：①“三极管凭空产生能量”②“Ib 越大 Ic 永远按比例越大”（忽略饱和）
 * 新术语预算（≤5）：三极管 / 基极·集电极·发射极 / 放大倍数 β / 饱和 / 截止
 */
(function (root) {
  const Lab = root.Lab;
  const Physics = root.LabPhysics;
  const Audio = root.LabAudio;
  const FINGER_MA = 0.15; // 手指经皮肤电阻（数十 kΩ）大约能提供的电流
  let sim = null;

  function collectorMa(ib) {
    if (ib < 0.01) return 0;
    return Math.min(20, ib * 100);
  }

  Lab.register({
    id: "m4",
    ep: "EP04",
    label: "三极管",
    badge: "小电流管大电流",
    title: "手指一碰就亮的灯：一丁点电流怎么控制一大股电流？",
    story: "我们想做一个触摸开关：手指碰一下，灯就亮。可是电流穿过皮肤后只剩 0.1 mA 左右，而 LED 要 10 mA 以上才够亮。先直接试试。",

    init() {
      return { mode: "direct", pressed: false, triedDirect: false, triedBjt: false, ib: 0, sawActive: false, sawSat: false };
    },

    isDone(s) {
      const U = Lab.ui;
      return s.triedDirect && s.triedBjt && U.poeDone("m4-amp") && s.sawActive && U.poeDone("m4-sat") && s.sawSat && U.recallDone("m4");
    },

    renderStage(s) {
      const U = Lab.ui;
      const lit = s.pressed;
      const ledMa = !lit ? 0 : s.mode === "direct" ? FINGER_MA : collectorMa(FINGER_MA);
      const dim = lit && s.mode === "direct";
      const micro = U.poeDone("m4-amp");
      return `
        <div class="panel-header"><div class="panel-title">A · 触摸开关</div></div>
        <div class="panel-body">
          <div class="touch-row">
            <div class="touch-meter">
              <div class="telegraph-lamp ${lit && !dim ? "lit" : ""}" style="${dim ? "background:#7A3B2A;box-shadow:0 0 6px rgba(232,74,30,0.35)" : ""}"></div>
              <div>
                <div class="meter-label">流过 LED 的电流</div>
                <div class="meter-value ${lit && !dim ? "ok" : dim ? "warn" : ""}">${ledMa.toFixed(2)} mA</div>
                <div class="muted-note">${!lit ? "手指没碰" : dim ? "很暗，白天几乎看不出" : "清楚地亮了"}</div>
              </div>
            </div>
            <div class="control-row" style="margin-top:0">
              <div class="pill-selector">
                <button class="${s.mode === "direct" ? "active" : ""}" data-action="m4-mode" data-m="direct">手指直接接 LED</button>
                <button class="${s.mode === "bjt" ? "active" : ""}" data-action="m4-mode" data-m="bjt">手指接三极管基极</button>
              </div>
              <button class="btn btn-primary" data-action="m4-touch">${s.pressed ? "松开手指" : "用手指碰一下"}</button>
            </div>
          </div>
          ${
            s.mode === "bjt"
              ? `<div class="muted-note" style="margin-top:8px">接法：电源 → 220Ω → LED → 三极管集电极 C；发射极 E 接地；手指的小电流流进基极 B。灯的大电流来自电源，不是来自手指。</div>`
              : ""
          }
        </div>
        <div class="panel-header"><div class="panel-title">B · 三极管显微镜（NPN，放大倍数按 100 算）</div></div>
        <div class="panel-body">
          <div class="darkroom-box" style="margin-top:0">
            <canvas id="tr-canvas" class="darkroom-canvas" width="760" height="240"></canvas>
            <div class="darkroom-controls">
              <div class="slider-row">
                <label for="ib-slider">基极电流 Ib</label>
                <input id="ib-slider" type="range" min="0" max="0.3" step="0.01" value="${s.ib}" ${micro ? "" : "disabled"}/>
                <span id="ib-readout" class="slider-readout">${s.ib.toFixed(2)} mA → Ic ${collectorMa(s.ib).toFixed(1)} mA</span>
              </div>
              <div style="font-size:13px;color:#CBD5E1">${micro ? "慢慢拖：先看 0.05 和 0.10，再一直拖到最右。" : "先在右侧做预测，滑块才会解锁。"}</div>
            </div>
          </div>
        </div>`;
    },

    renderGuide(s) {
      const U = Lab.ui;
      const out = [];
      out.push(
        U.checklist([
          ["手指直接接 LED，碰一下", s.triedDirect],
          ["换成手指接三极管基极，再碰一下", s.triedBjt],
        ])
      );
      if (s.triedDirect && s.triedBjt) {
        out.push(
          U.poe({
            key: "m4-amp",
            prompt: "1. 这颗三极管的集电极电流 Ic 大约是基极电流 Ib 的 100 倍。Ib = 0.05 mA 时 Ic = 5 mA。如果 Ib 加倍到 0.10 mA，Ic 是多少？",
            kind: "number",
            unit: "mA",
            check: (v) => Math.abs(v - 10) <= 1.5,
            hints: ["“大约 100 倍”说的是比例关系。", "0.10 × 100 = ?"],
            observeHtml: s.sawActive ? "实测：Ib 0.05 → Ic 5 mA；Ib 0.10 → Ic 10 mA。" : "去左边拖 Ib 滑块，在 0.05 和 0.10 各停一下。",
            explain: "在<strong>放大区</strong>，Ic ≈ β × Ib（这里 β 按 100 算，真实器件在 100–300 之间，而且个体差异很大）。注意：灯的能量来自电源，三极管没有凭空造出电流。它更像一个<strong>阀门</strong>：一点点基极电流，决定了电源这边能放过去多少电流。",
          })
        );
      }
      if (U.poeDone("m4-amp")) {
        out.push(U.checklist([["Ib 在 0.03–0.18 mA 之间拖动，看 Ic 跟着成比例变化", s.sawActive]]));
      }
      if (s.sawActive) {
        out.push(
          U.poe({
            key: "m4-sat",
            prompt: "2. Ib = 0.20 mA 时 Ic 已经到 20 mA。继续把 Ib 加到 0.30 mA，Ic 会变成多少？",
            kind: "choice",
            choices: [["30", "30 mA（继续 100 倍）"], ["same", "还是 20 mA 左右"], ["zero", "降为 0"]],
            check: (v) => v === "same",
            observeHtml: s.sawSat ? "实测：Ib 超过约 0.2 mA 以后，Ic 停在 20 mA。" : "把 Ib 一直拖到最右边看看。",
            explain: "电源 5V、负载电阻 220Ω 加上 LED，这条回路最多只能流过约 20 mA。三极管已经“全开”，再加 Ib 也没用——这叫<strong>饱和</strong>。Ib≈0 时完全关断叫<strong>截止</strong>。数字电路故意只用这两个状态：<strong>全关 = 0，全开 = 1</strong>，正好接上 EP01 的二进制。",
          })
        );
      }
      if (U.poeDone("m4-sat")) {
        out.push(U.checklist([["把 Ib 拖到 ≥ 0.22 mA，看到饱和", s.sawSat]]));
      }
      out.push(
        U.principle(
          "为什么手指能控制三极管？（选看）",
          "NPN 三极管是两个背靠背的 PN 结：N（发射极）- 很薄的 P（基极）- N（集电极）。基极电流让发射极的电子大量注入基区；因为基区非常薄，绝大多数电子来不及和空穴复合，就被集电极那边的电场扫走，形成大得多的集电极电流。这就是“小电流控制大电流”的物理来源。"
        )
      );
      return out.join("");
    },

    onAction(a, el, s) {
      if (a === "m4-mode") {
        s.mode = el.dataset.m;
        s.pressed = false;
        Audio.playClick(true);
      } else if (a === "m4-touch") {
        s.pressed = !s.pressed;
        if (s.pressed) {
          if (s.mode === "direct") {
            s.triedDirect = true;
            Audio.playBuzzWarn();
          } else {
            s.triedBjt = true;
            Audio.playSuccess();
          }
        } else Audio.playClick(false);
      }
    },

    onInput(el, s) {
      if (el.id !== "ib-slider") return;
      s.ib = Number(el.value);
      if (sim) sim.ibMa = s.ib;
      document.getElementById("ib-readout").textContent = `${s.ib.toFixed(2)} mA → Ic ${collectorMa(s.ib).toFixed(1)} mA`;
      let changed = false;
      if (s.ib >= 0.03 && s.ib <= 0.18 && !s.sawActive) { s.sawActive = true; changed = true; }
      if (s.ib >= 0.22 && !s.sawSat && Lab.ui.poeDone("m4-sat")) { s.sawSat = true; changed = true; }
      if (changed) Lab.refreshGuide();
    },

    mount(s) {
      sim = new Physics.TransistorSim(document.getElementById("tr-canvas"));
      sim.mode = "bjt";
      sim.ibMa = s.ib;
      sim.start();
    },

    unmount() {
      if (sim) sim.stop();
      sim = null;
    },
  });
})(window);
