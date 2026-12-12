/* EP05 · MOSFET
 * 真实需求：几十亿个开关同时工作，BJT 要持续的基极电流 → 太耗电发热 → 用“电场”而不是“电流”来控制
 * 目标错误概念：①“MOSFET 完全不耗电”②“控制信号一断开，开关就立刻断开”
 * 新术语预算（≤5）：MOSFET / 栅极 / 绝缘层（二氧化硅）/ 沟道 / 电容
 */
(function (root) {
  const Lab = root.Lab;
  const Physics = root.LabPhysics;
  const Audio = root.LabAudio;
  let sim = null;
  let pulseTimer = null;
  let lastLevel = 0; // 跨重绘保留沟道动画进度

  Lab.register({
    id: "m5",
    ep: "EP05",
    label: "MOSFET",
    badge: "用电场开关",
    title: "手机里几十亿个开关，为什么不会烫手？",
    story: "上一关的三极管有个代价：只要灯亮着，基极就得一直流着电流。一颗手机芯片里有上百亿个开关，如果每个都这样耗电，芯片会烫得没法用。MOSFET 换了一种控制方式。",

    init() {
      return { gate: "ground", charged: false, sawCharge: false, sawHold: false, sawDischarge: false, pulse: false };
    },

    isDone(s) {
      const U = Lab.ui;
      return U.poeDone("m5-gate") && s.sawCharge && U.poeDone("m5-float") && s.sawHold && s.sawDischarge && U.recallDone("m5");
    },

    renderStage(s) {
      const U = Lab.ui;
      const unlocked = U.poeDone("m5-gate");
      const floatUnlocked = U.poeDone("m5-float");
      const igText = s.pulse ? "充放电瞬间：短暂电流" : "≈ 0（静态几乎不取电流）";
      const gateLabel = { charge: "栅极接 +5V", float: "栅极悬空（什么都不接）", ground: "栅极接地" }[s.gate];
      return `
        <div class="panel-header"><div class="panel-title">MOSFET 显微镜（N 沟道，类似 2N7000）</div></div>
        <div class="panel-body">
          <div class="darkroom-box" style="margin-top:0">
            <canvas id="mos-canvas" class="darkroom-canvas" width="760" height="240"></canvas>
            <div class="darkroom-controls">
              <div class="control-row" style="margin-top:0">
                <button class="btn ${s.gate === "charge" ? "btn-primary" : ""}" data-action="m5-gate" data-g="charge" ${unlocked ? "" : "disabled"}>栅极接 +5V</button>
                <button class="btn ${s.gate === "float" ? "btn-primary" : ""}" data-action="m5-gate" data-g="float" ${floatUnlocked ? "" : "disabled"}>断开栅极（悬空）</button>
                <button class="btn ${s.gate === "ground" ? "btn-dark" : ""}" data-action="m5-gate" data-g="ground" ${unlocked ? "" : "disabled"}>栅极接地放电</button>
              </div>
              <div class="mos-readouts">
                <div><span class="meter-label">栅极状态</span><strong>${gateLabel}</strong></div>
                <div><span class="meter-label">栅极电流</span><strong>${igText}</strong></div>
                <div><span class="meter-label">灯</span><strong>${s.charged ? "亮" : "灭"}</strong></div>
              </div>
              <div style="font-size:13px;color:#CBD5E1">${unlocked ? "栅极和沟道之间隔着一层极薄的二氧化硅绝缘层，电流过不去，只有电场能“隔空”起作用。" : "先在右侧做预测，按钮才会解锁。"}</div>
            </div>
          </div>
        </div>`;
    },

    renderGuide(s) {
      const U = Lab.ui;
      const out = [];
      out.push(
        U.poe({
          key: "m5-gate",
          prompt: "1. 把 MOSFET 的栅极接到 +5V，灯亮了。等稳定以后，栅极还在持续流入多大的电流？",
          kind: "choice",
          choices: [["same", "和三极管基极差不多，约 0.1 mA"], ["zero", "几乎为 0，只在接上的一瞬间有一点"], ["more", "比三极管更大"]],
          check: (v) => v === "zero",
          observeHtml: s.sawCharge ? "实测：接上的瞬间有一小股充电电流，之后栅极电流 ≈ 0，灯却一直亮着。" : "去左边按“栅极接 +5V”，盯着栅极电流读数。",
          explain: "栅极下面是一层绝缘的二氧化硅，电流过不去。栅极上的正电荷通过<strong>电场</strong>把 P 型衬底里的电子吸到表面，连成一条能导电的<strong>沟道</strong>。栅极、绝缘层、硅一起就像一个小<strong>电容</strong>：充好电以后，不需要持续供电流。",
        })
      );
      if (U.poeDone("m5-gate")) {
        out.push(U.checklist([["栅极接 +5V，看到沟道形成、灯亮", s.sawCharge]]));
      }
      if (s.sawCharge) {
        out.push(
          U.poe({
            key: "m5-float",
            prompt: "2. 现在把栅极从 +5V 上断开，让它悬空（不接任何东西）。灯会怎样？",
            kind: "choice",
            choices: [["off", "立刻熄灭"], ["stay", "继续亮着"], ["blink", "开始闪烁"]],
            check: (v) => v === "stay",
            observeHtml: s.sawHold ? "实测：悬空后灯还亮着；只有把栅极接地，电荷放掉，灯才灭。" : "先按“断开栅极（悬空）”，再按“栅极接地放电”。",
            explain: "电容上的电荷没有路可走，就留在栅极上，沟道也就一直在。这说明 MOSFET 由<strong>栅极上的电荷</strong>控制，而不是由“有没有接着电源”控制。闪存（U 盘、手机存储）正是用一块被绝缘层包住的栅极把电荷关上好多年来存数据的。<br/><br/>实物提醒：真实 2N7000 的悬空栅极很容易被手指静电改变状态，实验时栅极最好通过 10kΩ 电阻接地。",
          })
        );
      }
      if (U.poeDone("m5-float")) {
        out.push(
          U.checklist([
            ["断开栅极后，灯仍然亮", s.sawHold],
            ["栅极接地放电，灯熄灭", s.sawDischarge],
          ])
        );
      }
      out.push(
        U.principle(
          "MOSFET 是不是完全不耗电？（选看）",
          "不是。静态时栅极几乎不取电流，这是它比 BJT 省电的关键；但每次开关都要给栅极电容充电、放电，开关越快耗电越多；先进工艺里绝缘层只有几个原子厚，还会有漏电。手机芯片发热主要就来自这些开关和漏电。所以准确的说法是：<strong>静态省电得多，但不是零功耗</strong>。"
        )
      );
      return out.join("");
    },

    onAction(a, el, s) {
      if (a !== "m5-gate") return false;
      const g = el.dataset.g;
      if (g === s.gate) return false;
      const prev = s.gate;
      s.gate = g;
      if (g === "charge") {
        if (!s.charged) s.pulse = true;
        s.charged = true;
        s.sawCharge = true;
        Audio.playSuccess();
      } else if (g === "float") {
        if (s.charged && prev === "charge") s.sawHold = true;
        Audio.playClick(false);
      } else if (g === "ground") {
        if (s.charged) s.pulse = true;
        if (s.charged && s.sawHold) s.sawDischarge = true;
        s.charged = false;
        Audio.playClick(false);
      }
      if (sim) sim.mosCharged = s.charged;
      if (s.pulse) {
        clearTimeout(pulseTimer);
        pulseTimer = setTimeout(() => {
          s.pulse = false;
          if (Lab.active && Lab.active.id === "m5") Lab.render();
        }, 700);
      }
    },

    mount(s) {
      sim = new Physics.TransistorSim(document.getElementById("mos-canvas"));
      sim.mode = "mosfet";
      sim.mosCharged = s.charged;
      sim.mosChargeLevel = lastLevel;
      sim.start();
    },

    unmount() {
      if (sim) {
        lastLevel = sim.mosChargeLevel;
        sim.stop();
      }
      sim = null;
    },
  });
})(window);
