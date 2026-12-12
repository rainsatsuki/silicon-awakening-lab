/* EP02 · 掺杂：沙子为什么能导电
 * 目标错误概念：①“N 型带负电、P 型带正电”（实为电中性）②“空穴是一个正电小球在飞”
 * 新术语预算（≤5）：掺杂 / 自由电子 / 空穴 / N 型 / P 型
 */
(function (root) {
  const Lab = root.Lab;
  const Physics = root.LabPhysics;
  const Audio = root.LabAudio;
  let sim = null;

  Lab.register({
    id: "m2",
    ep: "EP02",
    label: "掺杂：沙子怎么导电",
    badge: "钻进硅晶体里",
    title: "纯硅几乎不导电，掺一点点杂质为什么就行了？",
    story: "左边是一小片硅晶体的示意图：每个硅原子和 4 个邻居共用电子，电子都被“占着”。试试往里掺磷或掺硼，再加上电压，看看哪些东西真的在动。",

    init() {
      return { kind: "pure", dopants: 4, field: false, triedPure: false, triedN: false, triedP: false };
    },

    isDone(s) {
      const U = Lab.ui;
      return U.poeDone("m2-pure") && s.triedPure && s.triedN && s.triedP && U.poeDone("m2-charge") && U.poeDone("m2-hole") && U.recallDone("m2");
    },

    renderStage(s) {
      const U = Lab.ui;
      const unlocked = U.poeDone("m2-pure");
      return `
        <div class="panel-header"><div class="panel-title">硅晶体显微镜（二维示意）</div></div>
        <div class="panel-body">
          <div class="darkroom-box" style="margin-top:0">
            <canvas id="dope-canvas" class="darkroom-canvas" width="760" height="300"></canvas>
            <div class="darkroom-controls">
              <div class="control-row" style="margin-top:0">
                <div class="pill-selector">
                  <button class="${s.kind === "pure" ? "active" : ""}" data-action="m2-kind" data-kind="pure" ${unlocked ? "" : "disabled"}>纯硅</button>
                  <button class="${s.kind === "n" ? "active" : ""}" data-action="m2-kind" data-kind="n" ${unlocked ? "" : "disabled"}>掺磷（5 个外层电子）</button>
                  <button class="${s.kind === "p" ? "active" : ""}" data-action="m2-kind" data-kind="p" ${unlocked ? "" : "disabled"}>掺硼（3 个外层电子）</button>
                </div>
                <button class="btn btn-sm ${s.field ? "btn-primary" : ""}" data-action="m2-field" ${unlocked ? "" : "disabled"}>${s.field ? "断开电压" : "加上电压（左 + 右 −）"}</button>
              </div>
              ${
                s.kind !== "pure"
                  ? `<div class="slider-row"><label for="dope-slider">杂质原子数</label><input id="dope-slider" type="range" min="1" max="8" step="1" value="${s.dopants}"/><span id="dope-readout" class="slider-readout">${s.dopants} 个</span></div>`
                  : ""
              }
              <div style="font-size:13px;color:#CBD5E1">${unlocked ? "真实比例里，大约每百万个硅原子才掺一个杂质；这里为了看得见放大了很多倍。" : "先在右侧回答预测题，再开始实验。"}</div>
            </div>
          </div>
        </div>`;
    },

    renderGuide(s) {
      const U = Lab.ui;
      const out = [];
      out.push(
        U.poe({
          key: "m2-pure",
          prompt: "1. 纯净的硅加上电压，会不会有明显的电流？",
          kind: "choice",
          choices: [["yes", "会，硅是导体"], ["no", "几乎不会"], ["depends", "要看电压方向"]],
          check: (v) => v === "no",
          observeHtml: s.triedPure ? "实测：纯硅里几乎没有能自由移动的电荷，偶尔热运动挣脱出一个。" : "在左边选「纯硅」并加上电压观察。",
          explain: "硅原子最外层有 4 个电子，正好和 4 个邻居各共用一对，几乎没有多余的电子能到处跑，所以纯硅导电能力很弱（比铜差上万亿倍）。",
        })
      );
      if (U.poeDone("m2-pure")) {
        out.push(
          U.checklist([
            ["纯硅 + 电压：看看有没有东西在漂移", s.triedPure],
            ["掺磷 + 电压：多出来的电子往哪边漂？", s.triedN],
            ["掺硼 + 电压：空穴往哪边漂？", s.triedP],
          ])
        );
      }
      if (s.triedN) {
        out.push(
          U.poe({
            key: "m2-charge",
            prompt: "2. 掺了磷的 N 型硅，多出了很多自由电子。整块 N 型硅带什么电？",
            kind: "choice",
            choices: [["neg", "带负电"], ["pos", "带正电"], ["neutral", "不带电（中性）"]],
            check: (v) => v === "neutral",
            observeHtml: "看左边仪表的「整块净电荷」一栏。",
            explain: "每个磷原子多带来一个电子，<strong>也多带来一个质子</strong>。电子能自由移动，磷原子留在原地成了固定的正离子（P⁺），正负仍然相等，整块是<strong>电中性</strong>的。“N 型”的 N 指的是能移动的电荷是负的（电子），不是整块带负电。",
          })
        );
      }
      if (s.triedP) {
        out.push(
          U.poe({
            key: "m2-hole",
            prompt: "3. 加上电压后，P 型硅里的“空穴”往哪边移动？",
            kind: "choice",
            choices: [["same", "和电子一样，往 + 极"], ["opp", "和电子相反，往 − 极"], ["none", "不移动"]],
            check: (v) => v === "opp",
            observeHtml: "注意观察空穴旁边短暂出现的橙色线：那是一个电子从邻居跳过来补位。",
            explain: "空穴不是一个真正的粒子，而是<strong>缺一个电子的位置</strong>。电子一个接一个往 + 极方向跳着补位，空位看起来就往相反方向（− 极）移动。所以空穴表现得像一个带正电的载流子。",
          })
        );
      }
      out.push(
        U.principle(
          "为什么不用“电子想要 / 本能地冲过去”这种说法？",
          "单个电子没有“想法”。我们看到的定向流动，是大量电子做<strong>随机热运动</strong>时，电场让每一次乱撞都略微偏向一个方向，累积起来的净效果。左边的模拟就是这样画的：每个点都在乱抖，加上电压后整体慢慢漂移。"
        )
      );
      return out.join("");
    },

    onAction(a, el, s) {
      if (a === "m2-kind") {
        s.kind = el.dataset.kind;
        Audio.playPlug();
      } else if (a === "m2-field") {
        s.field = !s.field;
        Audio.playClick(s.field);
      }
      if (s.field) {
        if (s.kind === "pure") s.triedPure = true;
        if (s.kind === "n") s.triedN = true;
        if (s.kind === "p") s.triedP = true;
      }
    },

    onInput(el, s) {
      if (el.id === "dope-slider") {
        s.dopants = Number(el.value);
        document.getElementById("dope-readout").textContent = `${s.dopants} 个`;
        if (sim) {
          sim.dopants = s.dopants;
          sim.rebuild();
        }
      }
    },

    mount(s) {
      sim = new Physics.DopingSim(document.getElementById("dope-canvas"));
      sim.kind = s.kind;
      sim.dopants = s.dopants;
      sim.field = s.field;
      sim.rebuild();
      sim.start();
    },

    unmount() {
      if (sim) sim.stop();
      sim = null;
    },
  });
})(window);
