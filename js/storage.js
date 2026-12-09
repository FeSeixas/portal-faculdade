(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};
  const U = window.PortalApp.Utils;

  const STORAGE_KEY = "portal_faculdade_v1";
  const LEGACY_STORAGE_KEY = "calculadora_medias_v1";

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

  function createDefaultTransportState() {
    return {
      monthlyAllowance: 0,
      cards: DEFAULT_TRANSPORT_CARDS.map(c => Object.assign({}, c)),
      legs: DEFAULT_TRANSPORT_LEGS.map(l => Object.assign({}, l)),
      holidays: DEFAULT_UFRRJ_HOLIDAYS.map(h => Object.assign({}, h))
    };
  }

  const currentYM = U.getCurrentYearMonth();

  const state = {
    version: 1,
    activeTab: "semesters",
    activeSemesterId: null,
    selectedGradeSubjectId: null,
    lastBackupAt: null,
    semesters: [],
    transport: createDefaultTransportState()
  };

  const uiState = {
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
    holidayFilterOnlyClassDays: false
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

    const entries = (Array.isArray(raw.entries) ? raw.entries : []).map(sanitizeEntry).filter(Boolean);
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

  function restoreMissingDefaultHolidays() {
    if (!state.transport) state.transport = createDefaultTransportState();
    const existingKeys = new Set(
      (state.transport.holidays || []).map(h => h.date + "::" + h.name.toLowerCase())
    );
    const existingDates = new Set((state.transport.holidays || []).map(h => h.date));
    let addedCount = 0;
    DEFAULT_UFRRJ_HOLIDAYS.forEach(def => {
      const key = def.date + "::" + def.name.toLowerCase();
      if (!existingKeys.has(key) && !existingDates.has(def.date)) {
        state.transport.holidays.push(Object.assign({}, def, { id: U.generateId("hol") }));
        existingKeys.add(key);
        existingDates.add(def.date);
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
  // Persistence
  // ============================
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
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state.transport = createDefaultTransportState();
        return;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.semesters)) {
        state.transport = createDefaultTransportState();
        return;
      }
      const semesters = parsed.semesters.map(sanitizeSemester).filter(Boolean);
      state.semesters = semesters;
      const validTabs = ["semesters", "calendar", "absences", "grades", "events", "transport"];
      state.activeTab = validTabs.includes(parsed.activeTab) ? parsed.activeTab : "semesters";
      state.activeSemesterId = parsed.activeSemesterId || null;
      state.selectedGradeSubjectId = parsed.selectedGradeSubjectId || null;
      state.lastBackupAt = typeof parsed.lastBackupAt === "string" && Number.isFinite(new Date(parsed.lastBackupAt).getTime())
        ? parsed.lastBackupAt
        : null;
      state.transport = parsed.transport ? sanitizeTransport(parsed.transport) : createDefaultTransportState();
      ensureValidSelections();
    } catch (err) {
      console.error("Erro ao carregar localStorage do portal:", err);
      state.transport = createDefaultTransportState();
    }
  }

  function saveState() {
    ensureValidSelections();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const el = document.getElementById("saveStatusText");
      if (el) {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, "0");
        const mm = String(now.getMinutes()).padStart(2, "0");
        el.textContent = "Offline • Salvo às " + hh + ":" + mm;
      }
    } catch (err) {
      console.error("Erro ao salvar localStorage:", err);
      U.showToast("Não foi possível salvar no navegador (localStorage indisponível).", "error");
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
    const payload = {
      app: "portal-faculdade",
      version: 1,
      exportedAt,
      activeSemesterId: state.activeSemesterId,
      semesters: state.semesters,
      transport: state.transport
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
        if (!semesters.length && !transport) {
          return { kind: "invalid", error: "O arquivo não contém semestres ou dados de transporte válidos." };
        }
        return { kind: "portal", semesters, transport };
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
    DEFAULT_TRANSPORT_CARDS,
    DEFAULT_TRANSPORT_LEGS,
    DEFAULT_UFRRJ_HOLIDAYS,
    createDefaultTransportState,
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
    restoreMissingDefaultHolidays,
    cloneSubjectsWithFreshIds,
    cloneSemestersWithFreshIds,
    ensureValidSelections,
    loadState,
    saveState,
    getActiveSemester,
    getActiveSubjects,
    exportPortalJson,
    parseImportedFile,
    readLegacyLocalStorageSubjects
  };
})();
