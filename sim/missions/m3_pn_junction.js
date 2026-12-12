/* EP03 · PN 结与二极管
 * 真实需求驱动：门窗报警器串电 → 需要“单向阀” → PN 结
 * 目标错误概念：①“到 0.7V 突然导通”（实为指数增长）②“耗尽层是真空 / 正偏时消失”
 * 新术语预算（≤5）：PN 结 / 耗尽层 / 正向偏置·反向偏置 / 二极管 / 阴极标记
 */
(function (root) {
  const Lab = root.Lab;
  const Physics = root.LabPhysics;
  const Audio = root.LabAudio;
  let sim = null;

  function alarmSvg(s) {
    const { swA, swB, bridge } = s;
    const doorLit = swA || (swB && bridge === "wire");
    const alarmLit = swB || (swA && (bridge === "wire" || bridge === "fwd"));
    const bug = !swA && swB && bridge === "wire";
    const blocked = swA && !swB && bridge === "rev";
    return `
      <svg class="breadboard-svg" viewBox="0 0 640 245" aria-label="门窗报警器面包板">
        <rect x="4" y="4" width="632" height="237" rx="6" fill="#FAF8F4" stroke="#B9B2A4" stroke-width="1.5"/>
        <path d="M 105 68 L 105 130 L 258 130" fill="none" stroke="${swA ? "#E84A1E" : bug ? "#DC2626" : "#9CA3AF"}" stroke-width="4"/>
        <path d="M 525 68 L 525 130 L 382 130" fill="none" stroke="${alarmLit ? "#E84A1E" : "#9CA3AF"}" stroke-width="4"/>
        <line x1="185" y1="150" x2="185" y2="223" stroke="#16181C" stroke-width="2.5"/>
        <line x1="455" y1="150" x2="455" y2="223" stroke="#16181C" stroke-width="2.5"/>
        <line x1="185" y1="223" x2="455" y2="223" stroke="#16181C" stroke-width="2.5"/>
        <g class="slot-interactive" data-action="m3-a">
          <rect x="60" y="40" width="90" height="38" rx="4" fill="${swA ? "#16181C" : "#FFFFFF"}" stroke="#16181C" stroke-width="1.8"/>
          <text x="105" y="64" text-anchor="middle" font-size="14" font-weight="800" fill="${swA ? "#E84A1E" : "#16181C"}">门 A：${swA ? "开" : "关"}</text>
        </g>
        <g class="slot-interactive" data-action="m3-b">
          <rect x="480" y="40" width="90" height="38" rx="4" fill="${swB ? "#16181C" : "#FFFFFF"}" stroke="#16181C" stroke-width="1.8"/>
          <text x="525" y="64" text-anchor="middle" font-size="14" font-weight="800" fill="${swB ? "#E84A1E" : "#16181C"}">窗 B：${swB ? "开" : "关"}</text>
        </g>
        ${doorLit ? `<circle cx="185" cy="130" r="30" fill="${bug ? "rgba(220,38,38,0.28)" : "rgba(232,74,30,0.25)"}"/>` : ""}
        <circle cx="185" cy="130" r="18" fill="${doorLit ? (bug ? "#DC2626" : "#E84A1E") : "#3E424B"}" stroke="#16181C" stroke-width="2"/>
        <text x="185" y="180" text-anchor="middle" font-size="14" font-weight="700" fill="${bug ? "#DC2626" : "#16181C"}">门口灯</text>
        ${bug ? `<text x="185" y="100" text-anchor="middle" font-size="13" font-weight="800" fill="#DC2626">← 不该亮！</text>` : ""}
        ${alarmLit ? `<circle cx="455" cy="130" r="30" fill="rgba(245,158,11,0.28)"/>` : ""}
        <circle cx="455" cy="130" r="18" fill="${alarmLit ? "#F59E0B" : "#3E424B"}" stroke="#16181C" stroke-width="2"/>
        <text x="455" y="180" text-anchor="middle" font-size="14" font-weight="700" fill="#16181C">总警报灯</text>
        <g class="slot-interactive" data-action="m3-cycle">
          <rect x="258" y="104" width="124" height="52" rx="4" fill="#FFFFFF" stroke="${bug || blocked ? "#DC2626" : "#16181C"}" stroke-width="1.8" stroke-dasharray="4 2"/>
          ${
            bridge === "wire"
              ? `<line x1="268" y1="130" x2="372" y2="130" stroke="${bug ? "#DC2626" : "#B87333"}" stroke-width="5"/><text x="320" y="150" text-anchor="middle" font-size="12" font-weight="700" fill="#4E535C">导线（双向）</text>`
              : `<line x1="266" y1="130" x2="292" y2="130" stroke="#94A3B8" stroke-width="3.5"/><line x1="348" y1="130" x2="374" y2="130" stroke="#94A3B8" stroke-width="3.5"/>
                 <rect x="292" y="118" width="56" height="24" rx="4" fill="#D97706" stroke="#16181C" stroke-width="1.5"/>
                 <rect x="${bridge === "fwd" ? 334 : 292}" y="118" width="14" height="24" rx="1" fill="#111317"/>
                 <text x="320" y="152" text-anchor="middle" font-size="12" font-weight="800" fill="#16181C">黑环朝${bridge === "fwd" ? "右 →" : "左 ←"}</text>`
          }
        </g>
        ${blocked ? `<text x="320" y="96" text-anchor="middle" font-size="13" font-weight="800" fill="#DC2626">被反向的二极管挡住了</text>` : ""}
      </svg>`;
  }

  Lab.register({
    id: "m3",
    ep: "EP03",
    label: "PN 结与二极管",
    badge: "一扇单向门",
    title: "门窗报警器为什么会串电？一块硅怎么分得清方向？",
    story: "门 A 打开时，门口灯和总警报灯都该亮；窗 B 打开时，只该响总警报。现在中间用一根普通导线连着——先按一下窗 B 看看。",

    init() {
      return { swA: false, swB: false, bridge: "wire", sawBug: false, verifiedA: false, verifiedB: false, v: 0, sawRev: false, sawFwd: false };
    },

    isDone(s) {
      const U = Lab.ui;
      return s.sawBug && U.poeDone("m3-iv") && s.sawRev && s.sawFwd && U.poeDone("m3-band") && s.bridge === "fwd" && s.verifiedA && s.verifiedB && U.recallDone("m3");
    },

    renderStage(s) {
      const U = Lab.ui;
      const micro = U.poeDone("m3-iv");
      return `
        <div class="panel-header"><div class="panel-title">A · 门窗报警器</div></div>
        <div class="panel-body">
          <div class="breadboard-shell">${alarmSvg(s)}</div>
          <div class="control-row">
            <button class="btn ${s.swA ? "btn-primary" : ""}" data-action="m3-a">门 A：${s.swA ? "开" : "关"}</button>
            <button class="btn ${s.swB ? "btn-primary" : ""}" data-action="m3-b">窗 B：${s.swB ? "开" : "关"}</button>
            <div class="pill-selector">
              <button class="${s.bridge === "wire" ? "active" : ""}" data-action="m3-bridge" data-b="wire">导线</button>
              <button class="${s.bridge === "fwd" ? "active" : ""}" data-action="m3-bridge" data-b="fwd" ${U.poeDone("m3-band") ? "" : "disabled"}>二极管 黑环→</button>
              <button class="${s.bridge === "rev" ? "active" : ""}" data-action="m3-bridge" data-b="rev" ${U.poeDone("m3-band") ? "" : "disabled"}>二极管 黑环←</button>
            </div>
          </div>
        </div>
        <div class="panel-header"><div class="panel-title">B · PN 结显微镜（1N4148 硅二极管）</div></div>
        <div class="panel-body">
          <div class="darkroom-box" style="margin-top:0">
            <canvas id="pn-canvas" class="darkroom-canvas" width="760" height="250"></canvas>
            <div class="darkroom-controls">
              <div class="slider-row">
                <label for="pn-slider">二极管两端电压</label>
                <input id="pn-slider" type="range" min="-5" max="0.8" step="0.01" value="${s.v}" ${micro ? "" : "disabled"}/>
                <span id="pn-readout" class="slider-readout">${s.v >= 0 ? "+" : ""}${s.v.toFixed(2)} V</span>
              </div>
              <div style="font-size:13px;color:#CBD5E1">${micro ? "左边接 P 区。正值 = 正向偏置，负值 = 反向偏置。留意 0.5V → 0.6V → 0.7V 时电流各是多少。" : "先在右侧做预测，滑块才会解锁。"}</div>
            </div>
          </div>
        </div>`;
    },

    renderGuide(s) {
      const U = Lab.ui;
      const out = [];
      out.push(U.checklist([["只开窗 B，亲眼看到“串电”：门口灯也被点亮了", s.sawBug]]));
      if (s.sawBug) {
        out.push(
          U.poe({
            key: "m3-iv",
            prompt: "1. 我们需要一扇“只许单向通过”的门——硅二极管。给它加正向电压，从 0 慢慢升到 0.7V，电流会怎样变化？",
            kind: "choice",
            choices: [["jump", "0.7V 以前完全为 0，到 0.7V 突然导通"], ["exp", "一直很小，大约 0.5V 以后越涨越快"], ["linear", "和电压成正比"]],
            check: (v) => v === "exp",
            observeHtml: s.sawFwd ? "实测：0.5V ≈ 0.16 mA，0.6V ≈ 1.4 mA，0.7V ≈ 13 mA——每多 0.1V 电流涨近 10 倍。" : "去左边拖电压滑块，分别停在 0.5V、0.6V、0.7V 看读数，再拖到负电压。",
            explain: "二极管的电流随电压<strong>指数增长</strong>，没有一个“突然打开”的开关点；0.6–0.7V 只是电流变得明显的区间。耗尽层在正向电压下变薄，但<strong>不会消失</strong>；反向电压让它变宽，只剩纳安级的漏电。耗尽层里也不是真空——硅原子和固定的杂质离子都还在，只是缺少能自由移动的电荷。",
          })
        );
      }
      if (U.poeDone("m3-iv")) {
        out.push(
          U.checklist([
            ["拖到反向电压（≤ −1V），看耗尽层变宽、电流几乎为零", s.sawRev],
            ["拖到正向 ≥ 0.65V，看电流变得明显", s.sawFwd],
          ])
        );
      }
      if (s.sawRev && s.sawFwd) {
        out.push(
          U.poe({
            key: "m3-band",
            prompt: "2. 把中间的导线换成二极管。二极管上的黑环标记负极（电流流出的一端）。黑环应该朝哪边？",
            kind: "choice",
            choices: [["right", "朝右，朝向总警报灯"], ["left", "朝左，朝向门口灯"]],
            check: (v) => v === "right",
            observeHtml: "去左边装上二极管，分别只开门 A、只开窗 B，验证两种情况都正确。也可以故意装反看看。",
            explain: "门 A 的电流要能<strong>流向</strong>警报灯，窗 B 的电流<strong>不能倒流</strong>回门口灯。所以二极管从门口一侧指向警报一侧，黑环（负极）朝右。",
          })
        );
      }
      if (U.poeDone("m3-band")) {
        out.push(
          U.checklist([
            ["装上黑环朝右的二极管", s.bridge === "fwd"],
            ["只开门 A：门口灯 + 警报灯都亮", s.verifiedA],
            ["只开窗 B：只有警报灯亮", s.verifiedB],
          ])
        );
      }
      out.push(
        U.principle(
          "拓展（选看）：为什么蓝色 LED 比红色 LED 需要更高的电压？",
          "LED 也是一个 PN 结。电子和空穴相遇时会放出一个光子，光子的能量取决于材料。蓝光光子的能量（约 2.7 eV）比红光（约 1.9 eV）大，所以需要更高的电压把电子“推”过去：红色 LED 约 1.8–2.0V，蓝色约 3.0V。"
        )
      );
      return out.join("");
    },

    onAction(a, el, s) {
      if (a === "m3-a") s.swA = !s.swA;
      else if (a === "m3-b") s.swB = !s.swB;
      else if (a === "m3-cycle") {
        if (!Lab.ui.poeDone("m3-band")) return false;
        s.bridge = s.bridge === "wire" ? "fwd" : s.bridge === "fwd" ? "rev" : "wire";
      } else if (a === "m3-bridge") s.bridge = el.dataset.b;
      Audio.playClick(true);
      if (!s.swA && s.swB && s.bridge === "wire") {
        s.sawBug = true;
        Audio.playBuzzWarn();
      }
      if (s.bridge === "fwd" && s.swA && !s.swB) s.verifiedA = true;
      if (s.bridge === "fwd" && !s.swA && s.swB) s.verifiedB = true;
      if (s.bridge !== "fwd") {
        s.verifiedA = false;
        s.verifiedB = false;
      }
    },

    onInput(el, s) {
      if (el.id !== "pn-slider") return;
      s.v = Number(el.value);
      if (sim) sim.voltage = s.v;
      document.getElementById("pn-readout").textContent = `${s.v >= 0 ? "+" : ""}${s.v.toFixed(2)} V`;
      let changed = false;
      if (s.v <= -1 && !s.sawRev) { s.sawRev = true; changed = true; }
      if (s.v >= 0.65 && !s.sawFwd) { s.sawFwd = true; changed = true; }
      if (changed) Lab.refreshGuide();
    },

    mount(s) {
      sim = new Physics.PNJunctionSim(document.getElementById("pn-canvas"));
      sim.voltage = s.v;
      sim.start();
    },

    unmount() {
      if (sim) sim.stop();
      sim = null;
    },
  });
})(window);
