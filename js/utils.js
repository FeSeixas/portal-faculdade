(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};

  const EPSILON = 1e-9;

  const SUBJECT_COLORS = [
    { hex: "#6366f1", name: "Índigo" },
    { hex: "#10b981", name: "Esmeralda" },
    { hex: "#0ea5e9", name: "Azul Céu" },
    { hex: "#a855f7", name: "Roxo" },
    { hex: "#f59e0b", name: "Âmbar" },
    { hex: "#ec4899", name: "Rosa" },
    { hex: "#14b8a6", name: "Turquesa" },
    { hex: "#f97316", name: "Coral" }
  ];

  const DAYS = [
    { id: 1, short: "Seg", label: "Segunda" },
    { id: 2, short: "Ter", label: "Terça" },
    { id: 3, short: "Qua", label: "Quarta" },
    { id: 4, short: "Qui", label: "Quinta" },
    { id: 5, short: "Sex", label: "Sexta" },
    { id: 6, short: "Sáb", label: "Sábado" }
  ];

  const WEEKDAY_SHORT_ALL = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  const EVENT_TYPES = [
    { id: "exam", label: "Prova" },
    { id: "optativa", label: "Prova Optativa" },
    { id: "assignment", label: "Trabalho/Entrega" },
    { id: "presentation", label: "Apresentação" },
    { id: "other", label: "Outro" }
  ];

  const HOLIDAY_CATEGORIES = [
    { id: "national", label: "Nacional" },
    { id: "state_rj", label: "Estadual RJ" },
    { id: "seropedica", label: "Seropédica" },
    { id: "rio", label: "Rio de Janeiro" },
    { id: "ufrrj", label: "UFRRJ / Recesso" },
    { id: "suspension", label: "Suspensão / Outro" }
  ];

  const MONTH_NAMES = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  function getHolidayCategoryLabel(catId) {
    const found = HOLIDAY_CATEGORIES.find(c => c.id === catId);
    return found ? found.label : "Suspensão / Outro";
  }

  function getEventTypeLabel(typeId) {
    const found = EVENT_TYPES.find(t => t.id === typeId);
    return found ? found.label : "Outro";
  }

  function getDayShort(dayId) {
    const found = DAYS.find(d => d.id === Number(dayId));
    return found ? found.short : "Seg";
  }

  function getDayLabel(dayId) {
    const found = DAYS.find(d => d.id === Number(dayId));
    return found ? found.label : "Segunda";
  }

  function generateId(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isSafeHttpUrl(rawUrl) {
    if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
    try {
      const parsed = new URL(rawUrl.trim());
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (err) {
      return false;
    }
  }

  function parseDecimal(raw) {
    if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
    if (typeof raw !== "string") return NaN;
    const cleaned = raw.trim().replace(/\s+/g, "").replace(",", ".");
    if (!cleaned) return NaN;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }

  function autoFormatGradeString(raw) {
    if (typeof raw !== "string") return "";
    const cleaned = raw.replace(/\s+/g, "");
    if (!cleaned || /[.,]/.test(cleaned)) return raw;
    if (!/^\d+$/.test(cleaned)) return raw;

    if (cleaned.length >= 2 && cleaned.startsWith("0")) {
      return "0," + cleaned.slice(1);
    }

    const num = Number(cleaned);
    if (!Number.isFinite(num) || num <= 10) {
      return cleaned;
    }

    if (/^10+$/.test(cleaned)) {
      return "10," + cleaned.slice(2);
    }
    return cleaned[0] + "," + cleaned.slice(1);
  }

  function bindAutoGradeInput(inputEl) {
    if (!inputEl) return;
    inputEl.addEventListener("input", () => {
      const formatted = autoFormatGradeString(inputEl.value);
      if (formatted !== inputEl.value) {
        inputEl.value = formatted;
      }
    });
  }

  function formatGrade(num) {
    if (!Number.isFinite(num)) return "—";
    const safe = Math.abs(num) < 1e-9 ? 0 : num;
    return safe.toFixed(2).replace(".", ",");
  }

  function formatWeight(num) {
    if (!Number.isFinite(num)) return "1";
    const rounded = Math.round(num * 1000) / 1000;
    return String(rounded).replace(".", ",");
  }

  function roundCurrency(num) {
    if (!Number.isFinite(num)) return 0;
    const rounded = Math.round((num + (num >= 0 ? EPSILON : -EPSILON)) * 100) / 100;
    return Math.abs(rounded) < 1e-9 ? 0 : rounded;
  }

  function parseCurrency(raw) {
    if (typeof raw === "number") return Number.isFinite(raw) ? roundCurrency(raw) : NaN;
    if (typeof raw !== "string") return NaN;
    let cleaned = raw.trim().replace(/^R\$\s*/i, "").replace(/\s+/g, "");
    if (!cleaned) return NaN;
    // Handle Brazilian thousands + decimal format like "1.250,50" or "1.000"
    if (cleaned.includes(",") && cleaned.includes(".")) {
      if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
        cleaned = cleaned.replace(/\./g, "").replace(",", ".");
      } else {
        cleaned = cleaned.replace(/,/g, "");
      }
    } else if (cleaned.includes(",")) {
      cleaned = cleaned.replace(",", ".");
    } else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/\./g, "");
    }
    const n = Number(cleaned);
    return Number.isFinite(n) ? roundCurrency(n) : NaN;
  }

  function formatCurrency(num) {
    if (!Number.isFinite(num)) return "R$ 0,00";
    const safe = roundCurrency(num);
    const neg = safe < 0;
    const absStr = Math.abs(safe).toFixed(2).replace(".", ",");
    const parts = absStr.split(",");
    const intFormatted = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (neg ? "-R$ " : "R$ ") + intFormatted + "," + parts[1];
  }

  function formatCurrencyInput(num) {
    if (!Number.isFinite(num)) return "0,00";
    const safe = roundCurrency(num);
    return safe.toFixed(2).replace(".", ",");
  }

  function timeToMinutes(hhmm) {
    if (typeof hhmm !== "string") return NaN;
    const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return NaN;
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (h < 0 || h > 23 || min < 0 || min > 59) return NaN;
    return h * 60 + min;
  }

  function minutesToTime(totalMinutes) {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
  }

  function formatDuration(minutes) {
    const total = Math.max(0, Math.round(minutes || 0));
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (h > 0 && m > 0) return h + "h" + String(m).padStart(2, "0");
    if (h > 0) return h + "h";
    return m + "min";
  }

  function getTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function isValidIsoDate(iso) {
    if (typeof iso !== "string") return false;
    const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    const y = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === mo && dt.getUTCDate() === d;
  }

  function diffDaysIso(fromIso, toIso) {
    if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return NaN;
    const a = fromIso.trim().split("-").map(Number);
    const b = toIso.trim().split("-").map(Number);
    const utcA = Date.UTC(a[0], a[1] - 1, a[2]);
    const utcB = Date.UTC(b[0], b[1] - 1, b[2]);
    return Math.round((utcB - utcA) / 86400000);
  }

  function addDaysIso(iso, offsetDays) {
    if (!isValidIsoDate(iso)) return getTodayIso();
    const parts = iso.trim().split("-").map(Number);
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + Math.round(offsetDays || 0)));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dt.getUTCDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function getIsoWeekdayNumber(iso) {
    if (!isValidIsoDate(iso)) return -1;
    const parts = iso.trim().split("-").map(Number);
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return dt.getUTCDay();
  }

  function getIsoWeekdayShort(iso) {
    const d = getIsoWeekdayNumber(iso);
    if (d < 0) return "";
    return WEEKDAY_SHORT_ALL[d] || "";
  }

  function getMonthRangeIso(year, month1Based) {
    const y = parseInt(year, 10);
    const m = parseInt(month1Based, 10);
    if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return null;
    const lastDayDt = new Date(Date.UTC(y, m, 0));
    const lastDay = lastDayDt.getUTCDate();
    const mm = String(m).padStart(2, "0");
    return {
      startDate: y + "-" + mm + "-01",
      endDate: y + "-" + mm + "-" + String(lastDay).padStart(2, "0")
    };
  }

  function getCurrentYearMonth() {
    const today = getTodayIso();
    const parts = today.split("-").map(Number);
    return { year: parts[0], month: parts[1] };
  }

  function formatDateBr(iso) {
    if (typeof iso !== "string") return "—";
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return iso;
    return m[3] + "/" + m[2] + "/" + m[1];
  }

  function formatDateShortBr(iso) {
    if (!isValidIsoDate(iso)) return "—";
    const parts = iso.trim().split("-");
    return parts[2] + "/" + parts[1];
  }

  function formatTimestampBr(isoTimestamp, includeYear) {
    if (typeof isoTimestamp !== "string" || !isoTimestamp.trim()) return "";
    const dt = new Date(isoTimestamp);
    if (!Number.isFinite(dt.getTime())) return "";
    const dd = String(dt.getDate()).padStart(2, "0");
    const mo = String(dt.getMonth() + 1).padStart(2, "0");
    const yy = dt.getFullYear();
    const hh = String(dt.getHours()).padStart(2, "0");
    const mm = String(dt.getMinutes()).padStart(2, "0");
    return includeYear
      ? dd + "/" + mo + "/" + yy + " às " + hh + ":" + mm
      : dd + "/" + mo + " " + hh + ":" + mm;
  }

  function getCurrentWeekday() {
    // JS getDay(): 0 = Sun, 1 = Mon ... 6 = Sat
    return new Date().getDay();
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "#6366f1").replace("#", "");
    if (clean.length !== 6) return "rgba(99, 102, 241, " + alpha + ")";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
      return "rgba(99, 102, 241, " + alpha + ")";
    }
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
  }

  function pickNextColor(existingSubjects) {
    const used = new Set((existingSubjects || []).map(s => s.color));
    for (let i = 0; i < SUBJECT_COLORS.length; i++) {
      if (!used.has(SUBJECT_COLORS[i].hex)) return SUBJECT_COLORS[i].hex;
    }
    const idx = (existingSubjects || []).length % SUBJECT_COLORS.length;
    return SUBJECT_COLORS[idx].hex;
  }

  function showToast(message, type) {
    const toastType = type || "info";
    const container = document.getElementById("toastContainer");
    if (!container) return;
    // Evita acúmulo excessivo de toasts transitórios em cliques rápidos (preservando aviso de atualização do SW)
    const transientToasts = container.querySelectorAll(".toast:not(#swUpdateToast)");
    if (transientToasts.length >= 4) {
      for (let i = 0; i <= transientToasts.length - 4; i++) {
        transientToasts[i].remove();
      }
    }
    const el = document.createElement("div");
    el.className = "toast " + toastType;
    const dotColor = toastType === "success" ? "#34d399" : toastType === "error" ? "#f87171" : "#818cf8";
    el.innerHTML =
      '<span style="width:8px;height:8px;border-radius:50%;background:' + dotColor + ';flex-shrink:0;"></span>' +
      '<span>' + escapeHtml(message) + '</span>';
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 180ms ease";
      setTimeout(() => el.remove(), 200);
    }, 3300);
  }

  const openModalStack = [];
  const modalCloseHooks = {};
  const modalReturnFocus = {};
  let confirmDismissCallback = null;

  function canAutoFocusModalField() {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  function focusIfDesktop(targetOrId, delayMs) {
    if (!canAutoFocusModalField()) return;
    const delay = typeof delayMs === "number" ? delayMs : 40;
    setTimeout(() => {
      const el = typeof targetOrId === "string" ? document.getElementById(targetOrId) : targetOrId;
      if (el && typeof el.focus === "function" && !el.disabled && el.isConnected) {
        el.focus();
      }
    }, delay);
  }

  function syncBodyModalLock() {
    if (typeof document === "undefined" || !document.body) return;
    const hasOpenModal = Boolean(document.querySelector(".modal-backdrop.open"));
    const mobileSheet = document.getElementById("mobileNavSheetBackdrop");
    const hasOpenSheet = Boolean(mobileSheet && mobileSheet.classList.contains("open"));
    document.body.classList.toggle("modal-open", hasOpenModal || hasOpenSheet);
  }

  function setModalCloseHook(id, fn) {
    if (!id) return;
    if (typeof fn === "function") {
      modalCloseHooks[id] = fn;
    } else {
      delete modalCloseHooks[id];
    }
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!el.classList.contains("open") && document.activeElement && document.activeElement !== document.body) {
      modalReturnFocus[id] = document.activeElement;
    }
    const idx = openModalStack.indexOf(id);
    if (idx >= 0) openModalStack.splice(idx, 1);
    openModalStack.push(id);
    el.classList.add("open");
    syncBodyModalLock();
  }

  function closeModal(id, reason) {
    const el = document.getElementById(id);
    const idx = openModalStack.indexOf(id);
    if (idx >= 0) openModalStack.splice(idx, 1);
    const returnEl = modalReturnFocus[id];
    delete modalReturnFocus[id];
    if (!el) {
      syncBodyModalLock();
      return;
    }
    const wasOpen = el.classList.contains("open");
    el.classList.remove("open");
    syncBodyModalLock();
    if (!wasOpen) return;

    if (id === "confirmModalBackdrop" && reason !== "action" && typeof confirmDismissCallback === "function") {
      const dismissFn = confirmDismissCallback;
      confirmDismissCallback = null;
      try {
        dismissFn(reason || "dismiss");
      } catch (err) {
        console.error("Erro em onDismiss do modal de confirmação:", err);
      }
    } else if (id === "confirmModalBackdrop") {
      confirmDismissCallback = null;
    }

    if (typeof modalCloseHooks[id] === "function") {
      try {
        modalCloseHooks[id](reason || "dismiss");
      } catch (err) {
        console.error("Erro em hook de fechamento do modal:", err);
      }
    }

    if (canAutoFocusModalField() && !document.querySelector(".modal-backdrop.open") && returnEl && returnEl.isConnected && typeof returnEl.focus === "function") {
      try {
        returnEl.focus();
      } catch (err) {
        // Ignore focus restore errors
      }
    }
  }

  function closeTopModal() {
    while (openModalStack.length > 0) {
      const topId = openModalStack[openModalStack.length - 1];
      const el = document.getElementById(topId);
      if (el && el.classList.contains("open")) {
        closeModal(topId, "escape");
        return true;
      }
      openModalStack.pop();
    }
    const openModals = document.querySelectorAll(".modal-backdrop.open");
    if (openModals.length > 0) {
      const last = openModals[openModals.length - 1];
      if (last.id) {
        closeModal(last.id, "escape");
      } else {
        last.classList.remove("open");
      }
      return true;
    }
    return false;
  }

  function bindCloseModalButtons(scope) {
    (scope || document).querySelectorAll("[data-close-modal]").forEach(btn => {
      btn.addEventListener("click", () => {
        closeModal(btn.getAttribute("data-close-modal"), "dismiss");
      });
    });
  }

  function openConfirmModal(opts) {
    const titleEl = document.getElementById("confirmModalTitle");
    const bodyEl = document.getElementById("confirmModalBody");
    const footerEl = document.getElementById("confirmModalFooter");
    titleEl.textContent = opts.title || "Confirmar ação";
    bodyEl.innerHTML = opts.bodyHtml || "";
    footerEl.innerHTML = "";
    confirmDismissCallback = typeof opts.onDismiss === "function" ? opts.onDismiss : null;

    const buttons = opts.buttons || [
      { label: "Cancelar", className: "btn btn-secondary", close: true }
    ];

    buttons.forEach(cfg => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = cfg.className || "btn btn-secondary";
      btn.textContent = cfg.label;
      if (cfg.id) btn.id = cfg.id;
      btn.addEventListener("click", () => {
        confirmDismissCallback = null;
        if (typeof cfg.onClick === "function") cfg.onClick();
        if (cfg.close !== false) closeModal("confirmModalBackdrop", "action");
      });
      footerEl.appendChild(btn);
    });

    openModal("confirmModalBackdrop");
  }

  window.PortalApp.Utils = {
    EPSILON,
    SUBJECT_COLORS,
    DAYS,
    EVENT_TYPES,
    HOLIDAY_CATEGORIES,
    MONTH_NAMES,
    getDayShort,
    getDayLabel,
    getEventTypeLabel,
    getHolidayCategoryLabel,
    generateId,
    escapeHtml,
    isSafeHttpUrl,
    parseDecimal,
    autoFormatGradeString,
    bindAutoGradeInput,
    formatGrade,
    formatWeight,
    roundCurrency,
    parseCurrency,
    formatCurrency,
    formatCurrencyInput,
    timeToMinutes,
    minutesToTime,
    formatDuration,
    getTodayIso,
    isValidIsoDate,
    diffDaysIso,
    addDaysIso,
    getIsoWeekdayNumber,
    getIsoWeekdayShort,
    getMonthRangeIso,
    getCurrentYearMonth,
    formatDateBr,
    formatDateShortBr,
    formatTimestampBr,
    getCurrentWeekday,
    hexToRgba,
    pickNextColor,
    showToast,
    canAutoFocusModalField,
    focusIfDesktop,
    syncBodyModalLock,
    setModalCloseHook,
    openModal,
    closeModal,
    closeTopModal,
    bindCloseModalButtons,
    openConfirmModal
  };
})();
