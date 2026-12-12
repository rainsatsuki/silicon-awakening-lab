/* EP06 · 香农的开关逻辑 → 芯片
 * 1937 年香农：开关串联 = 与（AND），并联 = 或（OR）。把开关换成晶体管、封进芯片，就是逻辑门。
 * 目标错误概念：①“芯片里有某种神秘的智能”②“与/或是数学符号，和电路无关”
 * 新术语预算（≤5）：逻辑门 / 与（AND）/ 或（OR）/ 真值表 / 与非（NAND）
 */
(function (root) {
  const Lab = root.Lab;
  const Audio = root.LabAudio;

  const ROWS = ["00", "10", "01", "11"];

  function lampOn(topo, a, b) {
    return topo === "series" ? a && b : a || b;
  }

  function switchSvg(x, y, closed, label, on) {
    // 刀闸开关：两个触点 + 一根可转动的刀
    const tipX = closed ? x + 60 : x + 52;
    const tipY = closed ? y : y - 28;
    return `
      <g class="slot-interactive" data-action="m6-sw" data-k="${label}">
        <rect x="${x - 10}" y="${y - 44}" width="80" height="64" fill="transparent"/>
        <circle cx="${x}" cy="${y}" r="5" fill="#16181C"/>
        <circle cx="${x + 60}" cy="${y}" r="5" fill="#16181C"/>
        <line x1="${x}" y1="${y}" x2="${tipX}" y2="${tipY}" stroke="${on ? "#E84A1E" : "#16181C"}" stroke-width="4" stroke-linecap="round"/>
        <text x="${x + 30}" y="${y + 26}" text-anchor="middle" font-size="14" font-weight="800" fill="#16181C">${label}：${closed ? "1 合上" : "0 断开"}</text>
      </g>`;
  }

  function shannonSvg(s) {
    const { topo, a, b } = s;
    const on = lampOn(topo, a, b);
    const live = (cond) => (cond ? "#E84A1E" : "#9CA3AF");
    let body;
    if (topo === "series") {
      // 电源 → A → B → 灯 → 回电源
      body = `
        <path d="M 70 70 L 170 70" stroke="${live(on || a)}" stroke-width="4" fill="none"/>
        ${switchSvg(170, 70, a, "A", on)}
        <path d="M 230 70 L 330 70" stroke="${live(on)}" stroke-width="4" fill="none"/>
        ${switchSvg(330, 70, b, "B", on)}
        <path d="M 390 70 L 520 70 L 520 105" stroke="${live(on)}" stroke-width="4" fill="none"/>`;
    } else {
      body = `
        <path d="M 70 70 L 120 70 L 120 40 L 250 40" stroke="${live(true)}" stroke-width="4" fill="none"/>
        <path d="M 120 70 L 120 130 L 250 130" stroke="${live(true)}" stroke-width="4" fill="none"/>
        ${switchSvg(250, 40, a, "A", a)}
        ${switchSvg(250, 130, b, "B", b)}
        <path d="M 310 40 L 420 40 L 420 130 L 310 130" stroke="${live(on)}" stroke-width="4" fill="none"/>
        <path d="M 420 85 L 520 85 L 520 105" stroke="${live(on)}" stroke-width="4" fill="none"/>`;
    }
    return `
      <svg class="breadboard-svg" viewBox="0 0 640 220" aria-label="香农开关电路">
        <rect x="4" y="4" width="632" height="212" rx="6" fill="#FAF8F4" stroke="#B9B2A4" stroke-width="1.5"/>
        <rect x="34" y="52" width="36" height="120" rx="4" fill="#181A1F"/>
        <text x="52" y="118" text-anchor="middle" font-size="13" font-weight="800" fill="#E84A1E" transform="rotate(-90 52 112)">电源 5V</text>
        ${body}
        ${on ? `<circle cx="520" cy="130" r="36" fill="rgba(245,158,11,0.3)"/>` : ""}
        <circle cx="520" cy="130" r="22" fill="${on ? "#F59E0B" : "#3E424B"}" stroke="#16181C" stroke-width="2"/>
        <path d="M 520 152 L 520 196 L 52 196 L 52 172" stroke="#16181C" stroke-width="2.5" fill="none"/>
        <text x="560" y="135" font-size="15" font-weight="800" fill="#16181C">${on ? "亮=1" : "灭=0"}</text>
      </svg>`;
  }

  function xraySvg(a, b) {
    const q1 = a;
    const out = a && b;
    const c = (v) => (v ? "#E84A1E" : "#64748B");
    return `
      <svg class="breadboard-svg" viewBox="0 0 640 200" aria-label="芯片内部：两个晶体管串联">
        <rect x="4" y="4" width="632" height="192" rx="6" fill="#15181E" stroke="#282D36"/>
        <path d="M 60 80 L 175 80" stroke="#E84A1E" stroke-width="4"/>
        <path d="M 265 80 L 335 80" stroke="${c(q1)}" stroke-width="4"/>
        <path d="M 425 80 L 527 80" stroke="${c(out)}" stroke-width="4"/>
        <rect x="175" y="50" width="90" height="60" rx="4" fill="#0E1013" stroke="${c(q1)}" stroke-width="2.5"/>
        <text x="220" y="86" text-anchor="middle" font-size="15" font-weight="800" fill="#ECEEEB">晶体管 1</text>
        <rect x="335" y="50" width="90" height="60" rx="4" fill="#0E1013" stroke="${c(out)}" stroke-width="2.5"/>
        <text x="380" y="86" text-anchor="middle" font-size="15" font-weight="800" fill="#ECEEEB">晶体管 2</text>
        <line x1="220" y1="110" x2="220" y2="150" stroke="${c(a)}" stroke-width="3"/>
        <line x1="380" y1="110" x2="380" y2="150" stroke="${c(b)}" stroke-width="3"/>
        <text x="220" y="172" text-anchor="middle" font-size="15" font-weight="800" fill="${a ? "#F59E0B" : "#94A3B8"}">输入 A = ${a ? 1 : 0}</text>
        <text x="380" y="172" text-anchor="middle" font-size="15" font-weight="800" fill="${b ? "#F59E0B" : "#94A3B8"}">输入 B = ${b ? 1 : 0}</text>
        <circle cx="545" cy="80" r="18" fill="${out ? "#F59E0B" : "#3E424B"}"/>
        <text x="545" y="126" text-anchor="middle" font-size="15" font-weight="800" fill="#ECEEEB">与门输出 ${out ? 1 : 0}</text>
        <text x="60" y="64" font-size="14" font-weight="700" fill="#94A3B8">电源</text>
      </svg>`;
  }

  function truthTable(title, fn, tested, cur, showOut) {
    return `
      <div class="tt-block">
        <div class="tt-title">${title}</div>
        <table class="truth-table">
          <thead><tr><th>A</th><th>B</th><th>灯 / 输出</th></tr></thead>
          <tbody>
            ${ROWS.map((k) => {
              const a = k[0] === "1";
              const b = k[1] === "1";
              const seen = tested[k];
              return `<tr class="${seen ? "tested" : ""} ${cur === k ? "active-row" : ""}"><td>${k[0]}</td><td>${k[1]}</td><td><strong>${seen || showOut ? (fn(a, b) ? 1 : 0) : "?"}</strong></td></tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>`;
  }

  Lab.register({
    id: "m6",
    ep: "EP06",
    label: "逻辑门与芯片",
    badge: "开关会思考吗",
    title: "两个开关怎么做判断？一块芯片里装的是什么？",
    story: "1937 年，21 岁的香农在硕士论文里发现：开关电路的接法，可以一一对应到逻辑里的“与”和“或”。我们先用两个普通开关和一盏灯验证他的发现。",

    init() {
      return {
        topo: "series", a: false, b: false,
        seen: { series: {}, parallel: {} },
        packed: false, chipA: false, chipB: false, nand: false, xray: false, sawXray: false, chipSeen: {}, nandSeen: {},
      };
    },

    isDone(s) {
      const U = Lab.ui;
      const all = (o) => ROWS.every((k) => o[k]);
      return U.poeDone("m6-series") && all(s.seen.series) && U.poeDone("m6-parallel") && all(s.seen.parallel) &&
        s.packed && s.sawXray && U.poeDone("m6-nand") && all(s.nandSeen) && U.recallDone("m6");
    },

    renderStage(s) {
      const U = Lab.ui;
      const cur = `${s.a ? 1 : 0}${s.b ? 1 : 0}`;
      const canPlay = s.topo === "series" ? U.poeDone("m6-series") : U.poeDone("m6-parallel");
      const parallelUnlocked = U.poeDone("m6-series") && ROWS.every((k) => s.seen.series[k]);
      // 当前组合（含初始的 00）在解锁后直接计入真值表
      if (canPlay) s.seen[s.topo][cur] = true;
      if (s.packed && s.nand && U.poeDone("m6-nand")) s.nandSeen[`${s.chipA ? 1 : 0}${s.chipB ? 1 : 0}`] = true;
      let html = `
        <div class="panel-header"><div class="panel-title">A · 香农的两种接法</div></div>
        <div class="panel-body">
          <div class="control-row" style="margin-top:0">
            <div class="pill-selector">
              <button class="${s.topo === "series" ? "active" : ""}" data-action="m6-topo" data-t="series">串联（一条路）</button>
              <button class="${s.topo === "parallel" ? "active" : ""}" data-action="m6-topo" data-t="parallel" ${parallelUnlocked ? "" : "disabled"}>并联（两条路）</button>
            </div>
          </div>
          <div class="breadboard-shell ${canPlay ? "" : "locked"}">${shannonSvg(s)}</div>
          ${canPlay ? "" : `<div class="lock-note">先在右侧预测，再点开关。</div>`}
          <div class="tt-row">
            ${truthTable("串联", (a, b) => a && b, s.seen.series, s.topo === "series" ? cur : null, false)}
            ${truthTable("并联", (a, b) => a || b, s.seen.parallel, s.topo === "parallel" ? cur : null, false)}
          </div>
        </div>`;

      const shannonDone = ROWS.every((k) => s.seen.series[k]) && ROWS.every((k) => s.seen.parallel[k]);
      if (shannonDone) {
        const andOut = s.chipA && s.chipB;
        const out = s.nand ? !andOut : andOut;
        html += `
        <div class="panel-header"><div class="panel-title">B · 把开关换成晶体管，封进芯片</div></div>
        <div class="panel-body">
          ${
            !s.packed
              ? `<div class="pack-cta-box">
                   <div style="flex:1;min-width:220px;font-size:14px;font-weight:600">手动开关要人去拨。把 A、B 换成 EP04/05 学过的晶体管开关，让电信号去“拨”它们，再用黑色外壳封起来——这就是一个<strong>逻辑门</strong>芯片。</div>
                   <button class="btn btn-primary" data-action="m6-pack">封装成芯片</button>
                 </div>`
              : `<div class="chip-stage">
                   <div class="control-row" style="justify-content:center;margin-top:0">
                     <button class="btn ${s.chipA ? "btn-primary" : ""}" data-action="m6-chip" data-k="A">输入 A：${s.chipA ? 1 : 0}</button>
                     <button class="btn ${s.chipB ? "btn-primary" : ""}" data-action="m6-chip" data-k="B">输入 B：${s.chipB ? 1 : 0}</button>
                     <button class="btn ${s.nand ? "btn-dark" : "btn-ghost"}" data-action="m6-nand" ${U.poeDone("m6-nand") ? "" : "disabled"}>${s.nand ? "已加“取反”：NAND" : "在输出端加一个“取反”"}</button>
                   </div>
                   <div class="packed-chip-card" data-action="m6-xray" title="点击透视芯片内部">
                     <div class="chip-pins-row">${[s.chipA, s.chipB, true, false].map((h) => `<div class="chip-pin ${h ? "high" : ""}"></div>`).join("")}</div>
                     <div class="chip-name">${s.nand ? "NAND 与非门" : "AND 与门"}</div>
                     <div class="chip-sub">两个晶体管 · 示意芯片</div>
                     <div class="chip-pins-row">${[false, out, out, false].map((h) => `<div class="chip-pin ${h ? "high" : ""}"></div>`).join("")}</div>
                   </div>
                   <div class="chip-out ${out ? "on" : ""}">输出 = ${out ? "1（高电压）" : "0（低电压）"}</div>
                   <div class="control-row" style="justify-content:center">
                     <button class="btn btn-primary" data-action="m6-xray">${s.xray ? "收起 X 光" : "X 光透视芯片内部"}</button>
                   </div>
                   ${s.xray ? `<div class="xray-overlay"><div class="xray-cap">芯片里没有魔法：就是两个串联的晶体管开关，和上面的串联电路一模一样。</div>${xraySvg(s.chipA, s.chipB)}</div>` : ""}
                 </div>`
          }
        </div>`;
      }
      return html;
    },

    renderGuide(s) {
      const U = Lab.ui;
      const out = [];
      const all = (o) => ROWS.every((k) => o[k]);
      out.push(
        U.poe({
          key: "m6-series",
          prompt: "1. 两个开关 A、B <strong>串联</strong>在同一条路上控制一盏灯。什么时候灯会亮？",
          kind: "choice",
          choices: [["both", "A 和 B 都合上"], ["either", "A 或 B 任意一个合上"], ["never", "永远不亮"]],
          check: (v) => v === "both",
          observeHtml: "去左边把 00、10、01、11 四种组合都试一遍，填满“串联”真值表。",
          explain: "串联只有一条路，任何一个开关断开，路就断了。只有 A <strong>与</strong> B 都为 1，输出才是 1——这就是<strong>与门（AND）</strong>。把所有输入组合和输出列成一张表，叫<strong>真值表</strong>。",
        })
      );
      if (U.poeDone("m6-series")) out.push(U.checklist([["串联：试遍 4 种组合", all(s.seen.series)]]));
      if (all(s.seen.series)) {
        out.push(
          U.poe({
            key: "m6-parallel",
            prompt: "2. 改成<strong>并联</strong>：A、B 各在一条路上，两条路汇合后再到灯。真值表里，灯灭（0）的组合有几种？",
            kind: "choice",
            choices: [["1", "1 种（只有 00）"], ["3", "3 种（只有 11 亮）"], ["0", "0 种（一直亮）"]],
            check: (v) => v === "1",
            observeHtml: "切到“并联”，同样试遍 4 种组合。",
            explain: "并联有两条路，任意一条通了电流就能过去。A <strong>或</strong> B 为 1，输出就是 1——这就是<strong>或门（OR）</strong>。香农的洞见是：逻辑推理可以用开关的接法来“计算”。",
          })
        );
      }
      if (U.poeDone("m6-parallel")) out.push(U.checklist([["并联：试遍 4 种组合", all(s.seen.parallel)]]));
      if (all(s.seen.series) && all(s.seen.parallel)) {
        out.push(
          U.checklist([
            ["把开关换成晶体管，封装成芯片", s.packed],
            ["用 X 光看看芯片里面是什么", s.sawXray],
          ])
        );
      }
      if (s.sawXray) {
        out.push(
          U.poe({
            key: "m6-nand",
            prompt: "3. 在与门的输出端再加一个“取反”（1 变 0，0 变 1），得到<strong>与非门（NAND）</strong>。它的真值表里，输出为 0 的是哪一行？",
            kind: "choice",
            choices: [["11", "只有 A=1、B=1"], ["00", "只有 A=0、B=0"], ["none", "没有，全是 1"]],
            check: (v) => v === "11",
            observeHtml: "点亮“取反”按钮，把 4 种输入都试一遍。",
            explain: "与门只有 11 输出 1，取反后就只有 11 输出 0。NAND 的特别之处：<strong>只用 NAND 一种门，就能拼出与、或、非以及所有其他逻辑门</strong>，所以它常被叫作“万能门”。U 盘里的 NAND 闪存，名字就来自这种结构。",
          })
        );
      }
      if (U.poeDone("m6-nand") && s.packed) {
        out.push(U.checklist([["NAND：试遍 4 种输入", all(s.nandSeen)]]));
        out.push(`<div class="tt-row">${truthTable("NAND 与非", (a, b) => !(a && b), s.nandSeen, s.nand ? `${s.chipA ? 1 : 0}${s.chipB ? 1 : 0}` : null, false)}</div>`);
      }
      out.push(
        U.principle(
          "这和 AI 有什么关系？（选看）",
          "AI 做的事，最后都变成大量的加法和乘法；加法器、乘法器全是由这些逻辑门拼起来的。一颗主流的 AI 芯片里有几百亿个晶体管，每个都只是一个会开会关的开关。<br/><br/>说明：真实芯片不用本页这种两个晶体管串联的简化画法，而是用成对的 MOSFET（CMOS）搭门电路，更省电；但“串联 = 与、并联 = 或”的思想完全一样。"
        )
      );
      return out.join("");
    },

    onAction(a, el, s) {
      const U = Lab.ui;
      if (a === "m6-topo") {
        s.topo = el.dataset.t;
        s.a = false;
        s.b = false;
        Audio.playClick(true);
      } else if (a === "m6-sw") {
        const canPlay = s.topo === "series" ? U.poeDone("m6-series") : U.poeDone("m6-parallel");
        if (!canPlay) return false;
        if (el.dataset.k === "A") s.a = !s.a;
        else s.b = !s.b;
        s.seen[s.topo][`${s.a ? 1 : 0}${s.b ? 1 : 0}`] = true;
        Audio.playClick(lampOn(s.topo, s.a, s.b));
      } else if (a === "m6-pack") {
        s.packed = true;
        Audio.playPackChip();
      } else if (a === "m6-chip") {
        if (el.dataset.k === "A") s.chipA = !s.chipA;
        else s.chipB = !s.chipB;
        Audio.playClick(true);
      } else if (a === "m6-nand") {
        s.nand = !s.nand;
        Audio.playClick(true);
      } else if (a === "m6-xray") {
        s.xray = !s.xray;
        if (s.xray) s.sawXray = true;
        Audio.playClick(true);
      } else return false;
      if (s.packed && s.nand) s.nandSeen[`${s.chipA ? 1 : 0}${s.chipB ? 1 : 0}`] = true;
    },
  });
})(window);
