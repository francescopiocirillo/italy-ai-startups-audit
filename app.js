(() => {
  "use strict";

  const PAGE_SIZE = 50;

  const BUCKET_META = {
    readable: { label: "Readable", cls: "pill-readable", order: 0 },
    unverifiable: { label: "Unverifiable", cls: "pill-unverifiable", order: 1 },
    dead_parked_empty: { label: "Dead / Parked", cls: "pill-dead", order: 2 },
    no_url: { label: "No website", cls: "pill-nourl", order: 3 },
  };

  const SUB_LABELS = {
    static_html: "Static HTML",
    js_rendered: "JS-rendered",
    rendered_on_retry: "Browser retry",
    blank_or_placeholder: "Blank / placeholder",
    social_or_registry_only: "Social / registry only",
    domain_not_resolving: "DNS not resolving",
    parked_placeholder: "Parked / placeholder",
    empty_after_render: "Empty after JS",
    connection_failed: "Connection failed",
    ssl_error: "TLS/SSL error",
    http_403: "HTTP 403",
    http_404: "HTTP 404",
    http_401: "HTTP 401",
    http_429: "HTTP 429",
    http_500: "HTTP 500",
    http_502: "HTTP 502",
    http_503: "HTTP 503",
    waf_challenge: "WAF / bot check",
    robots_disallowed: "robots.txt",
    login_wall: "Login wall",
    timeout: "Timeout",
  };

  const state = {
    meta: null,
    dict: null,
    records: [],
    filtered: [],
    page: 1,
    sortKey: "ai",
    sortDir: "desc",
    filters: {
      search: "",
      region: "",
      ateco: "",
      year: "",
      ai: "",
      patent: "",
    },
  };

  const dom = {
    fSearch: document.getElementById("f-search"),
    fRegion: document.getElementById("f-region"),
    fAteco: document.getElementById("f-ateco"),
    fYear: document.getElementById("f-year"),
    fAi: document.getElementById("f-ai"),
    fPatent: document.getElementById("f-patent"),
    resetBtn: document.getElementById("reset-btn"),
    exportBtn: document.getElementById("export-btn"),
    resultsSummary: document.getElementById("results-summary"),
    activeChips: document.getElementById("active-chips"),
    tableBody: document.getElementById("table-body"),
    pageInfo: document.getElementById("page-info"),
    pgFirst: document.getElementById("pg-first"),
    pgPrev: document.getElementById("pg-prev"),
    pgNext: document.getElementById("pg-next"),
    pgLast: document.getElementById("pg-last"),
    cohortChart: document.getElementById("cohort-chart"),
    regionChart: document.getElementById("region-chart"),
  };

  const fmtInt = (n) => Number(n).toLocaleString("en-US");
  const fmtPct = (num, den) => (den > 0 ? ((100 * num) / den).toFixed(1) + "%" : "0.0%");

  function escHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function displayHost(url) {
    if (!url) return "";
    return url.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  }

  function shortAteco(label) {
    const m = /^([A-Z]\s\d+)\s+(.*)$/.exec(label);
    if (!m) return label;
    const code = m[1];
    const rest = m[2].charAt(0) + m[2].slice(1).toLowerCase();
    return code + " - " + rest;
  }

  function subStatusLabel(code) {
    if (SUB_LABELS[code]) return SUB_LABELS[code];
    return String(code || "").replace(/_/g, " ");
  }

  function aiRank(rec) {
    return (rec.defC ? 8 : 0) + (rec.defB ? 4 : 0) + (rec.genai ? 2 : 0) + (rec.defA ? 1 : 0);
  }

  function unpackData(payload) {
    state.meta = payload.meta;
    state.dict = payload.dict;
    const { regions, ateco, buckets, sub_statuses } = payload.dict;

    state.records = payload.rows.map((r) => {
      const flags = r[10];
      const reg = regions[r[1]];
      const atecoDiv = ateco[r[5]];
      const bucket = buckets[r[8]];
      const subStatus = sub_statuses[r[9]];
      const url = r[7];
      const host = displayHost(url);
      return {
        name: r[0],
        region: reg,
        pv: r[2],
        comune: r[3],
        atecoCode: r[4],
        atecoDiv,
        year: r[6],
        url,
        host,
        bucket,
        subStatus,
        readable: (flags & 32) !== 0,
        browserRendered: (flags & 64) !== 0,
        defA: (flags & 1) !== 0,
        defB: (flags & 2) !== 0,
        defC: (flags & 4) !== 0,
        genai: (flags & 8) !== 0,
        patent: (flags & 16) !== 0,
        searchText: (
          r[0] + " " + r[3] + " " + r[2] + " " + reg + " " + r[4] + " " + atecoDiv + " " + host + " " + subStatus
        ).toLowerCase(),
      };
    });
  }

  function populateFilterOptions() {
    const regionCounts = new Map();
    const atecoCounts = new Map();
    const yearCounts = new Map();

    for (const r of state.records) {
      regionCounts.set(r.region, (regionCounts.get(r.region) || 0) + 1);
      atecoCounts.set(r.atecoDiv, (atecoCounts.get(r.atecoDiv) || 0) + 1);
      if (r.year) yearCounts.set(r.year, (yearCounts.get(r.year) || 0) + 1);
    }

    for (const reg of state.dict.regions) {
      const opt = document.createElement("option");
      opt.value = reg;
      opt.textContent = reg + " (" + fmtInt(regionCounts.get(reg) || 0) + ")";
      dom.fRegion.appendChild(opt);
    }

    for (const div of state.dict.ateco) {
      const opt = document.createElement("option");
      opt.value = div;
      const label = shortAteco(div);
      const clipped = label.length > 52 ? label.slice(0, 49) + "..." : label;
      opt.textContent = clipped + " (" + fmtInt(atecoCounts.get(div) || 0) + ")";
      dom.fAteco.appendChild(opt);
    }

    const years = Array.from(yearCounts.keys()).sort((a, b) => b - a);
    for (const y of years) {
      const opt = document.createElement("option");
      opt.value = String(y);
      opt.textContent = y + " (" + fmtInt(yearCounts.get(y)) + ")";
      dom.fYear.appendChild(opt);
    }
  }

  function renderCohortChart() {
    const data = state.meta.cohorts;
    const W = 560;
    const H = 260;
    const pad = { top: 20, right: 34, bottom: 34, left: 42 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;
    const maxY = 60;

    const x = (i) => pad.left + (i / (data.length - 1)) * iw;
    const y = (v) => pad.top + ih - (v / maxY) * ih;

    const linePath = (key) =>
      data.map((d, i) => (i === 0 ? "M" : "L") + x(i).toFixed(1) + "," + y(d[key]).toFixed(1)).join(" ");

    const yTicks = [0, 15, 30, 45, 60];
    const gridLines = yTicks
      .map((t) => {
        const yy = y(t).toFixed(1);
        return (
          '<line x1="' + pad.left + '" y1="' + yy + '" x2="' + (W - pad.right) + '" y2="' + yy + '" stroke="#e2e8f0" stroke-width="1"/>' +
          '<text x="' + (pad.left - 8) + '" y="' + (Number(yy) + 4) + '" text-anchor="end" font-size="11" fill="#64748b">' + t + '%</text>'
        );
      })
      .join("");

    const xLabels = data
      .map((d, i) => {
        const active = state.filters.year === String(d.year);
        return (
          '<text x="' + x(i).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11" ' +
          'font-weight="' + (active ? "700" : "500") + '" fill="' + (active ? "#1d4ed8" : "#475569") + '">' +
          d.year + "</text>"
        );
      })
      .join("");

    const labelYears = new Set([2019, 2022, 2024, 2025, 2026]);
    const points = data
      .map((d, i) => {
        const cx = x(i).toFixed(1);
        const yb = y(d.def_b_pct).toFixed(1);
        const yc = y(d.def_c_pct).toFixed(1);
        const isSel = state.filters.year === String(d.year);
        const showLbl = labelYears.has(d.year) || isSel;
        return (
          '<g class="cohort-hit" data-year="' + d.year + '">' +
          '<rect x="' + (x(i) - 24).toFixed(1) + '" y="' + pad.top + '" width="48" height="' + ih + '" fill="transparent"/>' +
          (isSel ? '<line x1="' + cx + '" y1="' + pad.top + '" x2="' + cx + '" y2="' + (pad.top + ih) + '" stroke="#93c5fd" stroke-width="1.5" stroke-dasharray="3,3"/>' : "") +
          '<circle cx="' + cx + '" cy="' + yb + '" r="' + (isSel ? 5.5 : 4) + '" fill="#1d4ed8" stroke="#ffffff" stroke-width="1.5"/>' +
          '<circle cx="' + cx + '" cy="' + yc + '" r="' + (isSel ? 5.5 : 4) + '" fill="#0f766e" stroke="#ffffff" stroke-width="1.5"/>' +
          (showLbl
            ? '<text x="' + cx + '" y="' + (Number(yb) - 9) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="#1d4ed8">' + d.def_b_pct.toFixed(1) + '%</text>' +
              '<text x="' + cx + '" y="' + (Number(yc) + 15) + '" text-anchor="middle" font-size="10" font-weight="600" fill="#0f766e">' + d.def_c_pct.toFixed(1) + '%</text>'
            : "") +
          "</g>"
        );
      })
      .join("");

    dom.cohortChart.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="AI mention share by registration cohort 2019 to 2026">' +
      gridLines +
      '<path d="' + linePath("def_b_pct") + '" fill="none" stroke="#1d4ed8" stroke-width="2.4"/>' +
      '<path d="' + linePath("def_c_pct") + '" fill="none" stroke="#0f766e" stroke-width="2.2"/>' +
      xLabels +
      points +
      '</svg><div class="chart-tooltip" id="cohort-tip"></div>';

    const tip = dom.cohortChart.querySelector("#cohort-tip");
    dom.cohortChart.querySelectorAll(".cohort-hit").forEach((el) => {
      const yr = Number(el.dataset.year);
      const d = data.find((c) => c.year === yr);
      el.addEventListener("mouseenter", (e) => {
        tip.innerHTML =
          "<strong>" + d.year + " cohort</strong> (" + fmtInt(d.readable) + " readable)<br>" +
          "Def B: " + fmtInt(d.def_b) + " (" + d.def_b_pct.toFixed(1) + "%)<br>" +
          "Def C: " + fmtInt(d.def_c) + " (" + d.def_c_pct.toFixed(1) + "%)";
        tip.style.opacity = "1";
        positionTip(e, dom.cohortChart, tip);
      });
      el.addEventListener("mousemove", (e) => positionTip(e, dom.cohortChart, tip));
      el.addEventListener("mouseleave", () => {
        tip.style.opacity = "0";
      });
      el.addEventListener("click", () => {
        const next = state.filters.year === String(yr) ? "" : String(yr);
        state.filters.year = next;
        dom.fYear.value = next;
        applyFilters();
      });
    });
  }

  function renderRegionChart() {
    const top10 = state.meta.regions.slice(0, 10);
    const W = 520;
    const rowH = 24;
    const pad = { top: 6, right: 112, bottom: 10, left: 132 };
    const H = pad.top + pad.bottom + top10.length * rowH;
    const barW = W - pad.left - pad.right;
    const maxVal = top10[0].def_b;

    const rowsSvg = top10
      .map((d, i) => {
        const yy = pad.top + i * rowH;
        const w = Math.max(2, (d.def_b / maxVal) * barW);
        const active = state.filters.region === d.region;
        const shortReg = d.region.length > 17 ? d.region.slice(0, 16) + "." : d.region;
        return (
          '<g class="chart-bar-row' + (active ? " is-active" : "") + '" data-region="' + escHtml(d.region) + '">' +
          '<rect class="bar-bg" x="0" y="' + yy + '" width="' + W + '" height="' + (rowH - 2) + '" rx="3" fill="transparent"/>' +
          '<text x="' + (pad.left - 8) + '" y="' + (yy + 15) + '" text-anchor="end" font-size="11" font-weight="' + (active ? "700" : "500") + '" fill="' + (active ? "#1d4ed8" : "#0f172a") + '">' + escHtml(shortReg) + "</text>" +
          '<rect class="bar-fill" x="' + pad.left + '" y="' + (yy + 4) + '" width="' + w.toFixed(1) + '" height="14" rx="2" fill="' + (active ? "#0f766e" : "#1d4ed8") + '"/>' +
          '<text x="' + (pad.left + w + 6).toFixed(1) + '" y="' + (yy + 15) + '" font-size="11" font-weight="600" fill="#0f172a">' + fmtInt(d.def_b) + '</text>' +
          '<text x="' + (W - 4) + '" y="' + (yy + 15) + '" text-anchor="end" font-size="10.5" fill="#64748b">' + d.def_b_pct.toFixed(1) + '%</text>' +
          "</g>"
        );
      })
      .join("");

    dom.regionChart.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Top 10 Italian regions by Def B AI startups">' +
      rowsSvg +
      "</svg>";

    dom.regionChart.querySelectorAll(".chart-bar-row").forEach((el) => {
      el.addEventListener("click", () => {
        const reg = el.dataset.region;
        const next = state.filters.region === reg ? "" : reg;
        state.filters.region = next;
        dom.fRegion.value = next;
        applyFilters();
      });
    });
  }

  function positionTip(e, container, tip) {
    const rect = container.getBoundingClientRect();
    let left = e.clientX - rect.left + 12;
    let top = e.clientY - rect.top - 48;
    if (left + 180 > rect.width) left = rect.width - 185;
    if (top < 0) top = e.clientY - rect.top + 12;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }

  function applyFilters() {
    const q = state.filters.search.trim().toLowerCase();
    const reg = state.filters.region;
    const ateco = state.filters.ateco;
    const yr = state.filters.year ? Number(state.filters.year) : 0;
    const ai = state.filters.ai;
    const pat = state.filters.patent;

    state.filtered = state.records.filter((r) => {
      if (reg && r.region !== reg) return false;
      if (ateco && r.atecoDiv !== ateco) return false;
      if (yr && r.year !== yr) return false;
      if (pat === "yes" && !r.patent) return false;
      if (pat === "no" && r.patent) return false;
      if (ai) {
        if (ai === "def_a" && !r.defA) return false;
        if (ai === "def_b" && !r.defB) return false;
        if (ai === "def_c" && !r.defC) return false;
        if (ai === "def_a_or_b" && !(r.defA || r.defB)) return false;
        if (ai === "genai" && !r.genai) return false;
        if (ai === "readable" && !r.readable) return false;
        if (ai === "readable_static" && !(r.readable && !r.browserRendered)) return false;
        if (ai === "readable_browser" && !(r.readable && r.browserRendered)) return false;
        if (ai === "readable_no_ai" && (!r.readable || r.defB)) return false;
        if (ai === "no_url" && r.bucket !== "no_url") return false;
        if (ai === "dead_parked_empty" && r.bucket !== "dead_parked_empty") return false;
        if (ai === "unverifiable" && r.bucket !== "unverifiable") return false;
      }
      if (q && !r.searchText.includes(q)) return false;
      return true;
    });

    sortFiltered();
    state.page = 1;
    renderCohortChart();
    renderRegionChart();
    renderChips();
    renderTable();
  }

  function sortFiltered() {
    const key = state.sortKey;
    const dir = state.sortDir === "asc" ? 1 : -1;

    state.filtered.sort((a, b) => {
      let cmp = 0;
      switch (key) {
        case "name":
          cmp = a.name.localeCompare(b.name, "it");
          break;
        case "region":
          cmp = a.region.localeCompare(b.region, "it") || a.pv.localeCompare(b.pv, "it");
          break;
        case "ateco":
          cmp = a.atecoCode.localeCompare(b.atecoCode);
          break;
        case "year":
          cmp = a.year - b.year;
          break;
        case "status": {
          const oa = (BUCKET_META[a.bucket] || { order: 9 }).order;
          const ob = (BUCKET_META[b.bucket] || { order: 9 }).order;
          cmp = oa - ob || a.subStatus.localeCompare(b.subStatus);
          break;
        }
        case "ai":
          cmp = aiRank(a) - aiRank(b);
          break;
        case "patent":
          cmp = (a.patent ? 1 : 0) - (b.patent ? 1 : 0);
          break;
      }
      if (cmp !== 0) return cmp * dir;
      return a.name.localeCompare(b.name, "it");
    });

    document.querySelectorAll("thead th.sortable").forEach((th) => {
      const ind = th.querySelector(".sort-ind");
      if (th.dataset.sort === key) {
        th.setAttribute("aria-sort", state.sortDir === "asc" ? "ascending" : "descending");
        ind.textContent = state.sortDir === "asc" ? "▲" : "▼";
      } else {
        th.removeAttribute("aria-sort");
        ind.textContent = "";
      }
    });
  }

  function renderChips() {
    const chips = [];
    if (state.filters.search.trim()) chips.push(["search", "Query: " + state.filters.search.trim()]);
    if (state.filters.region) chips.push(["region", state.filters.region]);
    if (state.filters.ateco) chips.push(["ateco", state.filters.ateco.split(" ").slice(0, 2).join(" ")]);
    if (state.filters.year) chips.push(["year", "Cohort " + state.filters.year]);
    if (state.filters.ai) chips.push(["ai", dom.fAi.options[dom.fAi.selectedIndex].text.split(" (")[0]]);
    if (state.filters.patent) chips.push(["patent", state.filters.patent === "yes" ? "With patent" : "No patent"]);

    dom.activeChips.innerHTML = chips
      .map(
        ([k, label]) =>
          '<span class="chip">' +
          escHtml(label) +
          ' <button type="button" data-clear="' + k + '" aria-label="Remove filter">&times;</button></span>'
      )
      .join("");

    dom.activeChips.querySelectorAll("button[data-clear]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.clear;
        state.filters[k] = "";
        if (k === "search") dom.fSearch.value = "";
        if (k === "region") dom.fRegion.value = "";
        if (k === "ateco") dom.fAteco.value = "";
        if (k === "year") dom.fYear.value = "";
        if (k === "ai") dom.fAi.value = "";
        if (k === "patent") dom.fPatent.value = "";
        applyFilters();
      });
    });
  }

  function renderTable() {
    const total = state.filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;

    const start = (state.page - 1) * PAGE_SIZE;
    const end = Math.min(total, start + PAGE_SIZE);
    const slice = state.filtered.slice(start, end);

    let readableCnt = 0;
    let defBCnt = 0;
    for (const r of state.filtered) {
      if (r.readable) readableCnt++;
      if (r.defB) defBCnt++;
    }

    dom.resultsSummary.innerHTML =
      "<strong>" + fmtInt(total) + "</strong> matching startups &middot; " +
      fmtInt(readableCnt) + " readable homepages &middot; " +
      fmtInt(defBCnt) + " Def B (" + fmtPct(defBCnt, readableCnt) + " of readable)";

    if (slice.length === 0) {
      dom.tableBody.innerHTML =
        '<tr><td colspan="7" class="empty-cell">No startups match the current filters.</td></tr>';
    } else {
      dom.tableBody.innerHTML = slice
        .map((r) => {
          const siteHtml = r.url
            ? '<a class="site-link" href="' + escHtml(r.url) + '" target="_blank" rel="noopener noreferrer">' + escHtml(r.host) + "</a><br>"
            : "";
          const bMeta = BUCKET_META[r.bucket] || { label: r.bucket, cls: "pill-dead" };
          const subLbl = subStatusLabel(r.subStatus);

          const badges = [];
          if (r.defA) badges.push('<span class="pill badge-a">Def A</span>');
          if (r.defB) badges.push('<span class="pill badge-b">Def B</span>');
          if (r.defC) badges.push('<span class="pill badge-c">Def C</span>');
          if (r.genai) badges.push('<span class="pill badge-genai">GenAI</span>');
          const aiHtml = badges.length
            ? '<div class="badges">' + badges.join("") + "</div>"
            : '<span class="badge-none">None</span>';

          return (
            "<tr>" +
            '<td><div class="co-name">' + escHtml(r.name) + "</div></td>" +
            '<td><div class="loc-main">' + escHtml(r.comune) + (r.pv ? " (" + escHtml(r.pv) + ")" : "") + '</div><div class="loc-sub">' + escHtml(r.region) + "</div></td>" +
            '<td><div class="ateco-code">' + escHtml(r.atecoCode || "-") + '</div><div class="ateco-label" title="' + escHtml(r.atecoDiv) + '">' + escHtml(shortAteco(r.atecoDiv)) + "</div></td>" +
            '<td class="num">' + (r.year || "-") + "</td>" +
            "<td>" + siteHtml + '<span class="pill ' + bMeta.cls + '">' + escHtml(bMeta.label) + '</span><span class="sub-note">' + escHtml(subLbl) + "</span></td>" +
            "<td>" + aiHtml + "</td>" +
            "<td>" + (r.patent ? "Yes" : "No") + "</td>" +
            "</tr>"
          );
        })
        .join("");
    }

    dom.pageInfo.textContent =
      total > 0
        ? "Showing " + fmtInt(start + 1) + " to " + fmtInt(end) + " of " + fmtInt(total) + " (Page " + state.page + " of " + fmtInt(totalPages) + ")"
        : "0 results";

    dom.pgFirst.disabled = state.page <= 1;
    dom.pgPrev.disabled = state.page <= 1;
    dom.pgNext.disabled = state.page >= totalPages;
    dom.pgLast.disabled = state.page >= totalPages;
  }

  function csvCell(val) {
    const s = String(val == null ? "" : val);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportFilteredCsv() {
    const header = [
      "company_name",
      "region",
      "province",
      "comune",
      "ateco_2025",
      "ateco_division",
      "cohort_year",
      "website_url",
      "status_bucket",
      "sub_status",
      "readable",
      "def_a",
      "def_b",
      "def_c",
      "def_a_or_b",
      "genai_llm",
      "patent_or_reg_software",
    ];

    const lines = [header.join(",")];
    for (const r of state.filtered) {
      lines.push(
        [
          r.name,
          r.region,
          r.pv,
          r.comune,
          r.atecoCode,
          r.atecoDiv,
          r.year || "",
          r.url,
          r.bucket,
          r.subStatus,
          r.readable ? "true" : "false",
          r.defA ? "true" : "false",
          r.defB ? "true" : "false",
          r.defC ? "true" : "false",
          r.defA || r.defB ? "true" : "false",
          r.genai ? "true" : "false",
          r.patent ? "true" : "false",
        ]
          .map(csvCell)
          .join(",")
      );
    }

    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "italy-ai-startups-v2-filtered.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    let searchTimer = null;
    dom.fSearch.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.filters.search = dom.fSearch.value;
        applyFilters();
      }, 120);
    });

    dom.fRegion.addEventListener("change", () => {
      state.filters.region = dom.fRegion.value;
      applyFilters();
    });
    dom.fAteco.addEventListener("change", () => {
      state.filters.ateco = dom.fAteco.value;
      applyFilters();
    });
    dom.fYear.addEventListener("change", () => {
      state.filters.year = dom.fYear.value;
      applyFilters();
    });
    dom.fAi.addEventListener("change", () => {
      state.filters.ai = dom.fAi.value;
      applyFilters();
    });
    dom.fPatent.addEventListener("change", () => {
      state.filters.patent = dom.fPatent.value;
      applyFilters();
    });

    dom.resetBtn.addEventListener("click", () => {
      state.filters = { search: "", region: "", ateco: "", year: "", ai: "", patent: "" };
      dom.fSearch.value = "";
      dom.fRegion.value = "";
      dom.fAteco.value = "";
      dom.fYear.value = "";
      dom.fAi.value = "";
      dom.fPatent.value = "";
      applyFilters();
    });

    dom.exportBtn.addEventListener("click", exportFilteredCsv);

    document.querySelectorAll("thead th.sortable").forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.dataset.sort;
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        } else {
          state.sortKey = key;
          state.sortDir = key === "name" || key === "region" || key === "ateco" ? "asc" : "desc";
        }
        sortFiltered();
        state.page = 1;
        renderTable();
      });
    });

    dom.pgFirst.addEventListener("click", () => {
      state.page = 1;
      renderTable();
    });
    dom.pgPrev.addEventListener("click", () => {
      if (state.page > 1) {
        state.page--;
        renderTable();
      }
    });
    dom.pgNext.addEventListener("click", () => {
      const totalPages = Math.max(1, Math.ceil(state.filtered.length / PAGE_SIZE));
      if (state.page < totalPages) {
        state.page++;
        renderTable();
      }
    });
    dom.pgLast.addEventListener("click", () => {
      state.page = Math.max(1, Math.ceil(state.filtered.length / PAGE_SIZE));
      renderTable();
    });
  }

  async function init() {
    try {
      const res = await fetch("./data/startups.json");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const payload = await res.json();
      unpackData(payload);
      populateFilterOptions();
      bindEvents();
      applyFilters();
    } catch (err) {
      dom.resultsSummary.textContent = "Failed to load dataset.";
      dom.tableBody.innerHTML =
        '<tr><td colspan="7" class="empty-cell">Could not load data/startups.json (' + escHtml(err.message) + ").</td></tr>";
    }
  }

  init();
})();
