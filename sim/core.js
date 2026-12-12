/* 《硅基觉醒》造机实验室 · 核心框架
 * - 关卡注册表（每集一个 mission 模块，见 sim/missions/*.js）
 * - 通用教学组件：预测 → 观察 → 解释（POE）、逐级提示（脚手架逐步撤除）、通关小测（提取 + 交错练习）
 * - 前测 / 后测（仅存本机浏览器，不上传任何数据），可一键复制成绩文本
 * - 进度保存：localStorage（失败时静默降级，页面照常可用）
 */
(function (root) {
  const Audio = root.LabAudio;
  const STORE_KEY = "sa_lab_v2";

  const Lab = {
    missions: [],
    byId: {},
    state: null,
    active: null,
  };

  function defaultState() {
    return {
      activeTab: "m1",
      completed: {},
      missions: {},
      poe: {},
      hints: {},
      recall: {},
      quiz: { pre: null, post: null, preSkipped: false },
      modal: null,
    };
  }

  function load() {
    try {
      const raw = root.localStorage.getItem(STORE_KEY);
      if (raw) return Object.assign(defaultState(), JSON.parse(raw), { modal: null });
    } catch (e) {
      /* storage blocked → fresh state */
    }
    return defaultState();
  }

  function save() {
    try {
      root.localStorage.setItem(STORE_KEY, JSON.stringify(Object.assign({}, Lab.state, { modal: null })));
    } catch (e) {
      /* ignore */
    }
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  /* ------------------------------------------------------------------
   * Registry
   * ------------------------------------------------------------------ */
  Lab.register = function (m) {
    Lab.missions.push(m);
    Lab.byId[m.id] = m;
  };

  Lab.ms = function (id) {
    const m = Lab.byId[id];
    if (!Lab.state.missions[id]) Lab.state.missions[id] = m.init();
    return Lab.state.missions[id];
  };

  /* ------------------------------------------------------------------
   * UI components
   * ------------------------------------------------------------------ */
  const ui = {};

  ui.checklist = function (items) {
    return `<ul class="checklist">${items
      .map(
        ([txt, done]) => `
        <li class="${done ? "done" : ""}">
          <span class="check-dot">${done ? "✓" : ""}</span>
          <span>${txt}</span>
        </li>`
      )
      .join("")}</ul>`;
  };

  ui.banner = function (cls, html) {
    return `<div class="status-banner ${cls || ""}">${html}</div>`;
  };

  /** Hint ladder: hidden by default; each click reveals one more level (scaffold the learner asks for). */
  ui.hints = function (key, levels) {
    const n = Lab.state.hints[key] || 0;
    const shown = levels.slice(0, n);
    const more = n < levels.length;
    return `
      <div class="hint-box">
        ${shown.map((h, i) => `<div class="hint-line"><span class="hint-lv">提示 ${i + 1}</span>${h}</div>`).join("")}
        ${more ? `<button class="btn btn-ghost btn-sm" data-action="lab:hint" data-key="${key}">${n === 0 ? "卡住了？给我一点提示" : "再给一点提示"}（${n}/${levels.length}）</button>` : ""}
      </div>`;
  };

  /**
   * Predict–Observe–Explain card.
   * spec: { key, prompt, kind: "number"|"choice", unit?, choices?: [[value,label]], check(v)->bool,
   *         observeHtml?: string (shown after prediction), explain: html, hints?: [] }
   */
  ui.poe = function (spec) {
    const st = Lab.state.poe[spec.key];
    const submitted = st && st.submitted;
    let input = "";
    if (!submitted) {
      if (spec.kind === "number") {
        input = `
          <div class="poe-input-row">
            <input type="number" inputmode="decimal" step="any" class="poe-number" id="poe-${spec.key}" placeholder="你的预测"/>
            <span class="poe-unit">${spec.unit || ""}</span>
            <button class="btn btn-primary btn-sm" data-action="lab:poe-submit" data-key="${spec.key}">提交预测</button>
          </div>`;
      } else {
        input = `<div class="poe-choices">${spec.choices
          .map(([v, label]) => `<button class="btn btn-sm poe-choice" data-action="lab:poe-choice" data-key="${spec.key}" data-value="${esc(v)}">${label}</button>`)
          .join("")}</div>`;
      }
    }
    let after = "";
    if (submitted) {
      const ok = spec.check(st.value);
      const shownVal = spec.kind === "number" ? `${st.value} ${spec.unit || ""}` : (spec.choices.find((c) => String(c[0]) === String(st.value)) || [0, st.value])[1];
      after = `
        <div class="poe-result ${ok ? "ok" : "miss"}">
          <div>你的预测：<strong>${shownVal}</strong> ${ok ? "✓ 和实测一致" : "— 和实测不一样，正好值得弄清楚为什么"}</div>
          ${spec.observeHtml ? `<div class="poe-observe">${spec.observeHtml}</div>` : ""}
          ${
            st.explained
              ? `<div class="poe-explain">${spec.explain}</div>`
              : `<button class="btn btn-ghost btn-sm" data-action="lab:poe-explain" data-key="${spec.key}">先自己想一句“为什么”，再点这里对照解释</button>`
          }
        </div>`;
    }
    return `
      <div class="poe-card ${submitted ? "submitted" : ""}">
        <div class="poe-tag">先预测</div>
        <div class="poe-prompt">${spec.prompt}</div>
        ${input}
        ${!submitted && spec.hints ? ui.hints(`poe-${spec.key}`, spec.hints) : ""}
        ${after}
      </div>`;
  };

  ui.poeDone = function (key) {
    const st = Lab.state.poe[key];
    return !!(st && st.submitted);
  };

  /** End-of-mission recall quiz (retrieval + one interleaved question from an earlier mission). */
  ui.recall = function (missionId) {
    const bank = (root.LabQuiz && root.LabQuiz.recall[missionId]) || [];
    const ans = Lab.state.recall[missionId] || {};
    return `
      <div class="recall-box">
        <div class="recall-title">通关小测 · 不翻上面，凭记忆答</div>
        ${bank
          .map((q, qi) => {
            const picked = ans[qi];
            return `
            <div class="quiz-q">
              <div class="quiz-stem">${qi + 1}. ${q.q}${q.from ? ` <span class="quiz-from">（复习 ${q.from}）</span>` : ""}</div>
              <div class="quiz-opts">
                ${q.opts
                  .map((o, oi) => {
                    let cls = "";
                    if (picked !== undefined) {
                      if (oi === q.a) cls = "correct";
                      else if (oi === picked) cls = "wrong";
                    }
                    return `<button class="quiz-opt ${cls}" ${picked !== undefined ? "disabled" : ""} data-action="lab:recall" data-mission="${missionId}" data-q="${qi}" data-o="${oi}">${o}</button>`;
                  })
                  .join("")}
              </div>
              ${picked !== undefined ? `<div class="quiz-why">${q.why}</div>` : ""}
            </div>`;
          })
          .join("")}
      </div>`;
  };

  ui.recallDone = function (missionId) {
    const bank = (root.LabQuiz && root.LabQuiz.recall[missionId]) || [];
    const ans = Lab.state.recall[missionId] || {};
    return bank.length > 0 && bank.every((_, i) => ans[i] !== undefined);
  };

  ui.principle = function (title, body) {
    return `<details class="principle-card"><summary>${title}</summary><div class="principle-content">${body}</div></details>`;
  };

  Lab.ui = ui;
  Lab.esc = esc;

  /* ------------------------------------------------------------------
   * Pre / post test
   * ------------------------------------------------------------------ */
  function renderQuizModal(kind) {
    const Q = root.LabQuiz.test;
    const draft = Lab.state.quizDraft || {};
    const title = kind === "pre" ? "开始前 · 1 分钟小测（不计分）" : "学完了 · 再做一次同样的 6 道题";
    const sub =
      kind === "pre"
        ? "先凭直觉答。学完第一幕后再做一次，看看自己变了多少。结果只保存在你的浏览器里。"
        : "和前测完全相同的题目。答完会显示前后对比。";
    const allAnswered = Q.every((_, i) => draft[i] !== undefined);
    return `
      <div class="modal-header">
        <div class="panel-title">${title}</div>
        <button class="btn btn-ghost btn-sm" data-action="lab:close-modal">✕</button>
      </div>
      <div class="modal-body">
        <p class="mission-story">${sub}</p>
        ${Q.map(
          (q, qi) => `
          <div class="quiz-q">
            <div class="quiz-stem">${qi + 1}. ${q.q}</div>
            <div class="quiz-opts">
              ${q.opts
                .map((o, oi) => `<button class="quiz-opt ${draft[qi] === oi ? "picked" : ""}" data-action="lab:test-pick" data-q="${qi}" data-o="${oi}">${o}</button>`)
                .join("")}
            </div>
          </div>`
        ).join("")}
        <div class="control-row" style="justify-content:flex-end">
          ${kind === "pre" ? `<button class="btn btn-ghost" data-action="lab:test-skip">跳过</button>` : ""}
          <button class="btn btn-primary" ${allAnswered ? "" : "disabled"} data-action="lab:test-submit" data-kind="${kind}">提交</button>
        </div>
      </div>`;
  }

  function scoreOf(answers) {
    const Q = root.LabQuiz.test;
    return Q.reduce((s, q, i) => s + (answers && answers[i] === q.a ? 1 : 0), 0);
  }

  function renderResultModal() {
    const Q = root.LabQuiz.test;
    const pre = Lab.state.quiz.pre;
    const post = Lab.state.quiz.post;
    const preS = pre ? scoreOf(pre) : null;
    const postS = post ? scoreOf(post) : null;
    const share = `《硅基觉醒》造机实验室 第一幕：前测 ${preS === null ? "—" : preS}/${Q.length} → 后测 ${postS}/${Q.length}`;
    return `
      <div class="modal-header">
        <div class="panel-title">前后对比</div>
        <button class="btn btn-ghost btn-sm" data-action="lab:close-modal">✕</button>
      </div>
      <div class="modal-body">
        <div class="meter-strip">
          <div class="meter-box"><div class="meter-label">前测</div><div class="meter-value">${preS === null ? "未做" : `${preS} / ${Q.length}`}</div></div>
          <div class="meter-box"><div class="meter-label">后测</div><div class="meter-value ok">${postS} / ${Q.length}</div></div>
        </div>
        ${Q.map((q, i) => {
          const ok = post[i] === q.a;
          return `<div class="quiz-q"><div class="quiz-stem">${ok ? "✓" : "✗"} ${i + 1}. ${q.q}</div><div class="quiz-why">${q.why}</div></div>`;
        }).join("")}
        <div class="share-box">
          <div class="share-text" id="share-text">${esc(share)}</div>
          <button class="btn btn-sm" data-action="lab:copy-share">复制成绩（可贴到评论区）</button>
        </div>
      </div>`;
  }

  function renderBomModal() {
    const B = root.LabQuiz.bom;
    return `
      <div class="modal-header">
        <div class="panel-title">想动手？第一幕实物清单（可选）</div>
        <button class="btn btn-ghost btn-sm" data-action="lab:close-modal">✕</button>
      </div>
      <div class="modal-body">
        <p class="mission-story">网页里的实验不需要任何硬件。想在桌面上复现，可以按这张清单在任意电子元件店购买（参考价，非推广）。</p>
        <div class="cad-grid">
          ${B.pictures.map((p) => `<div class="cad-card"><img src="${p.src}" alt="${esc(p.name)}"/><div class="cad-card-info"><div class="cad-card-name">${p.name}</div></div></div>`).join("")}
        </div>
        <table class="bom-table">
          <thead><tr><th>元件</th><th>规格</th><th>数量</th><th>参考价</th><th>用在</th></tr></thead>
          <tbody>${B.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
        <div class="status-banner warn" style="margin-top:12px">${B.safety}</div>
      </div>`;
  }

  /* ------------------------------------------------------------------
   * Rendering
   * ------------------------------------------------------------------ */
  function renderNav() {
    const nav = document.getElementById("mission-nav");
    nav.innerHTML = Lab.missions
      .map((m) => {
        const isActive = Lab.state.activeTab === m.id;
        const isDone = Lab.state.completed[m.id];
        return `
          <button class="mission-tab ${isActive ? "active" : ""}" data-action="lab:tab" data-tab="${m.id}">
            <span class="tab-num">${m.ep}</span>
            <span>${m.label}</span>
            ${isDone ? `<span class="tab-check">✓</span>` : ""}
          </button>`;
      })
      .join("");
    const allDone = Lab.missions.every((m) => Lab.state.completed[m.id]);
    const btnTest = document.getElementById("btn-test");
    btnTest.textContent = Lab.state.quiz.post ? "查看前后对比" : allDone ? "做后测 ✓" : "前测 / 后测";
    document.getElementById("btn-sound").textContent = Audio.isMuted() ? "音效：关" : "音效：开";
  }

  function renderModal() {
    const bd = document.getElementById("lab-modal");
    const body = document.getElementById("lab-modal-window");
    const kind = Lab.state.modal;
    bd.classList.toggle("open", !!kind);
    if (!kind) {
      body.innerHTML = "";
      return;
    }
    body.innerHTML =
      kind === "pre" || kind === "post" ? renderQuizModal(kind) : kind === "result" ? renderResultModal() : renderBomModal();
  }

  function nextMissionBtn(m) {
    const idx = Lab.missions.indexOf(m);
    const next = Lab.missions[idx + 1];
    if (!next) {
      return Lab.state.completed[m.id]
        ? `<div class="control-row" style="justify-content:flex-end"><button class="btn btn-emerald" data-action="lab:open-test">第一幕完成 · 做后测看看变化 →</button></div>`
        : "";
    }
    return `<div class="control-row" style="justify-content:flex-end"><button class="btn ${Lab.state.completed[m.id] ? "btn-emerald" : "btn-ghost"}" data-action="lab:tab" data-tab="${next.id}">下一关：${next.ep} ${next.label} →</button></div>`;
  }

  Lab.render = function () {
    const m = Lab.byId[Lab.state.activeTab] || Lab.missions[0];
    const s = Lab.ms(m.id);
    if (Lab.active && Lab.active.unmount) Lab.active.unmount();
    Lab.active = m;
    // completion
    if (!Lab.state.completed[m.id] && m.isDone(s)) {
      Lab.state.completed[m.id] = true;
      Audio.playSuccess();
    }
    renderNav();
    const stage = document.getElementById("stage-panel");
    const guide = document.getElementById("guide-panel");
    stage.innerHTML = m.renderStage(s);
    guide.innerHTML = `
      <div class="panel-body">
        <div class="mission-badge">${m.ep} · ${m.badge}</div>
        <h2 class="mission-heading">${m.title}</h2>
        <p class="mission-story">${m.story}</p>
        ${m.renderGuide(s)}
        ${Lab.ui.recall(m.id)}
        ${nextMissionBtn(m)}
      </div>`;
    if (m.mount) m.mount(s);
    renderModal();
    save();
  };

  /** Light refresh used by sliders: re-check completion + nav/guide without restarting canvases. */
  Lab.refreshGuide = function () {
    const m = Lab.active;
    const s = Lab.ms(m.id);
    if (!Lab.state.completed[m.id] && m.isDone(s)) {
      Lab.state.completed[m.id] = true;
      Audio.playSuccess();
    }
    renderNav();
    const guide = document.getElementById("guide-panel");
    const scroll = guide.scrollTop;
    guide.innerHTML = `
      <div class="panel-body">
        <div class="mission-badge">${m.ep} · ${m.badge}</div>
        <h2 class="mission-heading">${m.title}</h2>
        <p class="mission-story">${m.story}</p>
        ${m.renderGuide(s)}
        ${Lab.ui.recall(m.id)}
        ${nextMissionBtn(m)}
      </div>`;
    guide.scrollTop = scroll;
    save();
  };

  /* ------------------------------------------------------------------
   * Events
   * ------------------------------------------------------------------ */
  function onCoreAction(a, el) {
    const st = Lab.state;
    if (a === "lab:tab") {
      st.activeTab = el.dataset.tab;
      Audio.playClick(true);
      Lab.render();
      root.scrollTo({ top: 0, behavior: "smooth" });
    } else if (a === "lab:hint") {
      st.hints[el.dataset.key] = (st.hints[el.dataset.key] || 0) + 1;
      Lab.render();
    } else if (a === "lab:poe-submit") {
      const inp = document.getElementById(`poe-${el.dataset.key}`);
      const v = inp ? parseFloat(String(inp.value).replace(",", ".")) : NaN;
      if (!isFinite(v)) {
        inp && inp.classList.add("shake");
        return;
      }
      st.poe[el.dataset.key] = { value: v, submitted: true, explained: false };
      Audio.playPlug();
      Lab.render();
    } else if (a === "lab:poe-choice") {
      st.poe[el.dataset.key] = { value: el.dataset.value, submitted: true, explained: false };
      Audio.playPlug();
      Lab.render();
    } else if (a === "lab:poe-explain") {
      if (st.poe[el.dataset.key]) st.poe[el.dataset.key].explained = true;
      Lab.render();
    } else if (a === "lab:recall") {
      const mid = el.dataset.mission;
      st.recall[mid] = st.recall[mid] || {};
      if (st.recall[mid][el.dataset.q] === undefined) {
        st.recall[mid][el.dataset.q] = Number(el.dataset.o);
        const q = root.LabQuiz.recall[mid][Number(el.dataset.q)];
        if (Number(el.dataset.o) === q.a) Audio.playSuccess();
        else Audio.playBuzzWarn();
      }
      Lab.refreshGuide();
    } else if (a === "lab:open-test") {
      if (st.quiz.post) st.modal = "result";
      else if (!st.quiz.pre && !st.quiz.preSkipped) st.modal = "pre";
      else st.modal = "post";
      st.quizDraft = {};
      renderModal();
    } else if (a === "lab:test-pick") {
      st.quizDraft = st.quizDraft || {};
      st.quizDraft[el.dataset.q] = Number(el.dataset.o);
      renderModal();
    } else if (a === "lab:test-submit") {
      const kind = el.dataset.kind;
      st.quiz[kind] = Object.assign({}, st.quizDraft);
      st.quizDraft = {};
      st.modal = kind === "post" ? "result" : null;
      save();
      renderNav();
      renderModal();
    } else if (a === "lab:test-skip") {
      st.quiz.preSkipped = true;
      st.modal = null;
      save();
      renderModal();
    } else if (a === "lab:open-bom") {
      st.modal = "bom";
      renderModal();
    } else if (a === "lab:close-modal") {
      st.modal = null;
      renderModal();
    } else if (a === "lab:toggle-sound") {
      Audio.toggleMute();
      renderNav();
    } else if (a === "lab:copy-share") {
      const txt = document.getElementById("share-text").textContent;
      try {
        root.navigator.clipboard.writeText(txt);
        el.textContent = "已复制 ✓";
      } catch (e) {
        el.textContent = "请手动复制上面的文字";
      }
    } else if (a === "lab:reset") {
      if (root.confirm("清空本机保存的全部进度？")) {
        Lab.state = defaultState();
        save();
        Lab.render();
      }
    }
  }

  function wire() {
    document.addEventListener("click", (ev) => {
      const el = ev.target.closest("[data-action]");
      if (!el || el.disabled) return;
      const a = el.dataset.action;
      if (a.startsWith("lab:")) {
        onCoreAction(a, el);
        return;
      }
      const m = Lab.active;
      if (m && m.onAction) {
        const res = m.onAction(a, el, Lab.ms(m.id));
        if (res !== false) Lab.render();
      }
    });
    document.addEventListener("input", (ev) => {
      const m = Lab.active;
      if (m && m.onInput) m.onInput(ev.target, Lab.ms(m.id));
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && ev.target.classList && ev.target.classList.contains("poe-number")) {
        const key = ev.target.id.replace(/^poe-/, "");
        const btn = document.querySelector(`[data-action="lab:poe-submit"][data-key="${key}"]`);
        if (btn) btn.click();
      }
      if (ev.key === "Escape" && Lab.state.modal) {
        Lab.state.modal = null;
        renderModal();
      }
    });
    document.getElementById("lab-modal").addEventListener("click", (ev) => {
      if (ev.target.id === "lab-modal") {
        Lab.state.modal = null;
        renderModal();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    Lab.state = load();
    wire();
    const first = !Lab.state.quiz.pre && !Lab.state.quiz.preSkipped && Object.keys(Lab.state.completed).length === 0;
    if (first) {
      Lab.state.modal = "pre";
      Lab.state.quizDraft = {};
    }
    Lab.render();
  });

  root.Lab = Lab;
})(window);
