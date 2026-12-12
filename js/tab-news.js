(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};
  const U = window.PortalApp.Utils;
  const ST = window.PortalApp.State;
  const Storage = window.PortalApp.Storage;
  const Catalog = window.PortalApp.SubjectCatalog;

  const FEED_URL = "./data/ufrrj-news.json";
  const FEED_CACHE_KEY = "portal_faculdade_ufrrj_news_cache_v1";

  const OFFICIAL_SHORTCUTS = [
    {
      label: "SIGAA UFRRJ",
      desc: "Matrículas, notas e histórico",
      url: "https://sigaa.ufrrj.br/sigaa/verTelaLogin.do"
    },
    {
      label: "Portal SBA / PROAES",
      desc: "Auxílios e assistência estudantil",
      url: "https://portal.ufrrj.br/pro-reitoria-de-acoes-afirmativas-e-assuntos-estudantis/"
    },
    {
      label: "PROPPG Editais",
      desc: "PIBIC, PIBITI, PICV e pesquisa",
      url: "https://portal.ufrrj.br/pro-reitoria-de-pesquisa-e-pos-graduacao/editais/"
    },
    {
      label: "Instituto de Zootecnia (IZ)",
      desc: "Notícias, DPA e editais do IZ",
      url: "https://institutos.ufrrj.br/iz/"
    },
    {
      label: "Todos Editais UFRRJ",
      desc: "Agregador oficial de editais",
      url: "https://portal.ufrrj.br/todos-editais/"
    },
    {
      label: "Cardápio do RU (@ru.ufrrj)",
      desc: "Cardápio diário e avisos do Bandeijão",
      url: "https://www.instagram.com/ru.ufrrj/"
    }
  ];

  const SOURCE_FILTERS = [
    { id: "all", label: "Todas" },
    { id: "PROPPG", label: "PROPPG" },
    { id: "PROAES", label: "PROAES" },
    { id: "PROEXT", label: "PROEXT" },
    { id: "PROGRAD", label: "PROGRAD" },
    { id: "Zootecnia (IZ)", label: "Zootecnia (IZ)" },
    { id: "UFRRJ", label: "UFRRJ" }
  ];

  const TAG_FILTERS = [
    { id: "all", label: "Todas", tone: "neutral" },
    { id: "IC / PIBIC / PIBITI / PICV", label: "IC / PIBIC / PIBITI / PICV", tone: "ic" },
    { id: "Auxílios (PROAES)", label: "Auxílios (PROAES)", tone: "proaes" },
    { id: "Extensão (BIEXT)", label: "Extensão (BIEXT)", tone: "biext" },
    { id: "Monitoria", label: "Monitoria", tone: "monitoria" },
    { id: "Zootecnia", label: "Zootecnia", tone: "zootecnia" },
    { id: "Editais", label: "Editais", tone: "editais" },
    { id: "Geral", label: "Geral", tone: "neutral" }
  ];

  const feedStore = {
    status: "idle", // "idle" | "loading" | "ready" | "error"
    items: [],
    meta: null,
    errorMessage: "",
    fromCache: false,
    inFlightPromise: null
  };

  function isSafeHttpUrl(rawUrl) {
    if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
    try {
      const parsed = new URL(rawUrl.trim());
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (err) {
      return false;
    }
  }

  function normalizeText(str) {
    if (Catalog && typeof Catalog.normalizeText === "function") {
      return Catalog.normalizeText(str);
    }
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function ensureNewsPrefs() {
    if (!ST.state.newsPrefs || typeof ST.state.newsPrefs !== "object") {
      ST.state.newsPrefs = Storage.createDefaultNewsPrefsState();
    }
    if (!Array.isArray(ST.state.newsPrefs.savedIds)) ST.state.newsPrefs.savedIds = [];
    if (!Array.isArray(ST.state.newsPrefs.readIds)) ST.state.newsPrefs.readIds = [];
    return ST.state.newsPrefs;
  }

  function sanitizeFeedPayload(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.items)) {
      return null;
    }

    const cleanItems = [];
    const seenIds = new Set();

    for (let i = 0; i < raw.items.length; i++) {
      const it = raw.items[i];
      if (!it || typeof it !== "object") continue;
      const url = typeof it.url === "string" ? it.url.trim() : "";
      const title = typeof it.title === "string" ? it.title.trim() : "";
      if (!title || !isSafeHttpUrl(url)) continue;

      const id = typeof it.id === "string" && it.id.trim() ? it.id.trim() : ("news_" + i);
      if (seenIds.has(id)) continue;
      seenIds.add(id);

      const source = typeof it.source === "string" && it.source.trim() ? it.source.trim() : "UFRRJ";
      const sources = Array.isArray(it.sources) && it.sources.length
        ? it.sources.map(s => String(s || "").trim()).filter(Boolean)
        : [source];
      const tags = Array.isArray(it.tags) && it.tags.length
        ? it.tags.map(t => String(t || "").trim()).filter(Boolean)
        : ["Geral"];

      cleanItems.push({
        id,
        title,
        summary: typeof it.summary === "string" ? it.summary.trim() : "",
        url,
        publishedAt: typeof it.publishedAt === "string" ? it.publishedAt.trim() : "",
        status: typeof it.status === "string" ? it.status.trim() : "",
        deadline: typeof it.deadline === "string" ? it.deadline.trim() : "",
        source,
        sources,
        tags,
        _normSearch: normalizeText(title + " " + (it.summary || "") + " " + source + " " + tags.join(" "))
      });
    }

    const rawMeta = raw.meta && typeof raw.meta === "object" ? raw.meta : {};
    const rawSources = Array.isArray(rawMeta.sources) ? rawMeta.sources : [];
    const cleanSources = rawSources.map(s => ({
      id: String((s && s.id) || ""),
      name: String((s && s.name) || ""),
      label: String((s && s.label) || (s && s.name) || ""),
      status: String((s && s.status) || "unknown"),
      count: Number(s && s.count) || 0,
      error: s && s.error ? String(s.error) : null
    }));

    return {
      meta: {
        generatedAt: typeof rawMeta.generatedAt === "string" ? rawMeta.generatedAt : "",
        generatedAtUtc: typeof rawMeta.generatedAtUtc === "string" ? rawMeta.generatedAtUtc : "",
        totalItems: cleanItems.length,
        sources: cleanSources
      },
      items: cleanItems
    };
  }

  function saveFeedCache(rawPayload) {
    try {
      localStorage.setItem(FEED_CACHE_KEY, JSON.stringify(rawPayload));
    } catch (err) {
      // Ignora erro de quota do cache local
    }
  }

  function readFeedCache() {
    try {
      const raw = localStorage.getItem(FEED_CACHE_KEY);
      if (!raw) return null;
      return sanitizeFeedPayload(JSON.parse(raw));
    } catch (err) {
      return null;
    }
  }

  function refreshAppAfterFeedChange() {
    if (!window.PortalApp) return;
    if (typeof window.PortalApp.updateNewsBadge === "function") {
      window.PortalApp.updateNewsBadge();
    } else if (typeof window.PortalApp.renderTopbar === "function") {
      window.PortalApp.renderTopbar();
    }
    if (ST.state.activeTab === "news" && typeof window.PortalApp.renderActiveTab === "function") {
      window.PortalApp.renderActiveTab();
    }
  }

  function getFeedSavedTimestampLabel(meta) {
    if (!meta) return "";
    const ts = meta.generatedAt || meta.generatedAtUtc;
    if (!ts) return "";
    return U.formatTimestampBr(ts, true) || "";
  }

  function buildOfflineFeedMessage(meta) {
    const savedAt = getFeedSavedTimestampLabel(meta);
    return savedAt
      ? ("Sem internet — exibindo último feed salvo em " + savedAt + ".")
      : "Sem internet — exibindo último feed salvo.";
  }

  function isBrowserOffline() {
    return typeof navigator !== "undefined" && navigator.onLine === false;
  }

  async function loadFeed(opts) {
    const options = opts || {};
    const force = Boolean(options.force);
    const showToastOnDone = Boolean(options.showToast);

    if (!force && feedStore.status === "ready" && feedStore.items.length > 0) {
      return true;
    }
    if (feedStore.inFlightPromise) {
      return feedStore.inFlightPromise;
    }

    const offlineNow = isBrowserOffline();

    // Quando offline e o usuário clica em "Recarregar feed", preserva a lista já carregada (ou o cache local) sem apagar a tela
    if (offlineNow && force) {
      if (feedStore.items.length > 0) {
        const offlineMsg = buildOfflineFeedMessage(feedStore.meta);
        feedStore.status = "ready";
        feedStore.fromCache = true;
        feedStore.errorMessage = offlineMsg;
        refreshAppAfterFeedChange();
        if (showToastOnDone) {
          U.showToast(offlineMsg, "info");
        }
        return false;
      }
      const cachedLocal = readFeedCache();
      if (cachedLocal && cachedLocal.items.length > 0) {
        const offlineMsg = buildOfflineFeedMessage(cachedLocal.meta);
        feedStore.items = cachedLocal.items;
        feedStore.meta = cachedLocal.meta;
        feedStore.status = "ready";
        feedStore.fromCache = true;
        feedStore.errorMessage = offlineMsg;
        refreshAppAfterFeedChange();
        if (showToastOnDone) {
          U.showToast(offlineMsg, "info");
        }
        return false;
      }
    }

    const hadExistingItems = feedStore.items.length > 0;
    if (!hadExistingItems) {
      feedStore.status = "loading";
    }
    feedStore.errorMessage = "";
    if (ST.state.activeTab === "news") {
      refreshAppAfterFeedChange();
    }

    const fetchUrl = force ? (FEED_URL + "?t=" + Date.now()) : FEED_URL;

    feedStore.inFlightPromise = (async () => {
      try {
        const res = await fetch(fetchUrl, {
          cache: force ? "no-store" : "no-cache"
        });
        if (!res.ok) {
          throw new Error("HTTP " + res.status);
        }
        const fromSwOfflineCache = Boolean(
          res.headers && res.headers.get("X-Portal-Cache") === "offline-fallback"
        );
        const rawJson = await res.json();
        const sanitized = sanitizeFeedPayload(rawJson);
        if (!sanitized) {
          throw new Error("Formato de feed inválido.");
        }

        const isOfflineFallback = fromSwOfflineCache || isBrowserOffline();
        feedStore.items = sanitized.items;
        feedStore.meta = sanitized.meta;
        feedStore.status = "ready";
        feedStore.fromCache = isOfflineFallback;
        feedStore.errorMessage = isOfflineFallback ? buildOfflineFeedMessage(sanitized.meta) : "";
        saveFeedCache(rawJson);
        refreshAppAfterFeedChange();

        if (showToastOnDone) {
          if (isOfflineFallback) {
            U.showToast(feedStore.errorMessage, "info");
          } else {
            U.showToast("Feed UFRRJ atualizado (" + sanitized.items.length + " itens).", "success");
          }
        }
        return !isOfflineFallback;
      } catch (err) {
        const cached = readFeedCache();
        const fallbackData = (cached && cached.items.length > 0)
          ? cached
          : (feedStore.items.length > 0 ? { items: feedStore.items, meta: feedStore.meta } : null);
        const isFileProtocol = typeof window !== "undefined" && window.location && window.location.protocol === "file:";
        const currentlyOffline = isBrowserOffline();

        if (fallbackData && fallbackData.items.length > 0) {
          const fallbackMsg = currentlyOffline
            ? buildOfflineFeedMessage(fallbackData.meta)
            : (isFileProtocol
              ? "O navegador bloqueia leitura de JSON local via file://. Exibindo último feed em cache."
              : ("Não foi possível atualizar agora — exibindo último feed salvo" + (getFeedSavedTimestampLabel(fallbackData.meta) ? (" em " + getFeedSavedTimestampLabel(fallbackData.meta)) : "") + "."));
          feedStore.items = fallbackData.items;
          feedStore.meta = fallbackData.meta;
          feedStore.status = "ready";
          feedStore.fromCache = true;
          feedStore.errorMessage = fallbackMsg;
          refreshAppAfterFeedChange();
          if (showToastOnDone) {
            U.showToast(fallbackMsg, "info");
          }
          return false;
        }

        const reason = isFileProtocol
          ? "O navegador bloqueia leitura de JSON local via file://. Abra pelo GitHub Pages (HTTPS) ou servidor local HTTP."
          : (currentlyOffline
            ? "Você está sem internet no momento e ainda não há um feed salvo em cache."
            : "Não foi possível carregar data/ufrrj-news.json agora.");

        feedStore.items = [];
        feedStore.meta = null;
        feedStore.status = "error";
        feedStore.fromCache = false;
        feedStore.errorMessage = reason;
        refreshAppAfterFeedChange();
        if (showToastOnDone) {
          U.showToast(currentlyOffline ? "Sem internet e nenhum feed salvo ainda." : "Não foi possível carregar o feed da UFRRJ.", "error");
        }
        return false;
      } finally {
        feedStore.inFlightPromise = null;
      }
    })();

    return feedStore.inFlightPromise;
  }

  if (typeof window !== "undefined") {
    window.addEventListener("online", () => {
      if (feedStore.fromCache || feedStore.status === "error") {
        loadFeed({ force: true, showToast: false });
      }
    });
  }

  function getUnreadCount() {
    if (!feedStore.items.length) return 0;
    const prefs = ensureNewsPrefs();
    const readSet = new Set(prefs.readIds);
    let count = 0;
    for (let i = 0; i < feedStore.items.length; i++) {
      if (!readSet.has(feedStore.items[i].id)) count++;
    }
    return count;
  }

  function getTagTone(tag) {
    if (tag === "IC / PIBIC / PIBITI / PICV") return "ic";
    if (tag === "Auxílios (PROAES)") return "proaes";
    if (tag === "Extensão (BIEXT)") return "biext";
    if (tag === "Zootecnia") return "zootecnia";
    if (tag === "Monitoria") return "monitoria";
    if (tag === "Editais") return "editais";
    return "neutral";
  }

  function getCardPriorityTone(item) {
    const tags = item.tags || [];
    if (tags.includes("IC / PIBIC / PIBITI / PICV")) return "ic";
    if (tags.includes("Auxílios (PROAES)")) return "proaes";
    if (tags.includes("Extensão (BIEXT)")) return "biext";
    if (tags.includes("Zootecnia")) return "zootecnia";
    if (tags.includes("Monitoria")) return "monitoria";
    return "neutral";
  }

  function formatNewsDate(isoStr) {
    if (!isoStr) return "";
    const datePart = isoStr.slice(0, 10);
    if (!U.isValidIsoDate(datePart)) return "";
    return U.formatDateBr(datePart);
  }

  function formatFeedUpdatedAt(meta) {
    if (!meta) return "Aguardando atualização";
    const ts = meta.generatedAt || meta.generatedAtUtc;
    if (!ts) return "Sem data registrada";
    const formatted = U.formatTimestampBr(ts, true);
    return formatted ? ("Atualizado em " + formatted) : "Atualizado recentemente";
  }

  function itemMatchesSource(item, srcFilter) {
    if (!srcFilter || srcFilter === "all") return true;
    if (item.source === srcFilter) return true;
    return Array.isArray(item.sources) && item.sources.includes(srcFilter);
  }

  function itemMatchesFilters(item, savedSet, readSet, normQ, tokens) {
    const viewFilter = ST.uiState.newsFilterView || "all";
    const sourceFilter = ST.uiState.newsFilterSource || "all";
    const tagFilter = ST.uiState.newsFilterTag || "all";

    if (viewFilter === "unread" && readSet.has(item.id)) return false;
    if (viewFilter === "saved" && !savedSet.has(item.id)) return false;
    if (viewFilter === "vigente" && item.status !== "Vigente") return false;

    if (!itemMatchesSource(item, sourceFilter)) return false;

    if (tagFilter !== "all" && !(item.tags || []).includes(tagFilter)) {
      return false;
    }

    if (normQ) {
      if (item._normSearch.indexOf(normQ) === -1) {
        if (!tokens || tokens.length <= 1) return false;
        for (let i = 0; i < tokens.length; i++) {
          if (item._normSearch.indexOf(tokens[i]) === -1) return false;
        }
      }
    }

    return true;
  }

  function isCompactViewport() {
    return typeof window !== "undefined" && window.innerWidth <= 780;
  }

  function isNewsShortcutsOpen() {
    if (typeof ST.uiState.newsShortcutsOpen === "boolean") {
      return ST.uiState.newsShortcutsOpen;
    }
    return !isCompactViewport();
  }

  function isNewsFiltersOpen() {
    if (typeof ST.uiState.newsFiltersOpen === "boolean") {
      return ST.uiState.newsFiltersOpen;
    }
    return !isCompactViewport();
  }

  function countActiveNewsFilterGroups() {
    let n = 0;
    if (ST.uiState.newsFilterView && ST.uiState.newsFilterView !== "all") n++;
    if (ST.uiState.newsFilterSource && ST.uiState.newsFilterSource !== "all") n++;
    if (ST.uiState.newsFilterTag && ST.uiState.newsFilterTag !== "all") n++;
    return n;
  }

  function renderShortcutsStrip() {
    const isOpen = isNewsShortcutsOpen();
    return (
      '<section class="card news-shortcuts-card' + (isOpen ? '' : ' is-collapsed') + '" id="newsShortcutsCard" aria-label="Atalhos oficiais da UFRRJ">' +
        '<button type="button" class="collapsible-card-head" id="btnToggleNewsShortcuts" aria-expanded="' + (isOpen ? 'true' : 'false') + '" aria-controls="newsShortcutsGrid">' +
          '<span class="collapsible-card-head-left">' +
            '<span class="kpi-label">Atalhos Oficiais UFRRJ</span>' +
            '<span class="nav-badge tabular">' + OFFICIAL_SHORTCUTS.length + '</span>' +
          '</span>' +
          '<span class="collapsible-card-head-right">' +
            '<span id="newsShortcutsToggleLabel">' + (isOpen ? 'Ocultar' : 'Mostrar') + '</span>' +
            '<svg class="collapsible-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>' +
          '</span>' +
        '</button>' +
        '<div class="news-shortcuts-grid" id="newsShortcutsGrid">' +
          OFFICIAL_SHORTCUTS.map(link =>
            '<a class="news-shortcut-link" href="' + U.escapeHtml(link.url) + '" target="_blank" rel="noopener noreferrer">' +
              '<div class="news-shortcut-text">' +
                '<strong>' + U.escapeHtml(link.label) + '</strong>' +
                '<span>' + U.escapeHtml(link.desc) + '</span>' +
              '</div>' +
              '<svg class="news-ext-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>' +
            '</a>'
          ).join("") +
        '</div>' +
      '</section>'
    );
  }

  function renderSourcesStatusBar(meta) {
    if (!meta || !Array.isArray(meta.sources) || !meta.sources.length) return "";
    const okCount = meta.sources.filter(s => s.status === "ok").length;
    const total = meta.sources.length;
    const allOk = okCount === total;

    const pillsHtml = meta.sources.map(src => {
      const stCls = src.status === "ok" ? "ok" : (src.status === "cached" ? "cached" : "error");
      const titleText = src.status === "ok"
        ? (src.label + ": " + src.count + " item(ns) coletados")
        : (src.label + ": " + (src.error || "usando cache anterior"));
      return (
        '<span class="news-source-dot-pill ' + stCls + '" title="' + U.escapeHtml(titleText) + '">' +
          '<span class="dot" aria-hidden="true"></span>' +
          U.escapeHtml(src.name) +
        '</span>'
      );
    }).join("");

    return (
      '<div class="news-meta-strip">' +
        '<div class="news-meta-left">' +
          '<span class="news-updated-text tabular">' + U.escapeHtml(formatFeedUpdatedAt(meta)) + '</span>' +
          '<span class="backup-meta-sep" aria-hidden="true">•</span>' +
          '<span class="news-sources-summary ' + (allOk ? 'ok' : 'warn') + ' tabular">' +
            okCount + '/' + total + ' fontes ativas' +
          '</span>' +
        '</div>' +
        '<div class="news-source-dots">' + pillsHtml + '</div>' +
      '</div>'
    );
  }

  function renderFilterToolbar(savedSet, readSet, summaryHtml) {
    const items = feedStore.items;
    const curView = ST.uiState.newsFilterView || "all";
    const curSource = ST.uiState.newsFilterSource || "all";
    const curTag = ST.uiState.newsFilterTag || "all";
    const curSearch = ST.uiState.newsSearch || "";

    let unreadCount = 0;
    let savedCount = 0;
    let vigenteCount = 0;
    const sourceCounts = {};
    const tagCounts = {};

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!readSet.has(it.id)) unreadCount++;
      if (savedSet.has(it.id)) savedCount++;
      if (it.status === "Vigente") vigenteCount++;

      SOURCE_FILTERS.forEach(sf => {
        if (sf.id !== "all" && itemMatchesSource(it, sf.id)) {
          sourceCounts[sf.id] = (sourceCounts[sf.id] || 0) + 1;
        }
      });

      (it.tags || []).forEach(t => {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      });
    }

    const viewOptions = [
      { id: "all", label: "Todas", count: items.length },
      { id: "unread", label: "Não lidas", count: unreadCount },
      { id: "saved", label: "Salvas", count: savedCount },
      { id: "vigente", label: "Vigentes", count: vigenteCount }
    ];

    const filtersOpen = isNewsFiltersOpen();
    const activeGroupsCount = countActiveNewsFilterGroups();

    return (
      '<section class="card news-toolbar' + (filtersOpen ? '' : ' filters-collapsed') + '" id="newsToolbarCard" aria-label="Filtros de notícias e editais">' +
        '<div class="progress-search-row">' +
          '<div class="toolbar-search-controls">' +
            '<div class="progress-search-wrap">' +
              '<svg class="progress-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
              '<input type="search" id="newsSearchInput" class="input progress-search-input" placeholder="Buscar por PIBIC, auxílio transporte, BIEXT, monitoria, zootecnia, edital..." value="' + U.escapeHtml(curSearch) + '" autocomplete="off" />' +
              '<button type="button" class="progress-search-clear' + (curSearch ? '' : ' hidden') + '" id="btnClearNewsSearch" aria-label="Limpar busca" title="Limpar busca">×</button>' +
            '</div>' +
            '<button type="button" class="filter-collapse-btn' + (activeGroupsCount > 0 ? ' has-active' : '') + (filtersOpen ? '' : ' is-collapsed') + '" id="btnToggleNewsFilters" aria-expanded="' + (filtersOpen ? 'true' : 'false') + '" aria-controls="newsFilterRows">' +
              '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>' +
              '<span>Filtros</span>' +
              '<span class="filter-count-pill tabular' + (activeGroupsCount > 0 ? '' : ' hidden') + '" id="newsActiveFilterCount">' + activeGroupsCount + '</span>' +
              '<svg class="collapsible-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="progress-toolbar-meta" id="newsFilterSummary">' + (summaryHtml || '') + '</div>' +
        '</div>' +

        '<div class="news-filter-rows" id="newsFilterRows">' +
          '<div class="progress-filter-group">' +
            '<span class="progress-filter-label">Exibir:</span>' +
            '<div class="filter-pills" role="group" aria-label="Filtrar por leitura e status">' +
              viewOptions.map(opt =>
                '<button type="button" class="filter-pill' + (curView === opt.id ? ' active' : '') + '" data-news-view="' + opt.id + '">' +
                  U.escapeHtml(opt.label) + ' <span class="tabular">(' + opt.count + ')</span>' +
                '</button>'
              ).join("") +
            '</div>' +
          '</div>' +

          '<div class="progress-filter-group">' +
            '<span class="progress-filter-label">Fonte:</span>' +
            '<div class="filter-pills" role="group" aria-label="Filtrar por fonte oficial">' +
              SOURCE_FILTERS.map(sf => {
                const cnt = sf.id === "all" ? items.length : (sourceCounts[sf.id] || 0);
                return (
                  '<button type="button" class="filter-pill' + (curSource === sf.id ? ' active' : '') + '" data-news-source="' + U.escapeHtml(sf.id) + '">' +
                    U.escapeHtml(sf.label) + ' <span class="tabular">(' + cnt + ')</span>' +
                  '</button>'
                );
              }).join("") +
            '</div>' +
          '</div>' +

          '<div class="progress-filter-group">' +
            '<span class="progress-filter-label">Categoria:</span>' +
            '<div class="filter-pills" role="group" aria-label="Filtrar por categoria">' +
              TAG_FILTERS.map(tf => {
                const cnt = tf.id === "all" ? items.length : (tagCounts[tf.id] || 0);
                return (
                  '<button type="button" class="filter-pill news-tag-filter tone-' + tf.tone + (curTag === tf.id ? ' active' : '') + '" data-news-tag="' + U.escapeHtml(tf.id) + '">' +
                    U.escapeHtml(tf.label) + ' <span class="tabular">(' + cnt + ')</span>' +
                  '</button>'
                );
              }).join("") +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function renderNewsCard(item, isSaved, isRead, searchQuery) {
    const tone = getCardPriorityTone(item);
    const dateLabel = formatNewsDate(item.publishedAt);
    const deadlineLabel = formatNewsDate(item.deadline);

    const titleHtml = searchQuery && Catalog
      ? Catalog.highlightMatch(item.title, searchQuery)
      : U.escapeHtml(item.title);
    const summaryHtml = item.summary
      ? (searchQuery && Catalog ? Catalog.highlightMatch(item.summary, searchQuery) : U.escapeHtml(item.summary))
      : "";

    let statusPillHtml = "";
    if (item.status === "Vigente") {
      statusPillHtml = '<span class="news-status-pill vigente">Vigente</span>';
    } else if (item.status === "Em breve") {
      statusPillHtml = '<span class="news-status-pill upcoming">Em breve</span>';
    } else if (item.status === "Encerrado") {
      statusPillHtml = '<span class="news-status-pill closed">Encerrado</span>';
    }

    const deadlineHtml = deadlineLabel
      ? '<span class="news-deadline-pill tabular">Prazo: ' + U.escapeHtml(deadlineLabel) + '</span>'
      : '';

    const tagsHtml = (item.tags || []).map(tag =>
      '<span class="news-tag-badge tone-' + getTagTone(tag) + '">' + U.escapeHtml(tag) + '</span>'
    ).join("");

    const extraSources = (item.sources || []).filter(s => s !== item.source);
    const sourceBadgeHtml =
      '<span class="news-source-badge">' + U.escapeHtml(item.source) + '</span>' +
      (extraSources.length
        ? '<span class="news-source-secondary" title="Também listado em ' + U.escapeHtml(extraSources.join(", ")) + '">+' + U.escapeHtml(extraSources.join(", ")) + '</span>'
        : '');

    return (
      '<article class="news-card tone-' + tone + (isRead ? ' is-read' : ' is-unread') + (isSaved ? ' is-saved' : '') + '" data-news-id="' + U.escapeHtml(item.id) + '">' +
        '<div class="news-card-top">' +
          '<div class="news-card-meta-left">' +
            (!isRead ? '<span class="news-unread-dot" title="Não lida" aria-label="Não lida"></span>' : '') +
            sourceBadgeHtml +
            statusPillHtml +
            deadlineHtml +
          '</div>' +
          (dateLabel ? '<span class="news-card-date tabular">' + U.escapeHtml(dateLabel) + '</span>' : '') +
        '</div>' +

        '<h3 class="news-card-title">' +
          '<a href="' + U.escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer">' +
            titleHtml +
          '</a>' +
        '</h3>' +

        (summaryHtml ? '<p class="news-card-summary">' + summaryHtml + '</p>' : '') +

        '<div class="news-card-tags">' + tagsHtml + '</div>' +

        '<div class="news-card-footer">' +
          '<a class="btn btn-secondary btn-xs" href="' + U.escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer">' +
            'Abrir no portal' +
            '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>' +
          '</a>' +
          '<div class="news-card-actions">' +
            '<button type="button" class="btn ' + (isSaved ? 'btn-primary' : 'btn-ghost') + ' btn-xs news-save-btn" data-news-toggle-save="' + U.escapeHtml(item.id) + '" aria-pressed="' + (isSaved ? 'true' : 'false') + '">' +
              (isSaved ? '★ Salva' : '☆ Salvar') +
            '</button>' +
            '<button type="button" class="btn btn-ghost btn-xs news-read-btn" data-news-toggle-read="' + U.escapeHtml(item.id) + '" aria-pressed="' + (isRead ? 'true' : 'false') + '">' +
              (isRead ? '↺ Não lida' : '✓ Marcar lida') +
            '</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderResultsHtml(savedSet, readSet) {
    const searchQuery = String(ST.uiState.newsSearch || "").trim();
    const hasActiveFilter = Boolean(
      searchQuery ||
      (ST.uiState.newsFilterView && ST.uiState.newsFilterView !== "all") ||
      (ST.uiState.newsFilterSource && ST.uiState.newsFilterSource !== "all") ||
      (ST.uiState.newsFilterTag && ST.uiState.newsFilterTag !== "all")
    );

    const normQ = searchQuery ? normalizeText(searchQuery) : "";
    const tokens = normQ ? normQ.split(" ").filter(Boolean) : [];
    const filtered = feedStore.items.filter(item => itemMatchesFilters(item, savedSet, readSet, normQ, tokens));

    if (!filtered.length) {
      return {
        visibleTotal: 0,
        hasActiveFilter,
        html:
          '<div class="empty-state">' +
            '<div class="empty-state-icon" aria-hidden="true">' +
              '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
            '</div>' +
            '<h3>Nenhum item encontrado</h3>' +
            '<p>Nenhuma notícia ou edital corresponde aos filtros selecionados no momento.</p>' +
            (hasActiveFilter
              ? '<div class="empty-actions"><button type="button" class="btn btn-secondary" id="btnResetNewsFiltersEmpty">Limpar filtros</button></div>'
              : '') +
          '</div>'
      };
    }

    return {
      visibleTotal: filtered.length,
      hasActiveFilter,
      html:
        '<div class="news-grid">' +
          filtered.map(it => renderNewsCard(it, savedSet.has(it.id), readSet.has(it.id), searchQuery)).join("") +
        '</div>'
    };
  }

  function renderFilterSummaryHtml(visibleTotal, totalCount, hasActiveFilter) {
    return (
      '<span class="tabular">Exibindo <strong>' + visibleTotal + '</strong> de ' + totalCount + ' itens</span>' +
      (hasActiveFilter
        ? '<button type="button" class="btn btn-ghost btn-xs" id="btnResetNewsFilters">Limpar filtros</button>'
        : '')
    );
  }

  function render() {
    if (feedStore.status === "idle") {
      loadFeed({ force: false });
    }

    const prefs = ensureNewsPrefs();
    const savedSet = new Set(prefs.savedIds);
    const readSet = new Set(prefs.readIds);
    const unreadCount = getUnreadCount();
    const isLoading = feedStore.status === "loading";

    const headerHtml =
      '<div class="page-header">' +
        '<div>' +
          '<h2>UFRRJ e Editais</h2>' +
          '<p>Monitor de notícias e editais oficiais da UFRRJ: IC/PIBIC, PROAES, Extensão/BIEXT, PROGRAD e Zootecnia (IZ).</p>' +
        '</div>' +
        '<div class="page-actions">' +
          (unreadCount > 0
            ? '<button type="button" class="btn btn-secondary btn-sm" id="btnMarkAllNewsRead">✓ Marcar todas como lidas (' + unreadCount + ')</button>'
            : '') +
          '<button type="button" class="btn btn-primary btn-sm" id="btnReloadNewsFeed"' + (isLoading ? ' disabled' : '') + '>' +
            (isLoading ? 'Carregando...' : '↻ Recarregar feed') +
          '</button>' +
        '</div>' +
      '</div>';

    if (isLoading && !feedStore.items.length) {
      return (
        '<div class="stack-lg">' +
          headerHtml +
          renderShortcutsStrip() +
          '<div class="empty-state">' +
            '<div class="empty-state-icon" aria-hidden="true">' +
              '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/></svg>' +
            '</div>' +
            '<h3>Carregando feed da UFRRJ...</h3>' +
            '<p>Buscando as notícias e editais mais recentes em <code>data/ufrrj-news.json</code>.</p>' +
          '</div>' +
        '</div>'
      );
    }

    if (feedStore.status === "error" && !feedStore.items.length) {
      return (
        '<div class="stack-lg">' +
          headerHtml +
          '<div class="alert-banner warning">' +
            '<div class="alert-banner-content">' +
              '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;margin-top:2px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' +
              '<div>' +
                '<div class="alert-banner-title">Feed indisponível no momento</div>' +
                '<div style="font-size:0.84rem;color:var(--text-primary);">' + U.escapeHtml(feedStore.errorMessage) + ' Os atalhos oficiais abaixo continuam disponíveis para acesso direto.</div>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btnRetryNewsFeed">Tentar novamente</button>' +
          '</div>' +
          renderShortcutsStrip() +
        '</div>'
      );
    }

    const cacheBannerHtml = feedStore.fromCache
      ? '<div class="alert-banner warning">' +
          '<div class="alert-banner-content">' +
            '<div>' +
              '<div class="alert-banner-title">Modo offline • Feed salvo em cache</div>' +
              '<div style="font-size:0.82rem;color:var(--text-primary);">' + U.escapeHtml(feedStore.errorMessage || buildOfflineFeedMessage(feedStore.meta)) + '</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="btnRetryNewsFeed">Tentar novamente</button>' +
        '</div>'
      : '';

    const results = renderResultsHtml(savedSet, readSet);
    const summaryHtml = renderFilterSummaryHtml(results.visibleTotal, feedStore.items.length, results.hasActiveFilter);

    return (
      '<div class="stack-lg">' +
        headerHtml +
        cacheBannerHtml +
        renderSourcesStatusBar(feedStore.meta) +
        renderShortcutsStrip() +
        renderFilterToolbar(savedSet, readSet, summaryHtml) +
        '<div id="newsResultsArea">' +
          results.html +
        '</div>' +
      '</div>'
    );
  }

  function updateFilteredViewOnly() {
    const prefs = ensureNewsPrefs();
    const savedSet = new Set(prefs.savedIds);
    const readSet = new Set(prefs.readIds);
    const results = renderResultsHtml(savedSet, readSet);

    const resultsEl = document.getElementById("newsResultsArea");
    if (resultsEl) {
      resultsEl.innerHTML = results.html;
    }

    const summaryEl = document.getElementById("newsFilterSummary");
    if (summaryEl) {
      summaryEl.innerHTML = renderFilterSummaryHtml(results.visibleTotal, feedStore.items.length, results.hasActiveFilter);
      const btnReset = document.getElementById("btnResetNewsFilters");
      if (btnReset) btnReset.addEventListener("click", resetAllFilters);
    }

    const clearBtn = document.getElementById("btnClearNewsSearch");
    if (clearBtn) {
      clearBtn.classList.toggle("hidden", !ST.uiState.newsSearch);
    }

    document.querySelectorAll("[data-news-view]").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-news-view") === (ST.uiState.newsFilterView || "all"));
    });
    document.querySelectorAll("[data-news-source]").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-news-source") === (ST.uiState.newsFilterSource || "all"));
    });
    document.querySelectorAll("[data-news-tag]").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-news-tag") === (ST.uiState.newsFilterTag || "all"));
    });

    const activeCount = countActiveNewsFilterGroups();
    const toggleBtn = document.getElementById("btnToggleNewsFilters");
    const countPill = document.getElementById("newsActiveFilterCount");
    if (toggleBtn) toggleBtn.classList.toggle("has-active", activeCount > 0);
    if (countPill) {
      countPill.textContent = String(activeCount);
      countPill.classList.toggle("hidden", activeCount === 0);
    }
  }

  function resetAllFilters() {
    ST.uiState.newsSearch = "";
    ST.uiState.newsFilterView = "all";
    ST.uiState.newsFilterSource = "all";
    ST.uiState.newsFilterTag = "all";
    const inp = document.getElementById("newsSearchInput");
    if (inp) inp.value = "";
    updateFilteredViewOnly();
  }

  function toggleSaved(itemId) {
    if (!itemId) return;
    const prefs = ensureNewsPrefs();
    const idx = prefs.savedIds.indexOf(itemId);
    let saved = false;
    if (idx >= 0) {
      prefs.savedIds.splice(idx, 1);
      saved = false;
    } else {
      prefs.savedIds.push(itemId);
      if (prefs.savedIds.length > Storage.MAX_NEWS_SAVED_IDS) {
        prefs.savedIds = prefs.savedIds.slice(prefs.savedIds.length - Storage.MAX_NEWS_SAVED_IDS);
      }
      saved = true;
    }
    Storage.saveState();
    refreshAppAfterFeedChange();
    U.showToast(saved ? "Item salvo nos favoritos!" : "Item removido dos salvos.", saved ? "success" : "info");
  }

  function toggleRead(itemId) {
    if (!itemId) return;
    const prefs = ensureNewsPrefs();
    const idx = prefs.readIds.indexOf(itemId);
    if (idx >= 0) {
      prefs.readIds.splice(idx, 1);
    } else {
      prefs.readIds.push(itemId);
      if (prefs.readIds.length > Storage.MAX_NEWS_READ_IDS) {
        prefs.readIds = prefs.readIds.slice(prefs.readIds.length - Storage.MAX_NEWS_READ_IDS);
      }
    }
    Storage.saveState();
    refreshAppAfterFeedChange();
  }

  function markAllRead() {
    if (!feedStore.items.length) return;
    const prefs = ensureNewsPrefs();
    const readSet = new Set(prefs.readIds);
    let changed = false;
    for (let i = 0; i < feedStore.items.length; i++) {
      const id = feedStore.items[i].id;
      if (!readSet.has(id)) {
        readSet.add(id);
        prefs.readIds.push(id);
        changed = true;
      }
    }
    if (!changed) return;
    if (prefs.readIds.length > Storage.MAX_NEWS_READ_IDS) {
      prefs.readIds = prefs.readIds.slice(prefs.readIds.length - Storage.MAX_NEWS_READ_IDS);
    }
    Storage.saveState();
    refreshAppAfterFeedChange();
    U.showToast("Todas as notícias e editais marcados como lidos!", "success");
  }

  function bindResultAreaEvents(scope) {
    const root = scope || document.getElementById("newsResultsArea");
    if (!root || root.dataset.delegatedBound === "1") return;
    root.dataset.delegatedBound = "1";

    root.addEventListener("click", (e) => {
      const target = e.target;
      if (!target || typeof target.closest !== "function") return;

      if (target.closest("#btnResetNewsFiltersEmpty")) {
        resetAllFilters();
        return;
      }

      const saveBtn = target.closest("[data-news-toggle-save]");
      if (saveBtn) {
        toggleSaved(saveBtn.getAttribute("data-news-toggle-save"));
        return;
      }

      const readBtn = target.closest("[data-news-toggle-read]");
      if (readBtn) {
        toggleRead(readBtn.getAttribute("data-news-toggle-read"));
      }
    });
  }

  function bindEvents() {
    const btnReload = document.getElementById("btnReloadNewsFeed");
    if (btnReload) {
      btnReload.addEventListener("click", () => loadFeed({ force: true, showToast: true }));
    }

    const btnRetry = document.getElementById("btnRetryNewsFeed");
    if (btnRetry) {
      btnRetry.addEventListener("click", () => loadFeed({ force: true, showToast: true }));
    }

    const btnMarkAll = document.getElementById("btnMarkAllNewsRead");
    if (btnMarkAll) {
      btnMarkAll.addEventListener("click", markAllRead);
    }

    const btnResetTop = document.getElementById("btnResetNewsFilters");
    if (btnResetTop) {
      btnResetTop.addEventListener("click", resetAllFilters);
    }

    const btnToggleShortcuts = document.getElementById("btnToggleNewsShortcuts");
    if (btnToggleShortcuts) {
      btnToggleShortcuts.addEventListener("click", () => {
        const nextOpen = !isNewsShortcutsOpen();
        ST.uiState.newsShortcutsOpen = nextOpen;
        const card = document.getElementById("newsShortcutsCard");
        const lbl = document.getElementById("newsShortcutsToggleLabel");
        if (card) card.classList.toggle("is-collapsed", !nextOpen);
        if (lbl) lbl.textContent = nextOpen ? "Ocultar" : "Mostrar";
        btnToggleShortcuts.setAttribute("aria-expanded", nextOpen ? "true" : "false");
      });
    }

    const btnToggleFilters = document.getElementById("btnToggleNewsFilters");
    if (btnToggleFilters) {
      btnToggleFilters.addEventListener("click", () => {
        const nextOpen = !isNewsFiltersOpen();
        ST.uiState.newsFiltersOpen = nextOpen;
        const toolbar = document.getElementById("newsToolbarCard");
        if (toolbar) toolbar.classList.toggle("filters-collapsed", !nextOpen);
        btnToggleFilters.classList.toggle("is-collapsed", !nextOpen);
        btnToggleFilters.setAttribute("aria-expanded", nextOpen ? "true" : "false");
      });
    }

    const searchInput = document.getElementById("newsSearchInput");
    let newsSearchTimer = null;
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        ST.uiState.newsSearch = searchInput.value;
        const clearBtn = document.getElementById("btnClearNewsSearch");
        if (clearBtn) clearBtn.classList.toggle("hidden", !ST.uiState.newsSearch);
        if (newsSearchTimer) clearTimeout(newsSearchTimer);
        newsSearchTimer = setTimeout(() => {
          newsSearchTimer = null;
          updateFilteredViewOnly();
        }, 80);
      });
    }

    const btnClearSearch = document.getElementById("btnClearNewsSearch");
    if (btnClearSearch) {
      btnClearSearch.addEventListener("click", () => {
        if (newsSearchTimer) {
          clearTimeout(newsSearchTimer);
          newsSearchTimer = null;
        }
        ST.uiState.newsSearch = "";
        if (searchInput) {
          searchInput.value = "";
          searchInput.focus();
        }
        updateFilteredViewOnly();
      });
    }

    document.querySelectorAll("[data-news-view]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.newsFilterView = btn.getAttribute("data-news-view") || "all";
        updateFilteredViewOnly();
      });
    });

    document.querySelectorAll("[data-news-source]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.newsFilterSource = btn.getAttribute("data-news-source") || "all";
        updateFilteredViewOnly();
      });
    });

    document.querySelectorAll("[data-news-tag]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.newsFilterTag = btn.getAttribute("data-news-tag") || "all";
        updateFilteredViewOnly();
      });
    });

    bindResultAreaEvents(document.getElementById("newsResultsArea"));
  }

  window.PortalApp.TabNews = {
    render,
    bindEvents,
    loadFeed,
    getUnreadCount
  };
})();
