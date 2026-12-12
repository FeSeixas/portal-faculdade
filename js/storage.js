(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};
  const U = window.PortalApp.Utils;

  const STORAGE_KEY = "portal_faculdade_v1";
  const LEGACY_STORAGE_KEY = "calculadora_medias_v1";
  const SYNC_META_KEY = "portal_faculdade_sync_meta_v1";

  const firebaseConfig = {
    apiKey: "AIzaSyDYIYU0J2Ce8aVs0i0Nxktwz02PgCVs8wc",
    authDomain: "portal-faculdade-cad70.firebaseapp.com",
    projectId: "portal-faculdade-cad70",
    storageBucket: "portal-faculdade-cad70.firebasestorage.app",
    messagingSenderId: "1002486519890",
    appId: "1:1002486519890:web:a9f68776cb9e066940278b"
  };

  const CLOUD_WRITE_DEBOUNCE_MS = 700;

  // ============================
  // Default Transport & UFRRJ Holidays (2026 & 2027)
  // Extraído dos PDFs em referencias/ (Deliberação nº 461/2026-CEPE — Campus Seropédica)
  // ============================
  const DEFAULT_TRANSPORT_CARDS = [
    {
      id: "card_jae",
      name: "Jaé (Municipal Rio)",
      color: "#0ea5e9",
      balance: 0,
      active: true
    },
    {
      id: "card_riocard_739",
      name: "RiocardMais / Intermunicipal (Linha 739)",
      color: "#f59e0b",
      balance: 0,
      active: true
    }
  ];

  const DEFAULT_TRANSPORT_LEGS = [
    {
      id: "leg_jae_ida",
      name: "Casa → Rodoviária de Campo Grande",
      fare: 5.00,
      cardId: "card_jae",
      active: true
    },
    {
      id: "leg_jae_volta",
      name: "Rodoviária de Campo Grande → Casa",
      fare: 5.00,
      cardId: "card_jae",
      active: true
    },
    {
      id: "leg_739_ida",
      name: "Rodoviária de Campo Grande → UFRRJ Seropédica",
      fare: 7.40,
      cardId: "card_riocard_739",
      active: true
    },
    {
      id: "leg_739_volta",
      name: "UFRRJ Seropédica → Rodoviária de Campo Grande",
      fare: 7.40,
      cardId: "card_riocard_739",
      active: true
    }
  ];

  const DEFAULT_UFRRJ_HOLIDAYS = [
    // 2026 (Feriados nacionais, estaduais RJ e fixos de Seropédica / Rio de Janeiro)
    { id: "hol_2026_01_01", date: "2026-01-01", name: "Confraternização Universal", category: "national", noClass: true },
    { id: "hol_2026_01_20", date: "2026-01-20", name: "São Sebastião (Padroeiro do Rio de Janeiro)", category: "rio", noClass: false },
    { id: "hol_2026_02_17", date: "2026-02-17", name: "Carnaval (Feriado Estadual RJ)", category: "state_rj", noClass: true },
    { id: "hol_2026_04_03", date: "2026-04-03", name: "Paixão de Cristo", category: "national", noClass: true },
    { id: "hol_2026_04_21", date: "2026-04-21", name: "Tiradentes", category: "national", noClass: true },
    { id: "hol_2026_04_23", date: "2026-04-23", name: "Dia de São Jorge", category: "state_rj", noClass: true },
    { id: "hol_2026_05_01", date: "2026-05-01", name: "Dia do Trabalho", category: "national", noClass: true },
    { id: "hol_2026_06_04", date: "2026-06-04", name: "Corpus Christi", category: "national", noClass: true },
    { id: "hol_2026_09_07", date: "2026-09-07", name: "Independência do Brasil", category: "national", noClass: true },
    { id: "hol_2026_10_01", date: "2026-10-01", name: "Padroeira de Seropédica", category: "seropedica", noClass: true },
    { id: "hol_2026_10_12", date: "2026-10-12", name: "Nossa Senhora Aparecida / Emancipação de Seropédica", category: "national", noClass: true },
    { id: "hol_2026_11_02", date: "2026-11-02", name: "Finados", category: "national", noClass: true },
    { id: "hol_2026_11_15", date: "2026-11-15", name: "Proclamação da República", category: "national", noClass: true },
    { id: "hol_2026_11_20", date: "2026-11-20", name: "Dia da Consciência Negra", category: "national", noClass: true },
    { id: "hol_2026_12_25", date: "2026-12-25", name: "Natal", category: "national", noClass: true },

    // 2027 (Calendário Acadêmico UFRRJ 2027 — Deliberação nº 461/2026-CEPE — Campus Seropédica)
    { id: "hol_2027_01_01", date: "2027-01-01", name: "Confraternização Universal", category: "national", noClass: true },
    { id: "hol_2027_01_20", date: "2027-01-20", name: "São Sebastião (Padroeiro do Rio de Janeiro)", category: "rio", noClass: false },
    { id: "hol_2027_02_09", date: "2027-02-09", name: "Carnaval (Feriado Estadual RJ)", category: "state_rj", noClass: true },
    { id: "hol_2027_03_26", date: "2027-03-26", name: "Paixão de Cristo", category: "national", noClass: true },
    { id: "hol_2027_04_02", date: "2027-04-02", name: "Adoração de Cristo (Feriado Municipal em Seropédica)", category: "seropedica", noClass: true },
    { id: "hol_2027_04_21", date: "2027-04-21", name: "Tiradentes", category: "national", noClass: true },
    { id: "hol_2027_04_23", date: "2027-04-23", name: "Dia de São Jorge", category: "state_rj", noClass: true },
    { id: "hol_2027_05_01", date: "2027-05-01", name: "Dia do Trabalho", category: "national", noClass: true },
    { id: "hol_2027_05_27", date: "2027-05-27", name: "Corpus Christi (Feriado/Ponto Facultativo MGI)", category: "ufrrj", noClass: true },
    { id: "hol_2027_06_24", date: "2027-06-24", name: "Dia Excluído Institucional — Copa Feminina (1ª Rodada)", category: "ufrrj", noClass: true },
    { id: "hol_2027_06_29", date: "2027-06-29", name: "Dia Excluído Institucional — Copa Feminina (2ª Rodada)", category: "ufrrj", noClass: true },
    { id: "hol_2027_09_07", date: "2027-09-07", name: "Independência do Brasil", category: "national", noClass: true },
    { id: "hol_2027_10_01", date: "2027-10-01", name: "Padroeira de Seropédica", category: "seropedica", noClass: true },
    { id: "hol_2027_10_11", date: "2027-10-11", name: "Ponto Facultativo UFRRJ", category: "ufrrj", noClass: true },
    { id: "hol_2027_10_12", date: "2027-10-12", name: "Nossa Senhora Aparecida / Emancipação de Seropédica", category: "national", noClass: true },
    { id: "hol_2027_11_02", date: "2027-11-02", name: "Finados", category: "national", noClass: true },
    { id: "hol_2027_11_15", date: "2027-11-15", name: "Proclamação da República", category: "national", noClass: true },
    { id: "hol_2027_11_20", date: "2027-11-20", name: "Dia da Consciência Negra", category: "national", noClass: true },
    { id: "hol_2027_12_25", date: "2027-12-25", name: "Natal", category: "national", noClass: true }
  ];

  const DEFAULT_COURSE_PROGRESS_TARGETS = {
    electiveTargetHours: 150,
    complementaryTargetHours: 200,
    extensionTargetHours: 390
  };

  const MAX_NEWS_SAVED_IDS = 150;
  const MAX_NEWS_READ_IDS = 250;

  function createDefaultTransportState() {
    return {
      monthlyAllowance: 0,
      cards: DEFAULT_TRANSPORT_CARDS.map(c => Object.assign({}, c)),
      legs: DEFAULT_TRANSPORT_LEGS.map(l => Object.assign({}, l)),
      holidays: DEFAULT_UFRRJ_HOLIDAYS.map(h => Object.assign({}, h))
    };
  }

  function createDefaultCourseProgressState() {
    return {
      manualCompletedCodes: [],
      complementaryHours: 0,
      complementaryTargetHours: DEFAULT_COURSE_PROGRESS_TARGETS.complementaryTargetHours,
      extensionExtraHours: 0,
      extensionTargetHours: DEFAULT_COURSE_PROGRESS_TARGETS.extensionTargetHours,
      electiveTargetHours: DEFAULT_COURSE_PROGRESS_TARGETS.electiveTargetHours
    };
  }

  function createDefaultNewsPrefsState() {
    return {
      savedIds: [],
      readIds: []
    };
  }

  function suggestNextSemesterName(semesters) {
    const list = Array.isArray(semesters) ? semesters : [];
    let bestYear = null;
    let bestHalf = null;
    list.forEach(sem => {
      if (!sem || typeof sem.name !== "string") return;
      const m = sem.name.match(/(\d{4})\s*[.\-/]\s*([12])/);
      if (!m) return;
      const y = parseInt(m[1], 10);
      const h = parseInt(m[2], 10);
      if (bestYear === null || y > bestYear || (y === bestYear && h > bestHalf)) {
        bestYear = y;
        bestHalf = h;
      }
    });
    if (bestYear !== null) {
      return bestHalf === 1 ? (bestYear + ".2") : ((bestYear + 1) + ".1");
    }
    const now = new Date();
    const curY = now.getFullYear();
    const curHalf = now.getMonth() < 6 ? 1 : 2;
    return curHalf === 1 ? (curY + ".2") : ((curY + 1) + ".1");
  }

  function createDefaultEnrollmentPlannerState(semesters) {
    return {
      targetSemesterName: suggestNextSemesterName(semesters),
      startDate: "",
      endDate: "",
      items: []
    };
  }

  const currentYM = U.getCurrentYearMonth();

  const DEFAULT_ACTIVE_TAB = "semesters";
  const VALID_TABS = ["semesters", "calendar", "absences", "grades", "events", "transport", "progress", "news"];

  const state = {
    version: 1,
    activeTab: DEFAULT_ACTIVE_TAB,
    activeSemesterId: null,
    selectedGradeSubjectId: null,
    lastBackupAt: null,
    semesters: [],
    transport: createDefaultTransportState(),
    courseProgress: createDefaultCourseProgressState(),
    certificates: [],
    enrollmentPlanner: createDefaultEnrollmentPlannerState(),
    newsPrefs: createDefaultNewsPrefsState()
  };

  const uiState = {
    // Semesters & Enrollment Planner transient state (never synced to Firestore)
    semestersSubTab: "current", // "current" | "planner"
    plannerSearch: "",
    plannerShowAllCatalog: false,
    plannerMobileDay: (U.getCurrentWeekday() >= 1 && U.getCurrentWeekday() <= 6) ? U.getCurrentWeekday() : 1,
    // Grades tab transient state
    newEntryType: "exam",
    newWorkMode: "attach_exam",
    newTargetExamId: "",
    draftTitle: "",
    draftValue: "",
    draftWeight: "1",
    entryFilter: "all",
    simWeights: {},
    simModes: {}, // subjectId -> "auto" | "optativa" | "extra"
    crGoalTarget: "7,0",
    crGoalHours: "300",
    // Calendar mobile selected day (1..6)
    mobileCalendarDay: (U.getCurrentWeekday() >= 1 && U.getCurrentWeekday() <= 6) ? U.getCurrentWeekday() : 1,
    // Absences tab transient highlight
    focusAbsenceSubjectId: null,
    // Events tab transient filters
    eventFilterStatus: "all",
    eventFilterSubjectId: "all",
    eventFilterType: "all",
    // Transport & Holidays tab transient state
    transportSubTab: "calculator", // "calculator" | "holidays"
    transportPeriodMode: "rest_of_month", // "rest_of_month" | "specific_month" | "rest_of_semester" | "full_semester" | "custom"
    transportMonthYear: currentYM.year,
    transportMonthNum: currentYM.month,
    transportCustomStart: U.getTodayIso(),
    transportCustomEnd: (U.getMonthRangeIso(currentYM.year, currentYM.month) || { endDate: U.getTodayIso() }).endDate,
    transportManualDaysEnabled: false,
    transportManualDays: [1, 2, 3, 4, 5],
    holidayFilterYear: "all",
    holidayFilterCategory: "all",
    holidayFilterOnlyClassDays: false,
    // Course Progress tab transient state (never synced to Firestore)
    progressSearch: "",
    progressFilterStatus: "all", // "all" | "available" | "in_progress" | "approved" | "blocked"
    progressFilterType: "all", // "all" | "mandatory" | "elective" | "extension"
    progressCollapsedGroups: {},
    progressEditingTargets: false,
    certFilterCategory: "all", // "all" | "complementar" | "extensao"
    // News tab transient filters (never synced to Firestore)
    newsSearch: "",
    newsFilterSource: "all",
    newsFilterTag: "all",
    newsFilterView: "all" // "all" | "unread" | "saved" | "vigente"
  };

  function captureNewEntryDraft() {
    const t = document.getElementById("newEntryTitle");
    const v = document.getElementById("newEntryValue");
    const w = document.getElementById("newEntryWeight");
    if (t) uiState.draftTitle = t.value;
    if (v) uiState.draftValue = v.value;
    if (w) uiState.draftWeight = w.value;
  }

  function clearNewEntryDraft() {
    uiState.draftTitle = "";
    uiState.draftValue = "";
    uiState.draftWeight = "1";
  }

  function resetTransientTabState() {
    clearNewEntryDraft();
    uiState.entryFilter = "all";
    uiState.simWeights = {};
    uiState.simModes = {};
    uiState.eventFilterSubjectId = "all";
    uiState.focusAbsenceSubjectId = null;
  }

  // ============================
  // Sanitizers
  // ============================
  function sanitizeEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    const validTypes = ["exam", "extra_avg", "work", "optativa"];
    const type = validTypes.includes(raw.type) ? raw.type : "exam";
    const title = String(raw.title || "").trim() || (type === "optativa" ? "Prova Optativa" : "Sem título");
    const value = U.parseDecimal(raw.value);
    if (!Number.isFinite(value) || value < 0) return null;

    const base = {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("ent"),
      type,
      title,
      value
    };

    if (type === "exam") {
      const w = U.parseDecimal(raw.weight);
      base.weight = Number.isFinite(w) && w > 0 ? w : 1;
    } else if (type === "work") {
      base.workMode = raw.workMode === "attach_exam" ? "attach_exam" : "common";
      if (base.workMode === "attach_exam") {
        base.targetExamId = typeof raw.targetExamId === "string" ? raw.targetExamId : "";
        base.weight = 1;
      } else {
        const w = U.parseDecimal(raw.weight);
        base.weight = Number.isFinite(w) && w > 0 ? w : 1;
        base.targetExamId = "";
      }
    }
    return base;
  }

  function sanitizeSchedule(raw) {
    if (!raw || typeof raw !== "object") return null;
    const day = parseInt(raw.day, 10);
    if (!Number.isFinite(day) || day < 1 || day > 6) return null;
    const startMin = U.timeToMinutes(raw.start);
    const endMin = U.timeToMinutes(raw.end);
    if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) return null;
    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("sch"),
      day,
      start: U.minutesToTime(startMin),
      end: U.minutesToTime(endMin)
    };
  }

  function sanitizeAbsence(raw) {
    if (!raw || typeof raw !== "object") return null;
    const dur = Math.round(Number(raw.durationMinutes));
    if (!Number.isFinite(dur) || dur <= 0) return null;
    const date = typeof raw.date === "string" && U.isValidIsoDate(raw.date)
      ? raw.date.trim()
      : U.getTodayIso();
    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("abs"),
      date,
      durationMinutes: dur,
      scheduleLabel: String(raw.scheduleLabel || "Manual").trim(),
      note: String(raw.note || "").trim()
    };
  }

  function sanitizeSubject(raw, indexFallback) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name || "").trim();
    if (!name) return null;

    const minAvg = U.parseDecimal(raw.minAverage);
    const minAverage = Number.isFinite(minAvg) && minAvg > 0 && minAvg <= 10 ? minAvg : 5.0;

    const rawTotalEvals = parseInt(raw.totalEvaluations, 10);
    const totalEvaluations = Number.isFinite(rawTotalEvals) && rawTotalEvals >= 1 && rawTotalEvals <= 30 ? rawTotalEvals : 2;

    const rawWorkload = U.parseDecimal(raw.workloadHours);
    const workloadHours = Number.isFinite(rawWorkload) && rawWorkload >= 1 && rawWorkload <= 500 ? rawWorkload : 60;

    const rawMaxAbs = U.parseDecimal(raw.maxAbsencePercent);
    const maxAbsencePercent = Number.isFinite(rawMaxAbs) && rawMaxAbs >= 0 && rawMaxAbs <= 100 ? rawMaxAbs : 25;

    const rawDefaultDur = parseInt(raw.defaultClassMinutes, 10);
    const defaultClassMinutes = Number.isFinite(rawDefaultDur) && rawDefaultDur >= 15 && rawDefaultDur <= 600 ? rawDefaultDur : 100;

    const color = typeof raw.color === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.color)
      ? raw.color
      : U.SUBJECT_COLORS[(indexFallback || 0) % U.SUBJECT_COLORS.length].hex;

    const capAtTen = raw.capAtTen !== undefined ? Boolean(raw.capAtTen) : true;

    const rawSanitizedEntries = (Array.isArray(raw.entries) ? raw.entries : []).map(sanitizeEntry).filter(Boolean);
    let seenOptativa = false;
    const entries = rawSanitizedEntries.filter(e => {
      if (e.type === "optativa") {
        if (seenOptativa) return false;
        seenOptativa = true;
      }
      return true;
    });
    const examIds = new Set(entries.filter(e => e.type === "exam").map(e => e.id));
    entries.forEach(e => {
      if (e.type === "work" && e.workMode === "attach_exam" && !examIds.has(e.targetExamId)) {
        e.workMode = "common";
        e.targetExamId = "";
        e.weight = e.weight > 0 ? e.weight : 1;
      }
    });

    const schedules = (Array.isArray(raw.schedules) ? raw.schedules : []).map(sanitizeSchedule).filter(Boolean);
    const absences = (Array.isArray(raw.absences) ? raw.absences : []).map(sanitizeAbsence).filter(Boolean);

    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("sub"),
      name,
      code: String(raw.code || "").trim(),
      professor: String(raw.professor || "").trim(),
      room: String(raw.room || "").trim(),
      color,
      workloadHours,
      maxAbsencePercent,
      defaultClassMinutes,
      totalEvaluations,
      minAverage,
      capAtTen,
      schedules,
      absences,
      entries
    };
  }

  function sanitizeEvent(raw, validSubjectIds) {
    if (!raw || typeof raw !== "object") return null;
    const title = String(raw.title || "").trim();
    if (!title) return null;
    const date = typeof raw.date === "string" ? raw.date.trim() : "";
    if (!U.isValidIsoDate(date)) return null;

    const validTypes = U.EVENT_TYPES.map(t => t.id);
    const type = validTypes.includes(raw.type) ? raw.type : "other";

    let time = "";
    if (typeof raw.time === "string" && raw.time.trim()) {
      const mins = U.timeToMinutes(raw.time.trim());
      if (Number.isFinite(mins)) time = U.minutesToTime(mins);
    }

    let subjectId = typeof raw.subjectId === "string" ? raw.subjectId.trim() : "";
    if (subjectId && validSubjectIds && !validSubjectIds.has(subjectId)) {
      subjectId = "";
    }

    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("evt"),
      title,
      type,
      subjectId,
      date,
      time,
      note: String(raw.note || "").trim(),
      completed: Boolean(raw.completed)
    };
  }

  function sanitizeSemester(raw) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name || "").trim();
    if (!name) return null;
    const rawSubjects = Array.isArray(raw.subjects) ? raw.subjects : [];
    const subjects = rawSubjects.map((s, idx) => sanitizeSubject(s, idx)).filter(Boolean);
    const subjectIds = new Set(subjects.map(s => s.id));

    let startDate = typeof raw.startDate === "string" && U.isValidIsoDate(raw.startDate) ? raw.startDate.trim() : "";
    let endDate = typeof raw.endDate === "string" && U.isValidIsoDate(raw.endDate) ? raw.endDate.trim() : "";
    if (!startDate || !endDate || U.diffDaysIso(startDate, endDate) < 0) {
      startDate = "";
      endDate = "";
    }

    const rawEvents = Array.isArray(raw.events) ? raw.events : [];
    const events = rawEvents.map(ev => sanitizeEvent(ev, subjectIds)).filter(Boolean);

    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("sem"),
      name,
      startDate,
      endDate,
      subjects,
      events
    };
  }

  function sanitizeTransportCard(raw, indexFallback) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name || "").trim();
    if (!name) return null;
    const parsedBal = U.parseCurrency(raw.balance);
    const balance = Number.isFinite(parsedBal) && parsedBal >= 0 ? U.roundCurrency(parsedBal) : 0;
    const color = typeof raw.color === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.color)
      ? raw.color
      : U.SUBJECT_COLORS[(indexFallback || 0) % U.SUBJECT_COLORS.length].hex;
    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("card"),
      name,
      color,
      balance,
      active: raw.active !== undefined ? Boolean(raw.active) : true
    };
  }

  function sanitizeTransportLeg(raw, validCardIds) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name || "").trim();
    if (!name) return null;
    const parsedFare = U.parseCurrency(raw.fare);
    if (!Number.isFinite(parsedFare) || parsedFare < 0) return null;
    const cardId = typeof raw.cardId === "string" ? raw.cardId.trim() : "";
    if (!cardId || (validCardIds && !validCardIds.has(cardId))) return null;
    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("leg"),
      name,
      fare: U.roundCurrency(parsedFare),
      cardId,
      active: raw.active !== undefined ? Boolean(raw.active) : true
    };
  }

  function sanitizeHoliday(raw) {
    if (!raw || typeof raw !== "object") return null;
    const date = typeof raw.date === "string" ? raw.date.trim() : "";
    if (!U.isValidIsoDate(date)) return null;
    const name = String(raw.name || "").trim();
    if (!name) return null;
    const validCats = U.HOLIDAY_CATEGORIES.map(c => c.id);
    const category = validCats.includes(raw.category) ? raw.category : "suspension";
    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("hol"),
      date,
      name,
      category,
      noClass: raw.noClass !== undefined ? Boolean(raw.noClass) : true
    };
  }

  function sanitizeTransport(raw) {
    if (!raw || typeof raw !== "object") return createDefaultTransportState();
    const parsedAllow = U.parseCurrency(raw.monthlyAllowance);
    const monthlyAllowance = Number.isFinite(parsedAllow) && parsedAllow >= 0 ? U.roundCurrency(parsedAllow) : 0;

    const cards = Array.isArray(raw.cards)
      ? raw.cards.map((c, idx) => sanitizeTransportCard(c, idx)).filter(Boolean)
      : DEFAULT_TRANSPORT_CARDS.map(c => Object.assign({}, c));
    const cardIds = new Set(cards.map(c => c.id));

    const legs = Array.isArray(raw.legs)
      ? raw.legs.map(l => sanitizeTransportLeg(l, cardIds)).filter(Boolean)
      : (Array.isArray(raw.cards) ? [] : DEFAULT_TRANSPORT_LEGS.map(l => Object.assign({}, l)));

    const holidays = Array.isArray(raw.holidays)
      ? raw.holidays.map(sanitizeHoliday).filter(Boolean)
      : DEFAULT_UFRRJ_HOLIDAYS.map(h => Object.assign({}, h));

    return {
      monthlyAllowance,
      cards,
      legs,
      holidays
    };
  }

  function sanitizeCourseProgress(raw) {
    const def = createDefaultCourseProgressState();
    if (!raw || typeof raw !== "object") return def;

    const seen = new Set();
    const manualCompletedCodes = [];
    if (Array.isArray(raw.manualCompletedCodes)) {
      raw.manualCompletedCodes.forEach(item => {
        const code = String(item || "").trim().toUpperCase().replace(/\s+/g, "");
        if (code && !seen.has(code)) {
          seen.add(code);
          manualCompletedCodes.push(code);
        }
      });
    }

    function cleanHours(val, fallback) {
      const n = U.parseDecimal(val);
      if (!Number.isFinite(n) || n < 0 || n > 10000) return fallback;
      return Math.round(n * 10) / 10;
    }

    return {
      manualCompletedCodes,
      complementaryHours: cleanHours(raw.complementaryHours, def.complementaryHours),
      complementaryTargetHours: cleanHours(raw.complementaryTargetHours, def.complementaryTargetHours),
      extensionExtraHours: cleanHours(raw.extensionExtraHours, def.extensionExtraHours),
      extensionTargetHours: cleanHours(raw.extensionTargetHours, def.extensionTargetHours),
      electiveTargetHours: cleanHours(raw.electiveTargetHours, def.electiveTargetHours)
    };
  }

  function sanitizeCertificate(raw) {
    if (!raw || typeof raw !== "object") return null;
    const title = String(raw.title || "").trim().slice(0, 120);
    if (!title) return null;

    const category = raw.category === "extensao" ? "extensao" : "complementar";
    const parsedHours = U.parseDecimal(raw.hours);
    if (!Number.isFinite(parsedHours) || parsedHours <= 0 || parsedHours > 5000) return null;
    const hours = Math.round(parsedHours * 10) / 10;

    const rawDate = typeof raw.date === "string" ? raw.date.trim() : "";
    const date = U.isValidIsoDate(rawDate) ? rawDate : "";

    const rawInstitution = typeof raw.institution === "string"
      ? raw.institution
      : (typeof raw.event === "string" ? raw.event : "");
    const institution = rawInstitution.trim().slice(0, 120);

    const rawUrl = typeof raw.url === "string" ? raw.url.trim().slice(0, 600) : "";
    const url = U.isSafeHttpUrl(rawUrl) ? rawUrl : "";

    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("cert"),
      title,
      category,
      hours,
      date,
      institution,
      url
    };
  }

  function sanitizeCertificates(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = sanitizeCertificate(rawList[i]);
      if (!item) continue;
      if (seen.has(item.id)) {
        item.id = U.generateId("cert");
      }
      seen.add(item.id);
      out.push(item);
    }
    return out;
  }

  function buildLegacyCertificatesFromCourseProgress(cp) {
    const out = [];
    if (!cp || typeof cp !== "object") return out;
    const compH = U.parseDecimal(cp.complementaryHours);
    if (Number.isFinite(compH) && compH > 0) {
      out.push({
        id: "cert_legacy_complementar",
        title: "Horas complementares anteriores",
        category: "complementar",
        hours: Math.round(compH * 10) / 10,
        date: "",
        institution: "Registro anterior migrado",
        url: ""
      });
    }
    const extH = U.parseDecimal(cp.extensionExtraHours);
    if (Number.isFinite(extH) && extH > 0) {
      out.push({
        id: "cert_legacy_extensao",
        title: "Horas extras de extensão anteriores",
        category: "extensao",
        hours: Math.round(extH * 10) / 10,
        date: "",
        institution: "Registro anterior migrado",
        url: ""
      });
    }
    return out;
  }

  function syncCourseProgressHoursFromCertificates(cp, certificates) {
    if (!cp || typeof cp !== "object" || !Array.isArray(certificates)) return cp;
    let compSum = 0;
    let extSum = 0;
    for (let i = 0; i < certificates.length; i++) {
      const c = certificates[i];
      if (!c) continue;
      const h = Number(c.hours) || 0;
      if (h <= 0) continue;
      if (c.category === "extensao") extSum += h;
      else compSum += h;
    }
    cp.complementaryHours = Math.round(compSum * 10) / 10;
    cp.extensionExtraHours = Math.round(extSum * 10) / 10;
    return cp;
  }

  function sanitizePlannerItem(raw, indexFallback) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name || "").trim().slice(0, 100);
    if (!name) return null;

    const rawHours = raw.workloadHours !== undefined ? raw.workloadHours : raw.hours;
    const parsedHours = U.parseDecimal(rawHours);
    const workloadHours = Number.isFinite(parsedHours) && parsedHours >= 1 && parsedHours <= 500
      ? Math.round(parsedHours * 10) / 10
      : 60;

    const validTypes = ["Obrigatória", "Optativa", "Extensão", "Avulsa"];
    const type = validTypes.includes(raw.type) ? raw.type : "Avulsa";

    const color = typeof raw.color === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.color)
      ? raw.color
      : U.SUBJECT_COLORS[(indexFallback || 0) % U.SUBJECT_COLORS.length].hex;

    const rawMaxAbs = U.parseDecimal(raw.maxAbsencePercent);
    const maxAbsencePercent = Number.isFinite(rawMaxAbs) && rawMaxAbs >= 0 && rawMaxAbs <= 100 ? rawMaxAbs : 25;

    const rawTotalEvals = parseInt(raw.totalEvaluations, 10);
    const totalEvaluations = Number.isFinite(rawTotalEvals) && rawTotalEvals >= 1 && rawTotalEvals <= 30 ? rawTotalEvals : 2;

    const rawMinAvg = U.parseDecimal(raw.minAverage);
    const minAverage = Number.isFinite(rawMinAvg) && rawMinAvg > 0 && rawMinAvg <= 10 ? rawMinAvg : 5.0;

    const schedules = (Array.isArray(raw.schedules) ? raw.schedules : []).map(sanitizeSchedule).filter(Boolean);

    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : U.generateId("pln"),
      code: String(raw.code || "").trim().slice(0, 24),
      name,
      workloadHours,
      type,
      professor: String(raw.professor || "").trim().slice(0, 60),
      room: String(raw.room || "").trim().slice(0, 40),
      color,
      maxAbsencePercent,
      totalEvaluations,
      minAverage,
      capAtTen: raw.capAtTen !== undefined ? Boolean(raw.capAtTen) : true,
      schedules
    };
  }

  function sanitizeEnrollmentPlanner(raw, semestersFallback) {
    const def = createDefaultEnrollmentPlannerState(semestersFallback);
    if (!raw || typeof raw !== "object") return def;

    const targetSemesterName = String(raw.targetSemesterName || "").trim().slice(0, 40) || def.targetSemesterName;

    let startDate = typeof raw.startDate === "string" && U.isValidIsoDate(raw.startDate) ? raw.startDate.trim() : "";
    let endDate = typeof raw.endDate === "string" && U.isValidIsoDate(raw.endDate) ? raw.endDate.trim() : "";
    if (!startDate || !endDate || U.diffDaysIso(startDate, endDate) < 0) {
      startDate = "";
      endDate = "";
    }

    const seen = new Set();
    const items = [];
    if (Array.isArray(raw.items)) {
      raw.items.forEach((it, idx) => {
        const clean = sanitizePlannerItem(it, idx);
        if (!clean) return;
        if (seen.has(clean.id)) clean.id = U.generateId("pln");
        seen.add(clean.id);
        items.push(clean);
      });
    }

    return {
      targetSemesterName,
      startDate,
      endDate,
      items
    };
  }

  function sanitizeNewsPrefs(raw) {
    if (!raw || typeof raw !== "object") return createDefaultNewsPrefsState();

    function cleanIdList(arr, maxLen) {
      if (!Array.isArray(arr)) return [];
      const seen = new Set();
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const val = typeof arr[i] === "string" ? arr[i].trim() : "";
        if (val && val.length <= 80 && !seen.has(val)) {
          seen.add(val);
          out.push(val);
        }
      }
      return out.length > maxLen ? out.slice(out.length - maxLen) : out;
    }

    return {
      savedIds: cleanIdList(raw.savedIds, MAX_NEWS_SAVED_IDS),
      readIds: cleanIdList(raw.readIds, MAX_NEWS_READ_IDS)
    };
  }

  function restoreMissingDefaultHolidays() {
    if (!state.transport) state.transport = createDefaultTransportState();
    const existingIds = new Set((state.transport.holidays || []).map(h => h.id));
    const existingKeys = new Set(
      (state.transport.holidays || []).map(h => h.date + "::" + h.name.toLowerCase())
    );
    let addedCount = 0;
    DEFAULT_UFRRJ_HOLIDAYS.forEach(def => {
      const key = def.date + "::" + def.name.toLowerCase();
      if (!existingIds.has(def.id) && !existingKeys.has(key)) {
        state.transport.holidays.push(Object.assign({}, def));
        existingIds.add(def.id);
        existingKeys.add(key);
        addedCount++;
      }
    });
    return addedCount;
  }

  function cloneSubjectsWithFreshIds(subjects, subjectIdMapOut) {
    return subjects.map(sub => {
      const newSubId = U.generateId("sub");
      if (subjectIdMapOut && sub.id) {
        subjectIdMapOut[sub.id] = newSubId;
      }
      const examIdMap = {};
      const entriesPass1 = (sub.entries || []).map(e => {
        const newId = U.generateId("ent");
        if (e.type === "exam") examIdMap[e.id] = newId;
        return Object.assign({}, e, { id: newId });
      });
      const entriesPass2 = entriesPass1.map(e => {
        if (e.type === "work" && e.workMode === "attach_exam") {
          const mapped = examIdMap[e.targetExamId];
          if (mapped) return Object.assign({}, e, { targetExamId: mapped });
          return Object.assign({}, e, { workMode: "common", targetExamId: "", weight: 1 });
        }
        return e;
      });
      return {
        id: newSubId,
        name: sub.name,
        code: sub.code || "",
        professor: sub.professor || "",
        room: sub.room || "",
        color: sub.color,
        workloadHours: sub.workloadHours,
        maxAbsencePercent: sub.maxAbsencePercent,
        defaultClassMinutes: sub.defaultClassMinutes || 100,
        totalEvaluations: sub.totalEvaluations || 2,
        minAverage: sub.minAverage,
        capAtTen: sub.capAtTen,
        schedules: (sub.schedules || []).map(s => Object.assign({}, s, { id: U.generateId("sch") })),
        absences: (sub.absences || []).map(a => Object.assign({}, a, { id: U.generateId("abs") })),
        entries: entriesPass2
      };
    });
  }

  function cloneSemestersWithFreshIds(semesters) {
    return semesters.map(sem => {
      const subjectIdMap = {};
      const clonedSubjects = cloneSubjectsWithFreshIds(sem.subjects || [], subjectIdMap);
      const clonedEvents = (sem.events || []).map(ev => Object.assign({}, ev, {
        id: U.generateId("evt"),
        subjectId: ev.subjectId && subjectIdMap[ev.subjectId] ? subjectIdMap[ev.subjectId] : ""
      }));
      return {
        id: U.generateId("sem"),
        name: sem.name,
        startDate: sem.startDate || "",
        endDate: sem.endDate || "",
        subjects: clonedSubjects,
        events: clonedEvents
      };
    });
  }

  // ============================
  // Persistence (localStorage + Firebase Auth & Cloud Firestore)
  // ============================
  let firebaseAuth = null;
  let firebaseDb = null;
  let cloudSaveTimer = null;
  let syncSessionSeq = 0;
  let localDataChangeSeq = 0;
  let cloudSyncPaused = false;
  let pendingCloudConflict = null;
  let lastUploadedPayloadJson = "";
  let explicitSignInPending = false;
  let networkListenersBound = false;
  let hasHydratedCloudInSession = false;
  let firebaseSdkLoadPromise = null;
  const syncListeners = [];

  const FIREBASE_SDK_SCRIPTS = [
    "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js",
    "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js",
    "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js"
  ];

  function hasFirebaseSdk() {
    return Boolean(
      typeof window !== "undefined" &&
      typeof window.firebase !== "undefined" &&
      typeof window.firebase.initializeApp === "function" &&
      typeof window.firebase.auth === "function" &&
      typeof window.firebase.firestore === "function"
    );
  }

  function loadScriptTag(src, timeoutMs) {
    return new Promise((resolve) => {
      if (typeof document === "undefined" || !document.head) {
        resolve(false);
        return;
      }
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.onload = () => done(true);
      script.onerror = () => done(false);
      const timer = setTimeout(() => done(false), timeoutMs || 7000);
      document.head.appendChild(script);
    });
  }

  function ensureFirebaseSdkLoaded() {
    if (hasFirebaseSdk()) return Promise.resolve(true);
    if (isNavigatorOffline()) return Promise.resolve(false);
    if (firebaseSdkLoadPromise) return firebaseSdkLoadPromise;

    firebaseSdkLoadPromise = (async () => {
      for (let i = 0; i < FIREBASE_SDK_SCRIPTS.length; i++) {
        const ok = await loadScriptTag(FIREBASE_SDK_SCRIPTS[i], 7000);
        if (!ok) break;
      }
      return hasFirebaseSdk();
    })().finally(() => {
      firebaseSdkLoadPromise = null;
    });

    return firebaseSdkLoadPromise;
  }

  const syncMeta = {
    localUpdatedAt: 0,
    updatedAt: 0,
    lastSyncedUid: null,
    lastSyncedAt: 0,
    pendingCloudSync: false
  };

  const cloudState = {
    sdkAvailable: false,
    initialized: false,
    authReady: false,
    authBusy: false,
    user: null,
    syncStatus: "local", // "local" | "syncing" | "synced" | "offline" | "error"
    syncText: "Local • Salvo automaticamente",
    syncTitle: "Dados salvos localmente no navegador",
    lastError: null
  };

  function formatTimeHHMM(dateInput) {
    const dt = dateInput instanceof Date ? dateInput : new Date(dateInput || Date.now());
    if (!Number.isFinite(dt.getTime())) return "";
    const hh = String(dt.getHours()).padStart(2, "0");
    const mm = String(dt.getMinutes()).padStart(2, "0");
    return hh + ":" + mm;
  }

  function isNavigatorOffline() {
    return typeof navigator !== "undefined" && navigator.onLine === false;
  }

  function loadSyncMeta() {
    try {
      const raw = localStorage.getItem(SYNC_META_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      const rawLocalTs = Number.isFinite(Number(parsed.localUpdatedAt)) ? Number(parsed.localUpdatedAt) : 0;
      const rawUpdatedTs = Number.isFinite(Number(parsed.updatedAt)) ? Number(parsed.updatedAt) : 0;
      const bestTs = Math.max(rawLocalTs, rawUpdatedTs);
      syncMeta.localUpdatedAt = bestTs;
      syncMeta.updatedAt = bestTs;
      syncMeta.lastSyncedUid = typeof parsed.lastSyncedUid === "string" && parsed.lastSyncedUid.trim() ? parsed.lastSyncedUid.trim() : null;
      syncMeta.lastSyncedAt = Number.isFinite(Number(parsed.lastSyncedAt)) ? Number(parsed.lastSyncedAt) : 0;
      syncMeta.pendingCloudSync = Boolean(parsed.pendingCloudSync);
    } catch (err) {
      // Ignore malformed sync meta
    }
  }

  function saveSyncMeta() {
    syncMeta.updatedAt = Math.max(syncMeta.localUpdatedAt || 0, syncMeta.updatedAt || 0);
    syncMeta.localUpdatedAt = syncMeta.updatedAt;
    try {
      localStorage.setItem(SYNC_META_KEY, JSON.stringify(syncMeta));
    } catch (err) {
      // Ignore localStorage quota/availability errors for meta
    }
  }

  function applyOfflineStatus(customTitle, errorObj) {
    const hasPending = Boolean(syncMeta.pendingCloudSync);
    const text = hasPending
      ? "Offline • Alterações pendentes"
      : "Offline • Salvo no aparelho";
    const defaultTitle = hasPending
      ? "Sem conexão com a internet. Suas alterações estão salvas no aparelho e serão sincronizadas na nuvem assim que reconectar."
      : "Sem conexão com a internet. O portal continua funcionando com todos os dados salvos neste aparelho.";
    setSyncStatus("offline", text, customTitle || defaultTitle, errorObj || null);
  }

  function applyLocalOnlineStatus(customTitle, errorObj) {
    const localTime = syncMeta.localUpdatedAt ? formatTimeHHMM(syncMeta.localUpdatedAt) : "";
    const text = localTime ? ("Local • Salvo às " + localTime) : "Local • Salvo automaticamente";
    const defaultTitle = localTime
      ? ("Salvo localmente no navegador às " + localTime + ". Entre com Google para sincronizar na nuvem.")
      : "Modo local (sem login). Entre com Google para sincronizar entre dispositivos.";
    setSyncStatus("local", text, customTitle || defaultTitle, errorObj || null);
  }

  function bindNetworkListeners() {
    if (networkListenersBound || typeof window === "undefined") return;
    networkListenersBound = true;

    window.addEventListener("offline", () => {
      clearCloudSaveTimer();
      applyOfflineStatus();
    });

    window.addEventListener("online", () => {
      if (isCloudAuthenticated()) {
        if (cloudSyncPaused) return;
        if (syncMeta.pendingCloudSync) {
          pushStateToCloud({ force: true, silent: true }).then((ok) => {
            if (ok) {
              U.showToast("Conexão restabelecida — alterações offline sincronizadas na nuvem!", "success");
            }
          });
        } else if (!hasHydratedCloudInSession || cloudState.syncStatus === "offline" || cloudState.syncStatus === "error") {
          hydrateFromCloudForUser(cloudState.user, syncSessionSeq);
        } else {
          const hhmm = formatTimeHHMM(syncMeta.lastSyncedAt || Date.now());
          setSyncStatus(
            "synced",
            "Nuvem sincronizada • " + hhmm,
            "Sincronizado com " + (cloudState.user.email || cloudState.user.displayName || "conta Google")
          );
        }
        return;
      }

      if (!cloudState.initialized) {
        if (hasFirebaseSdk()) {
          initFirebaseSync();
          if (isCloudAuthenticated()) return;
        } else {
          ensureFirebaseSdkLoaded().then((loaded) => {
            if (loaded && !cloudState.initialized) {
              initFirebaseSync();
            }
          });
        }
      }

      applyLocalOnlineStatus();
    });
  }

  function getCloudSnapshot() {
    return {
      sdkAvailable: cloudState.sdkAvailable,
      initialized: cloudState.initialized,
      authReady: cloudState.authReady,
      authBusy: cloudState.authBusy,
      user: cloudState.user ? Object.assign({}, cloudState.user) : null,
      syncStatus: cloudState.syncStatus,
      syncText: cloudState.syncText,
      syncTitle: cloudState.syncTitle,
      lastError: cloudState.lastError,
      pendingCloudSync: syncMeta.pendingCloudSync,
      hasConflictPending: Boolean(pendingCloudConflict)
    };
  }

  function renderSyncStatusDom() {
    const wrap = document.getElementById("syncStatusWrap");
    const textEl = document.getElementById("saveStatusText");
    if (wrap) {
      wrap.setAttribute("data-sync-state", cloudState.syncStatus);
      wrap.title = cloudState.syncTitle || cloudState.syncText;
    }
    if (textEl) {
      textEl.textContent = cloudState.syncText;
    }
  }

  function notifySyncListeners() {
    renderSyncStatusDom();
    const snapshot = getCloudSnapshot();
    syncListeners.forEach(fn => {
      try {
        fn(snapshot);
      } catch (err) {
        console.error("Erro em listener de sincronização:", err);
      }
    });
  }

  function setSyncStatus(status, text, title, errorObj) {
    cloudState.syncStatus = status;
    cloudState.syncText = text;
    cloudState.syncTitle = title || text;
    cloudState.lastError = errorObj || null;
    notifySyncListeners();
  }

  function onSyncStateChange(listener) {
    if (typeof listener !== "function") return () => {};
    if (!syncListeners.includes(listener)) {
      syncListeners.push(listener);
    }
    try {
      listener(getCloudSnapshot());
    } catch (err) {
      console.error("Erro ao inicializar listener de sincronização:", err);
    }
    return () => {
      const idx = syncListeners.indexOf(listener);
      if (idx >= 0) syncListeners.splice(idx, 1);
    };
  }

  function isCloudAuthenticated() {
    return Boolean(cloudState.initialized && firebaseDb && cloudState.user && cloudState.user.uid);
  }

  function getUserStateDocRef(uid) {
    // Respeita a regra de segurança do Firestore configurada em users/{userId}/...
    return firebaseDb.collection("users").doc(uid).collection("portal").doc("state");
  }

  function buildPersistableStateJson() {
    ensureValidSelections();
    const cleanCertificates = sanitizeCertificates(state.certificates);
    const cleanCourseProgress = sanitizeCourseProgress(state.courseProgress);
    syncCourseProgressHoursFromCertificates(cleanCourseProgress, cleanCertificates);
    return JSON.stringify({
      version: 1,
      activeSemesterId: state.activeSemesterId,
      selectedGradeSubjectId: state.selectedGradeSubjectId,
      lastBackupAt: state.lastBackupAt,
      semesters: state.semesters,
      transport: state.transport,
      courseProgress: cleanCourseProgress,
      certificates: cleanCertificates,
      enrollmentPlanner: sanitizeEnrollmentPlanner(state.enrollmentPlanner, state.semesters),
      newsPrefs: sanitizeNewsPrefs(state.newsPrefs)
    });
  }

  function buildPersistableStatePayload() {
    return JSON.parse(buildPersistableStateJson());
  }

  function writeLocalCacheOnly() {
    ensureValidSelections();
    try {
      const localPayload = {
        version: state.version,
        activeSemesterId: state.activeSemesterId,
        selectedGradeSubjectId: state.selectedGradeSubjectId,
        lastBackupAt: state.lastBackupAt,
        semesters: state.semesters,
        transport: state.transport,
        courseProgress: state.courseProgress,
        certificates: state.certificates,
        enrollmentPlanner: state.enrollmentPlanner,
        newsPrefs: state.newsPrefs
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localPayload));
      return true;
    } catch (err) {
      console.error("Erro ao salvar localStorage:", err);
      U.showToast("Não foi possível salvar no navegador (localStorage indisponível).", "error");
      return false;
    }
  }

  function applyPortalPayloadToState(parsed) {
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.semesters)) {
      return false;
    }
    const semesters = parsed.semesters.map(sanitizeSemester).filter(Boolean);
    state.semesters = semesters;
    // Aba ativa é estado transitório da sessão: nunca restaurar aba salva de localStorage/nuvem
    state.activeTab = VALID_TABS.includes(state.activeTab) ? state.activeTab : DEFAULT_ACTIVE_TAB;
    state.activeSemesterId = parsed.activeSemesterId || null;
    state.selectedGradeSubjectId = parsed.selectedGradeSubjectId || null;
    state.lastBackupAt = typeof parsed.lastBackupAt === "string" && Number.isFinite(new Date(parsed.lastBackupAt).getTime())
      ? parsed.lastBackupAt
      : null;
    state.transport = parsed.transport ? sanitizeTransport(parsed.transport) : createDefaultTransportState();
    state.courseProgress = parsed.courseProgress
      ? sanitizeCourseProgress(parsed.courseProgress)
      : createDefaultCourseProgressState();
    if (Array.isArray(parsed.certificates)) {
      state.certificates = sanitizeCertificates(parsed.certificates);
    } else {
      state.certificates = buildLegacyCertificatesFromCourseProgress(state.courseProgress);
    }
    syncCourseProgressHoursFromCertificates(state.courseProgress, state.certificates);
    state.enrollmentPlanner = parsed.enrollmentPlanner && typeof parsed.enrollmentPlanner === "object"
      ? sanitizeEnrollmentPlanner(parsed.enrollmentPlanner, semesters)
      : createDefaultEnrollmentPlannerState(semesters);
    state.newsPrefs = parsed.newsPrefs
      ? sanitizeNewsPrefs(parsed.newsPrefs)
      : createDefaultNewsPrefsState();
    ensureValidSelections();
    return true;
  }

  function extractCloudTimestampMs(cloudData) {
    if (!cloudData || typeof cloudData !== "object") return 0;
    if (Number.isFinite(Number(cloudData.updatedAt)) && Number(cloudData.updatedAt) > 0) {
      return Number(cloudData.updatedAt);
    }
    if (cloudData.serverUpdatedAt && typeof cloudData.serverUpdatedAt.toMillis === "function") {
      return cloudData.serverUpdatedAt.toMillis();
    }
    if (typeof cloudData.updatedAtIso === "string") {
      const ms = new Date(cloudData.updatedAtIso).getTime();
      if (Number.isFinite(ms)) return ms;
    }
    return 0;
  }

  function clearCloudSaveTimer() {
    if (cloudSaveTimer) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = null;
    }
  }

  function ensureValidSelections() {
    if (!state.semesters.length) {
      state.activeSemesterId = null;
      state.selectedGradeSubjectId = null;
      return;
    }
    if (!state.activeSemesterId || !state.semesters.some(s => s.id === state.activeSemesterId)) {
      state.activeSemesterId = state.semesters[0].id;
    }
    const activeSem = getActiveSemester();
    const subjects = activeSem ? activeSem.subjects : [];
    if (!subjects.length) {
      state.selectedGradeSubjectId = null;
    } else if (!state.selectedGradeSubjectId || !subjects.some(s => s.id === state.selectedGradeSubjectId)) {
      state.selectedGradeSubjectId = subjects[0].id;
    }
  }

  function loadState() {
    loadSyncMeta();
    bindNetworkListeners();
    state.activeTab = DEFAULT_ACTIVE_TAB;
    uiState.semestersSubTab = "current";
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state.transport = createDefaultTransportState();
        state.courseProgress = createDefaultCourseProgressState();
        state.certificates = [];
        state.enrollmentPlanner = createDefaultEnrollmentPlannerState([]);
        state.newsPrefs = createDefaultNewsPrefsState();
      } else {
        const parsed = JSON.parse(raw);
        if (!applyPortalPayloadToState(parsed)) {
          state.transport = createDefaultTransportState();
          state.courseProgress = createDefaultCourseProgressState();
          state.certificates = [];
          state.enrollmentPlanner = createDefaultEnrollmentPlannerState([]);
          state.newsPrefs = createDefaultNewsPrefsState();
        }
      }
    } catch (err) {
      console.error("Erro ao carregar localStorage do portal:", err);
      state.transport = createDefaultTransportState();
      state.courseProgress = createDefaultCourseProgressState();
      state.certificates = [];
      state.enrollmentPlanner = createDefaultEnrollmentPlannerState([]);
      state.newsPrefs = createDefaultNewsPrefsState();
    }

    if (isNavigatorOffline()) {
      applyOfflineStatus();
    } else if (syncMeta.localUpdatedAt) {
      applyLocalOnlineStatus();
    } else {
      renderSyncStatusDom();
    }
  }

  async function pushStateToCloud(opts) {
    const options = opts || {};
    clearCloudSaveTimer();

    if (!isCloudAuthenticated() || cloudSyncPaused) {
      return false;
    }

    const uid = cloudState.user.uid;
    const sessionAtStart = syncSessionSeq;
    const changeSeqAtStart = localDataChangeSeq;

    if (isNavigatorOffline()) {
      syncMeta.pendingCloudSync = true;
      saveSyncMeta();
      applyOfflineStatus();
      return false;
    }

    const serialized = buildPersistableStateJson();
    if (!options.force && serialized === lastUploadedPayloadJson && !syncMeta.pendingCloudSync) {
      const hhmm = formatTimeHHMM(syncMeta.lastSyncedAt || Date.now());
      setSyncStatus(
        "synced",
        "Nuvem sincronizada • " + hhmm,
        "Sincronizado com a conta " + (cloudState.user.email || cloudState.user.displayName || "Google")
      );
      return true;
    }

    const payload = JSON.parse(serialized);
    const nowMs = Date.now();
    const docPayload = Object.assign({}, payload, {
      app: "portal-faculdade",
      updatedAt: nowMs,
      updatedAtIso: new Date(nowMs).toISOString(),
      serverUpdatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
    });

    setSyncStatus(
      "syncing",
      "Salvando na nuvem...",
      "Enviando alterações para o Cloud Firestore..."
    );

    try {
      await getUserStateDocRef(uid).set(docPayload);
      if (sessionAtStart !== syncSessionSeq || !cloudState.user || cloudState.user.uid !== uid) {
        return false;
      }
      lastUploadedPayloadJson = serialized;
      syncMeta.lastSyncedUid = uid;
      syncMeta.lastSyncedAt = nowMs;

      if (changeSeqAtStart !== localDataChangeSeq) {
        // Uma nova edição local ocorreu enquanto este envio estava em andamento
        syncMeta.pendingCloudSync = true;
        saveSyncMeta();
        if (!cloudSaveTimer && !cloudSyncPaused) {
          scheduleCloudSave();
        }
        return true;
      }

      syncMeta.localUpdatedAt = Math.max(syncMeta.localUpdatedAt, nowMs);
      syncMeta.updatedAt = syncMeta.localUpdatedAt;
      syncMeta.pendingCloudSync = false;
      hasHydratedCloudInSession = true;
      saveSyncMeta();

      const hhmm = formatTimeHHMM(nowMs);
      setSyncStatus(
        "synced",
        "Nuvem sincronizada • " + hhmm,
        "Última sincronização na nuvem às " + hhmm + (cloudState.user.email ? " (" + cloudState.user.email + ")" : "")
      );
      return true;
    } catch (err) {
      if (sessionAtStart !== syncSessionSeq) return false;
      console.error("Erro ao salvar no Cloud Firestore:", err);
      syncMeta.pendingCloudSync = true;
      saveSyncMeta();

      const code = err && err.code ? String(err.code) : "";
      const isOfflineErr = code === "unavailable" || isNavigatorOffline();
      if (isOfflineErr) {
        applyOfflineStatus(
          "Firestore indisponível no momento. Os dados foram salvos no aparelho e serão sincronizados automaticamente ao reconectar.",
          err
        );
      } else {
        setSyncStatus(
          "error",
          "Erro na nuvem • Salvo local",
          "Não foi possível sincronizar com o Firestore (" + (code || "erro de rede") + "). Seus dados continuam salvos localmente.",
          err
        );
        if (!options.silent) {
          U.showToast("Não foi possível salvar na nuvem agora. Seus dados continuam salvos localmente.", "error");
        }
      }
      return false;
    }
  }

  function scheduleCloudSave() {
    clearCloudSaveTimer();
    if (!isCloudAuthenticated() || cloudSyncPaused) return;

    if (isNavigatorOffline()) {
      applyOfflineStatus();
      return;
    }

    setSyncStatus(
      "syncing",
      "Salvando na nuvem...",
      "Aguardando envio automático para o Cloud Firestore..."
    );

    cloudSaveTimer = setTimeout(() => {
      cloudSaveTimer = null;
      pushStateToCloud({ silent: true });
    }, CLOUD_WRITE_DEBOUNCE_MS);
  }

  function saveLocalUiPreferences() {
    // Persiste apenas preferências locais de seleção (semestre/matéria selecionada) sem disparar escrita no Firestore
    return writeLocalCacheOnly();
  }

  function saveState() {
    const ok = writeLocalCacheOnly();
    const nowMs = Date.now();
    localDataChangeSeq += 1;
    syncMeta.localUpdatedAt = nowMs;
    syncMeta.updatedAt = nowMs;

    const hasCloudAccount = isCloudAuthenticated() || Boolean(syncMeta.lastSyncedUid);

    if (isCloudAuthenticated()) {
      syncMeta.pendingCloudSync = true;
      saveSyncMeta();
      if (ok && !cloudSyncPaused) {
        scheduleCloudSave();
      }
      return;
    }

    if (hasCloudAccount) {
      // Usuário já sincronizou com uma conta Google neste aparelho (ex.: editou offline antes do Auth carregar)
      syncMeta.pendingCloudSync = true;
    }
    saveSyncMeta();

    if (ok) {
      if (isNavigatorOffline()) {
        const hhmm = formatTimeHHMM(nowMs);
        applyOfflineStatus(
          syncMeta.pendingCloudSync
            ? ("Alteração salva no aparelho às " + hhmm + ". Será sincronizada na nuvem assim que a conexão voltar.")
            : ("Alteração salva no aparelho às " + hhmm + ". Sem conexão com a internet no momento.")
        );
      } else {
        applyLocalOnlineStatus();
      }
    }
  }

  function reopenCloudConflictModal() {
    if (!pendingCloudConflict) return false;
    if (pendingCloudConflict.sessionSeq !== syncSessionSeq || !isCloudAuthenticated()) {
      pendingCloudConflict = null;
      cloudSyncPaused = false;
      return false;
    }
    openCloudConflictModal(pendingCloudConflict.user, pendingCloudConflict.cloudData, pendingCloudConflict.sessionSeq);
    return true;
  }

  function openCloudConflictModal(user, cloudData, sessionSeq) {
    const localCount = state.semesters.length;
    const cloudSemesters = (Array.isArray(cloudData.semesters) ? cloudData.semesters : [])
      .map(sanitizeSemester)
      .filter(Boolean);
    const cloudCount = cloudSemesters.length;
    const cloudTs = extractCloudTimestampMs(cloudData);
    const cloudDateLabel = cloudTs ? U.formatTimestampBr(new Date(cloudTs).toISOString(), true) : "";

    cloudSyncPaused = true;
    pendingCloudConflict = { user, cloudData, sessionSeq };
    setSyncStatus(
      "offline",
      "Aguardando escolha de sincronização",
      "Existem dados locais e dados na nuvem diferentes. Clique para escolher como sincronizar."
    );

    U.openConfirmModal({
      title: "Sincronizar dados locais e da nuvem",
      bodyHtml:
        '<p style="margin:0;">Encontramos dados salvos neste navegador e também na sua conta Google (<strong>' + U.escapeHtml(user.email || user.displayName || "Google") + '</strong>).</p>' +
        '<div class="info-box">' +
          '<strong>Neste navegador:</strong> ' + localCount + ' semestre(s)<br />' +
          '<strong>Na nuvem:</strong> ' + cloudCount + ' semestre(s)' + (cloudDateLabel ? ' (atualizado em ' + U.escapeHtml(cloudDateLabel) + ')' : '') +
        '</div>' +
        '<p style="margin:0;color:var(--text-secondary);">Como deseja continuar?</p>',
      onDismiss: () => {
        if (sessionSeq !== syncSessionSeq || !pendingCloudConflict) return;
        setSyncStatus(
          "offline",
          "Conflito pendente • Clique para resolver",
          "Sincronização pausada até escolher entre dados locais e da nuvem. Clique aqui para abrir novamente."
        );
        U.showToast("Sincronização pausada. Clique no indicador de status no topo para escolher qual versão usar.", "info");
      },
      buttons: [
        {
          label: "Usar dados da nuvem",
          className: "btn btn-primary",
          id: "btnCloudConflictUseCloud",
          onClick: () => {
            if (sessionSeq !== syncSessionSeq) return;
            cloudSyncPaused = false;
            pendingCloudConflict = null;
            applyPortalPayloadToState(cloudData);
            resetTransientTabState();
            writeLocalCacheOnly();
            const payloadJson = buildPersistableStateJson();
            lastUploadedPayloadJson = payloadJson;
            syncMeta.lastSyncedUid = user.uid;
            syncMeta.lastSyncedAt = Date.now();
            syncMeta.localUpdatedAt = cloudTs || Date.now();
            syncMeta.pendingCloudSync = false;
            saveSyncMeta();
            const hhmm = formatTimeHHMM(Date.now());
            setSyncStatus(
              "synced",
              "Nuvem sincronizada • " + hhmm,
              "Dados carregados da nuvem às " + hhmm
            );
            if (window.PortalApp && typeof window.PortalApp.renderAll === "function") {
              window.PortalApp.renderAll();
            }
            U.showToast("Dados da nuvem carregados!", "success");
          }
        },
        {
          label: "Mesclar semestres",
          className: "btn btn-secondary",
          id: "btnCloudConflictMerge",
          onClick: () => {
            if (sessionSeq !== syncSessionSeq) return;
            cloudSyncPaused = false;
            pendingCloudConflict = null;
            const localCloned = cloneSemestersWithFreshIds(state.semesters);
            applyPortalPayloadToState(cloudData);
            state.semesters = state.semesters.concat(localCloned);
            resetTransientTabState();
            ensureValidSelections();
            writeLocalCacheOnly();
            localDataChangeSeq += 1;
            syncMeta.lastSyncedUid = user.uid;
            syncMeta.localUpdatedAt = Date.now();
            syncMeta.pendingCloudSync = true;
            saveSyncMeta();
            if (window.PortalApp && typeof window.PortalApp.renderAll === "function") {
              window.PortalApp.renderAll();
            }
            pushStateToCloud({ force: true, silent: false }).then(ok => {
              if (ok) U.showToast("Dados locais e da nuvem mesclados e sincronizados!", "success");
            });
          }
        },
        {
          label: "Enviar dados locais",
          className: "btn btn-secondary",
          id: "btnCloudConflictUseLocal",
          onClick: () => {
            if (sessionSeq !== syncSessionSeq) return;
            cloudSyncPaused = false;
            pendingCloudConflict = null;
            localDataChangeSeq += 1;
            syncMeta.lastSyncedUid = user.uid;
            syncMeta.localUpdatedAt = Date.now();
            syncMeta.pendingCloudSync = true;
            saveSyncMeta();
            pushStateToCloud({ force: true, silent: false }).then(ok => {
              if (ok) U.showToast("Dados locais enviados para a nuvem!", "success");
            });
          }
        }
      ]
    });
  }

  async function hydrateFromCloudForUser(user, sessionSeq) {
    if (!user || !user.uid || !firebaseDb) return;

    const wasExplicitLogin = explicitSignInPending;
    explicitSignInPending = false;
    cloudSyncPaused = false;

    if (isNavigatorOffline()) {
      applyOfflineStatus();
      return;
    }

    setSyncStatus(
      "syncing",
      "Sincronizando nuvem...",
      "Carregando dados da sua conta no Cloud Firestore..."
    );

    try {
      const snap = await getUserStateDocRef(user.uid).get();
      if (sessionSeq !== syncSessionSeq) return;

      if (!snap.exists) {
        // Primeiro acesso na nuvem: grava o estado atual (local ou padrão) no Firestore
        syncMeta.lastSyncedUid = user.uid;
        syncMeta.pendingCloudSync = true;
        saveSyncMeta();
        const pushed = await pushStateToCloud({ force: true, silent: !wasExplicitLogin });
        if (pushed && wasExplicitLogin) {
          U.showToast("Login realizado! Seus dados foram sincronizados na nuvem.", "success");
        }
        return;
      }

      const cloudData = snap.data();
      const cloudTs = extractCloudTimestampMs(cloudData);
      const cloudSemesters = (Array.isArray(cloudData.semesters) ? cloudData.semesters : [])
        .map(sanitizeSemester)
        .filter(Boolean);
      const sameUser = syncMeta.lastSyncedUid === user.uid;
      const localHasSemesters = state.semesters.length > 0;
      const cloudHasSemesters = cloudSemesters.length > 0;

      const localUpdatedAt = Math.max(syncMeta.localUpdatedAt || 0, syncMeta.updatedAt || 0);

      // Mesmo usuário com edições offline pendentes: protege alterações locais contra sobrescrita por dados antigos da nuvem
      if (sameUser && syncMeta.pendingCloudSync) {
        const cloudUnchangedSinceLastSync = cloudTs > 0 && syncMeta.lastSyncedAt > 0 && cloudTs <= syncMeta.lastSyncedAt;
        if (localUpdatedAt >= cloudTs || cloudUnchangedSinceLastSync || cloudTs === 0) {
          const pushed = await pushStateToCloud({ force: true, silent: !wasExplicitLogin });
          if (pushed) {
            hasHydratedCloudInSession = true;
            if (wasExplicitLogin) {
              U.showToast("Alterações locais pendentes enviadas para a nuvem!", "success");
            }
          }
          return;
        }
        // Outro dispositivo também editou enquanto este estava offline -> abre escolha segura sem perder edições offline
        openCloudConflictModal(user, cloudData, sessionSeq);
        return;
      }

      // Primeira vez logando com esta conta neste navegador e há dados diferentes nos dois lados
      if (!sameUser && localHasSemesters && cloudHasSemesters) {
        const localJson = JSON.stringify(state.semesters);
        const cloudJson = JSON.stringify(cloudSemesters);
        if (localJson !== cloudJson) {
          openCloudConflictModal(user, cloudData, sessionSeq);
          return;
        }
      }

      // Nuvem vazia mas navegador tem semestres locais -> sobe dados locais
      if (!sameUser && localHasSemesters && !cloudHasSemesters) {
        syncMeta.lastSyncedUid = user.uid;
        syncMeta.pendingCloudSync = true;
        saveSyncMeta();
        const pushed = await pushStateToCloud({ force: true, silent: !wasExplicitLogin });
        if (pushed && wasExplicitLogin) {
          U.showToast("Dados locais enviados para sua conta na nuvem!", "success");
        }
        return;
      }

      // Caso padrão: aplica documento da nuvem e atualiza o cache do localStorage
      if (applyPortalPayloadToState(cloudData)) {
        resetTransientTabState();
        writeLocalCacheOnly();
        lastUploadedPayloadJson = buildPersistableStateJson();
        syncMeta.lastSyncedUid = user.uid;
        syncMeta.lastSyncedAt = Date.now();
        syncMeta.localUpdatedAt = cloudTs || Date.now();
        syncMeta.updatedAt = syncMeta.localUpdatedAt;
        syncMeta.pendingCloudSync = false;
        hasHydratedCloudInSession = true;
        saveSyncMeta();

        const hhmm = formatTimeHHMM(Date.now());
        setSyncStatus(
          "synced",
          "Nuvem sincronizada • " + hhmm,
          "Sincronizado com " + (user.email || user.displayName || "conta Google") + " às " + hhmm
        );

        if (window.PortalApp && typeof window.PortalApp.renderAll === "function") {
          window.PortalApp.renderAll();
        }
        if (wasExplicitLogin) {
          U.showToast("Login realizado! Dados sincronizados da nuvem.", "success");
        }
      } else {
        // Documento remoto sem estrutura válida -> preserva local e sincroniza
        syncMeta.lastSyncedUid = user.uid;
        syncMeta.pendingCloudSync = true;
        saveSyncMeta();
        await pushStateToCloud({ force: true, silent: true });
      }
    } catch (err) {
      if (sessionSeq !== syncSessionSeq) return;
      console.error("Erro ao ler dados do Cloud Firestore:", err);
      const code = err && err.code ? String(err.code) : "";
      const isOfflineErr = code === "unavailable" || isNavigatorOffline();
      if (isOfflineErr) {
        applyOfflineStatus(
          "Não foi possível conectar ao Firestore. Seus dados salvos no aparelho continuam funcionando normalmente.",
          err
        );
      } else {
        setSyncStatus(
          "error",
          "Erro na nuvem • Cache local",
          "Erro ao ler do Firestore (" + (code || "erro desconhecido") + "). Usando cache local.",
          err
        );
        if (wasExplicitLogin) {
          U.showToast("Login feito, mas houve erro ao ler o Firestore. Usando cache local.", "error");
        }
      }
    }
  }

  function initFirebaseSync() {
    bindNetworkListeners();
    if (cloudState.initialized) return true;

    const hasSdk = hasFirebaseSdk();

    cloudState.sdkAvailable = hasSdk;

    if (!hasSdk) {
      cloudState.authReady = true;
      if (isNavigatorOffline()) {
        applyOfflineStatus("Sem internet. O portal continua funcionando normalmente com armazenamento local no aparelho.");
      } else {
        applyLocalOnlineStatus("SDK do Firebase indisponível no momento. O portal continua funcionando normalmente com armazenamento local.");
      }
      return false;
    }

    try {
      if (!window.firebase.apps || !window.firebase.apps.length) {
        window.firebase.initializeApp(firebaseConfig);
      }
      firebaseAuth = window.firebase.auth();
      firebaseDb = window.firebase.firestore();
      cloudState.initialized = true;

      firebaseAuth.onAuthStateChanged((fbUser) => {
        syncSessionSeq += 1;
        const currentSeq = syncSessionSeq;
        clearCloudSaveTimer();
        cloudSyncPaused = false;
        pendingCloudConflict = null;
        hasHydratedCloudInSession = false;
        cloudState.authReady = true;
        cloudState.authBusy = false;

        if (fbUser) {
          cloudState.user = {
            uid: fbUser.uid,
            displayName: fbUser.displayName || "",
            email: fbUser.email || "",
            photoURL: fbUser.photoURL || ""
          };
          notifySyncListeners();
          hydrateFromCloudForUser(cloudState.user, currentSeq);
        } else {
          cloudState.user = null;
          lastUploadedPayloadJson = "";
          explicitSignInPending = false;
          if (isNavigatorOffline()) {
            applyOfflineStatus();
          } else {
            applyLocalOnlineStatus();
          }
        }
      });

      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden" && cloudSaveTimer && isCloudAuthenticated() && !cloudSyncPaused && !isNavigatorOffline()) {
          pushStateToCloud({ silent: true });
        }
      });

      return true;
    } catch (err) {
      console.error("Erro ao inicializar Firebase:", err);
      cloudState.authReady = true;
      if (isNavigatorOffline()) {
        applyOfflineStatus("Sem internet. O portal continua funcionando normalmente com dados salvos no aparelho.", err);
      } else {
        applyLocalOnlineStatus("Não foi possível inicializar o Firebase. O portal continua funcionando localmente.", err);
      }
      return false;
    }
  }

  function isStandalonePwa() {
    if (typeof window === "undefined") return false;
    const navStandalone = Boolean(window.navigator && window.navigator.standalone === true);
    const mqStandalone = typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches;
    return navStandalone || mqStandalone;
  }

  function handleGoogleSignInError(err) {
    explicitSignInPending = false;
    cloudState.authBusy = false;
    notifySyncListeners();

    const code = err && err.code ? String(err.code) : "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      return null;
    }
    console.error("Erro no login com Google:", err);
    if (code === "auth/popup-blocked") {
      if (isStandalonePwa()) {
        U.showToast("O navegador bloqueou o popup do Google no modo aplicativo (PWA). Libere popups nos Ajustes do Safari ou abra o portal diretamente no navegador para entrar.", "error");
      } else {
        U.showToast("O navegador bloqueou o popup do Google. Libere popups para este site e tente novamente.", "error");
      }
    } else if (code === "auth/unauthorized-domain") {
      U.showToast("Domínio ainda não autorizado no Firebase Authentication. Adicione este domínio no Console do Firebase.", "error");
    } else if (code === "auth/network-request-failed") {
      U.showToast("Erro de rede ao tentar entrar com Google. Verifique sua conexão.", "error");
    } else if (code === "auth/operation-not-supported-in-this-environment" || code === "auth/web-storage-unsupported") {
      if (isStandalonePwa()) {
        U.showToast("O modo aplicativo (PWA) bloqueou o popup de login do Google. Abra o portal diretamente no Safari/navegador para entrar.", "error");
      } else {
        U.showToast("Login com Google não suportado neste ambiente. Use HTTPS ou servidor local HTTP.", "error");
      }
    } else {
      U.showToast("Não foi possível concluir o login com Google.", "error");
    }
    return null;
  }

  function signInWithGoogle() {
    if (window.location && window.location.protocol === "file:") {
      U.showToast("O login com Google exige abrir o portal via GitHub Pages (HTTPS) ou servidor local (HTTP).", "error");
      return Promise.resolve(null);
    }

    if (isNavigatorOffline()) {
      U.showToast("Sem conexão com a internet para fazer login com Google.", "error");
      return Promise.resolve(null);
    }

    if (cloudState.authBusy) return Promise.resolve(null);

    // Garante chamada síncrona de signInWithPopup a partir do clique do usuário (sem await antes)
    if (!cloudState.initialized || !firebaseAuth) {
      if (!hasFirebaseSdk()) {
        ensureFirebaseSdkLoaded().then((loaded) => {
          if (loaded && !cloudState.initialized) {
            initFirebaseSync();
          }
        });
        U.showToast("Conectando ao serviço do Google... Toque novamente em Entrar com Google em instantes.", "info");
        return Promise.resolve(null);
      }
      if (!initFirebaseSync() || !firebaseAuth) {
        U.showToast("Não foi possível conectar ao serviço do Google agora. Seus dados continuam salvos localmente.", "error");
        return Promise.resolve(null);
      }
    }

    cloudState.authBusy = true;
    explicitSignInPending = true;
    notifySyncListeners();

    let popupPromise;
    try {
      const provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      popupPromise = firebaseAuth.signInWithPopup(provider);
    } catch (syncErr) {
      return Promise.resolve(handleGoogleSignInError(syncErr));
    }

    return popupPromise.then((result) => {
      cloudState.authBusy = false;
      notifySyncListeners();
      return result && result.user ? result.user : null;
    }, handleGoogleSignInError);
  }

  async function signOutGoogle() {
    if (!firebaseAuth || !cloudState.user || cloudState.authBusy) return false;

    cloudState.authBusy = true;
    notifySyncListeners();

    try {
      // Tenta enviar alterações pendentes antes de encerrar a sessão
      if ((cloudSaveTimer || syncMeta.pendingCloudSync) && !cloudSyncPaused && (typeof navigator === "undefined" || navigator.onLine !== false)) {
        await pushStateToCloud({ silent: true });
      }
      clearCloudSaveTimer();
      await firebaseAuth.signOut();
      syncMeta.lastSyncedUid = null;
      syncMeta.pendingCloudSync = false;
      hasHydratedCloudInSession = false;
      saveSyncMeta();
      cloudState.authBusy = false;
      notifySyncListeners();
      U.showToast("Você saiu da conta Google. Seus dados continuam salvos localmente.", "info");
      return true;
    } catch (err) {
      console.error("Erro ao sair da conta Google:", err);
      cloudState.authBusy = false;
      notifySyncListeners();
      U.showToast("Não foi possível sair da conta agora.", "error");
      return false;
    }
  }

  function getActiveSemester() {
    return state.semesters.find(s => s.id === state.activeSemesterId) || null;
  }

  function getActiveSubjects() {
    const sem = getActiveSemester();
    return sem ? sem.subjects : [];
  }

  function exportPortalJson() {
    const exportedAt = new Date().toISOString();
    const cleanCertificates = sanitizeCertificates(state.certificates);
    const cleanCourseProgress = sanitizeCourseProgress(state.courseProgress);
    syncCourseProgressHoursFromCertificates(cleanCourseProgress, cleanCertificates);
    const payload = {
      app: "portal-faculdade",
      version: 1,
      exportedAt,
      activeSemesterId: state.activeSemesterId,
      semesters: state.semesters,
      transport: state.transport,
      courseProgress: cleanCourseProgress,
      certificates: cleanCertificates,
      enrollmentPlanner: sanitizeEnrollmentPlanner(state.enrollmentPlanner, state.semesters),
      newsPrefs: sanitizeNewsPrefs(state.newsPrefs)
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portal-faculdade-backup-" + U.getTodayIso() + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    state.lastBackupAt = exportedAt;
    saveState();
    if (window.PortalApp && typeof window.PortalApp.renderTopbar === "function") {
      window.PortalApp.renderTopbar();
    }
    U.showToast("Backup completo do portal exportado!", "success");
  }

  function parseImportedFile(rawText) {
    try {
      const parsed = JSON.parse(String(rawText || ""));
      // Full portal backup (Phase 1 or Phase 2)
      if (parsed && Array.isArray(parsed.semesters)) {
        const semesters = parsed.semesters.map(sanitizeSemester).filter(Boolean);
        const transport = parsed.transport && typeof parsed.transport === "object"
          ? sanitizeTransport(parsed.transport)
          : null;
        const courseProgress = parsed.courseProgress && typeof parsed.courseProgress === "object"
          ? sanitizeCourseProgress(parsed.courseProgress)
          : null;
        let certificates = null;
        if (Array.isArray(parsed.certificates)) {
          certificates = sanitizeCertificates(parsed.certificates);
        } else if (courseProgress) {
          const migrated = buildLegacyCertificatesFromCourseProgress(courseProgress);
          if (migrated.length > 0) certificates = migrated;
        }
        const enrollmentPlanner = parsed.enrollmentPlanner && typeof parsed.enrollmentPlanner === "object"
          ? sanitizeEnrollmentPlanner(parsed.enrollmentPlanner, semesters)
          : null;
        const newsPrefs = parsed.newsPrefs && typeof parsed.newsPrefs === "object"
          ? sanitizeNewsPrefs(parsed.newsPrefs)
          : null;
        if (!semesters.length && !transport && !courseProgress && !certificates && !enrollmentPlanner && !newsPrefs) {
          return { kind: "invalid", error: "O arquivo não contém semestres ou dados válidos." };
        }
        return { kind: "portal", semesters, transport, courseProgress, certificates, enrollmentPlanner, newsPrefs };
      }
      // Legacy calculadora-medias.html backup
      const rawLegacySubjects = Array.isArray(parsed)
        ? parsed
        : (parsed && Array.isArray(parsed.subjects) ? parsed.subjects : null);
      if (rawLegacySubjects) {
        const subjects = rawLegacySubjects.map((s, idx) => sanitizeSubject(s, idx)).filter(Boolean);
        if (!subjects.length) {
          return { kind: "invalid", error: "O backup da calculadora não contém matérias válidas." };
        }
        return { kind: "legacy", subjects };
      }
      return { kind: "invalid", error: "Formato de JSON não reconhecido." };
    } catch (err) {
      return { kind: "invalid", error: "Arquivo JSON inválido ou corrompido." };
    }
  }

  function readLegacyLocalStorageSubjects() {
    try {
      const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.subjects)) return [];
      return parsed.subjects.map((s, idx) => sanitizeSubject(s, idx)).filter(Boolean);
    } catch (err) {
      return [];
    }
  }

  window.PortalApp.State = {
    state,
    uiState,
    captureNewEntryDraft,
    clearNewEntryDraft,
    resetTransientTabState
  };

  window.PortalApp.Storage = {
    STORAGE_KEY,
    LEGACY_STORAGE_KEY,
    SYNC_META_KEY,
    DEFAULT_TRANSPORT_CARDS,
    DEFAULT_TRANSPORT_LEGS,
    DEFAULT_UFRRJ_HOLIDAYS,
    DEFAULT_COURSE_PROGRESS_TARGETS,
    MAX_NEWS_SAVED_IDS,
    MAX_NEWS_READ_IDS,
    createDefaultTransportState,
    createDefaultCourseProgressState,
    createDefaultEnrollmentPlannerState,
    suggestNextSemesterName,
    createDefaultNewsPrefsState,
    sanitizeEntry,
    sanitizeSchedule,
    sanitizeAbsence,
    sanitizeEvent,
    sanitizeSubject,
    sanitizeSemester,
    sanitizeTransportCard,
    sanitizeTransportLeg,
    sanitizeHoliday,
    sanitizeTransport,
    sanitizeCourseProgress,
    sanitizeCertificate,
    sanitizeCertificates,
    buildLegacyCertificatesFromCourseProgress,
    syncCourseProgressHoursFromCertificates,
    sanitizePlannerItem,
    sanitizeEnrollmentPlanner,
    sanitizeNewsPrefs,
    restoreMissingDefaultHolidays,
    cloneSubjectsWithFreshIds,
    cloneSemestersWithFreshIds,
    ensureValidSelections,
    loadState,
    saveState,
    saveLocalUiPreferences,
    initFirebaseSync,
    signInWithGoogle,
    signOutGoogle,
    pushStateToCloud,
    reopenCloudConflictModal,
    getCloudSnapshot,
    getSyncMeta: () => Object.assign({}, syncMeta),
    isOffline: isNavigatorOffline,
    onSyncStateChange,
    getActiveSemester,
    getActiveSubjects,
    exportPortalJson,
    parseImportedFile,
    readLegacyLocalStorageSubjects
  };
})();
