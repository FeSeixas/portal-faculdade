(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};
  const U = window.PortalApp.Utils;
  const ST = window.PortalApp.State;
  const Storage = window.PortalApp.Storage;
  const Calc = window.PortalApp.Calc;

  function render(renderCtx) {
    const sem = (renderCtx && renderCtx.activeSem !== undefined) ? renderCtx.activeSem : Storage.getActiveSemester();
    if (!sem) {
      return (
        '<div class="empty-state">' +
          '<div class="empty-state-icon" aria-hidden="true">' +
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' +
          '</div>' +
          '<h3>Nenhum semestre selecionado</h3>' +
          '<p>Crie um semestre primeiro para começar a organizar suas provas, trabalhos e entregas em linha do tempo.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" id="btnEventsCreateSem">+ Criar semestre</button>' +
          '</div>' +
        '</div>'
      );
    }

    const evSummary = (renderCtx && renderCtx.eventsSummary) ? renderCtx.eventsSummary : Calc.getSemesterEventsSummary(sem);

    // Ensure subject filter still belongs to active semester
    if (
      ST.uiState.eventFilterSubjectId !== "all" &&
      ST.uiState.eventFilterSubjectId !== "__general__" &&
      !sem.subjects.some(s => s.id === ST.uiState.eventFilterSubjectId)
    ) {
      ST.uiState.eventFilterSubjectId = "all";
    }

    const filterStatus = ST.uiState.eventFilterStatus || "all";
    const filterSubject = ST.uiState.eventFilterSubjectId || "all";
    const filterType = ST.uiState.eventFilterType || "all";

    const filtered = evSummary.allEvents.filter(item => {
      const ev = item.event;
      const st = item.statusInfo;
      if (filterStatus === "pending" && ev.completed) return false;
      if (filterStatus === "completed" && !ev.completed) return false;
      if (filterStatus === "overdue" && st.urgency !== "overdue") return false;

      if (filterSubject === "__general__" && ev.subjectId) return false;
      if (filterSubject !== "all" && filterSubject !== "__general__" && ev.subjectId !== filterSubject) return false;

      if (filterType !== "all" && ev.type !== filterType) return false;
      return true;
    });

    const hasActiveFilter = filterStatus !== "all" || filterSubject !== "all" || filterType !== "all";
    const completionPct = evSummary.totalCount > 0
      ? Math.round((evSummary.completedCount / evSummary.totalCount) * 100)
      : 0;

    const statusFilters = [
      { id: "all", label: "Todos (" + evSummary.totalCount + ")" },
      { id: "pending", label: "Pendentes (" + evSummary.pendingCount + ")" },
      { id: "overdue", label: "Atrasados (" + evSummary.overdueCount + ")" },
      { id: "completed", label: "Concluídos (" + evSummary.completedCount + ")" }
    ];

    const subjectOptionsHtml =
      '<option value="all"' + (filterSubject === "all" ? ' selected' : '') + '>Todas as matérias</option>' +
      '<option value="__general__"' + (filterSubject === "__general__" ? ' selected' : '') + '>Geral do semestre</option>' +
      sem.subjects.map(sub =>
        '<option value="' + U.escapeHtml(sub.id) + '"' + (filterSubject === sub.id ? ' selected' : '') + '>' +
          U.escapeHtml(sub.name) +
        '</option>'
      ).join("");

    const typeOptionsHtml =
      '<option value="all"' + (filterType === "all" ? ' selected' : '') + '>Todos os tipos</option>' +
      U.EVENT_TYPES.map(t =>
        '<option value="' + U.escapeHtml(t.id) + '"' + (filterType === t.id ? ' selected' : '') + '>' +
          U.escapeHtml(t.label) +
        '</option>'
      ).join("");

    let listHtml = "";
    if (evSummary.totalCount === 0) {
      listHtml =
        '<div class="empty-state">' +
          '<div class="empty-state-icon" aria-hidden="true">' +
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M9 16l2 2 4-4"/></svg>' +
          '</div>' +
          '<h3>Nenhuma prova ou entrega cadastrada</h3>' +
          '<p>Adicione provas, provas optativas, trabalhos e apresentações de ' + U.escapeHtml(sem.name) + ' para acompanhar os prazos em ordem cronológica.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" id="btnEmptyAddEvent">+ Cadastrar primeiro evento</button>' +
          '</div>' +
        '</div>';
    } else if (filtered.length === 0) {
      listHtml =
        '<div class="empty-entries">' +
          '<p style="margin:0 0 10px 0;">Nenhum evento encontrado com os filtros selecionados.</p>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="btnResetEventsFiltersEmpty">Limpar filtros</button>' +
        '</div>';
    } else {
      listHtml =
        '<div class="events-timeline">' +
          filtered.map(renderEventCard).join("") +
        '</div>';
    }

    return (
      '<div class="stack-lg">' +
        '<div class="page-header">' +
          '<div>' +
            '<h2>Provas e Entregas — ' + U.escapeHtml(sem.name) + '</h2>' +
            '<p>Acompanhe avaliações, trabalhos e prazos do semestre em linha do tempo com alertas de urgência.</p>' +
          '</div>' +
          '<div class="page-actions">' +
            '<button type="button" class="btn btn-primary" id="btnNewEvent">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' +
              'Novo Evento' +
            '</button>' +
          '</div>' +
        '</div>' +

        '<div class="summary-grid-4">' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Pendentes</span>' +
            '<span class="kpi-value tabular">' + evSummary.pendingCount + '</span>' +
            '<span class="kpi-sub">' + evSummary.totalCount + (evSummary.totalCount === 1 ? ' item no semestre' : ' itens no semestre') + '</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Próximos 7 Dias</span>' +
            '<span class="kpi-value tabular' + (evSummary.todayCount > 0 || evSummary.tomorrowCount > 0 ? ' warning' : '') + '">' + evSummary.soonCount + '</span>' +
            '<span class="kpi-sub">' + evSummary.todayCount + ' hoje • ' + evSummary.tomorrowCount + ' amanhã</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Atrasados</span>' +
            '<span class="kpi-value tabular' + (evSummary.overdueCount > 0 ? ' danger' : ' safe') + '">' + evSummary.overdueCount + '</span>' +
            '<span class="kpi-sub">' + (evSummary.overdueCount > 0 ? 'Prazos vencidos pendentes' : 'Nenhum prazo atrasado') + '</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Concluídos</span>' +
            '<span class="kpi-value tabular' + (evSummary.completedCount > 0 ? ' approved' : '') + '">' + evSummary.completedCount + '</span>' +
            '<span class="kpi-sub">' + completionPct + '% do mural concluído</span>' +
          '</div>' +
        '</div>' +

        '<div class="card events-toolbar">' +
          '<div class="events-toolbar-top">' +
            '<div class="filter-pills" role="group" aria-label="Filtrar eventos por status">' +
              statusFilters.map(f =>
                '<button type="button" class="filter-pill' + (filterStatus === f.id ? ' active' : '') + '" data-event-status-filter="' + f.id + '">' +
                  U.escapeHtml(f.label) +
                '</button>'
              ).join("") +
            '</div>' +
            (hasActiveFilter
              ? '<button type="button" class="btn btn-ghost btn-xs" id="btnResetEventsFilters">Limpar filtros</button>'
              : '') +
          '</div>' +
          '<div class="events-toolbar-selects">' +
            '<div class="field">' +
              '<label for="eventsFilterSubject" class="sr-only">Filtrar por matéria</label>' +
              '<select id="eventsFilterSubject" class="select" aria-label="Filtrar por matéria">' + subjectOptionsHtml + '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label for="eventsFilterType" class="sr-only">Filtrar por tipo</label>' +
              '<select id="eventsFilterType" class="select" aria-label="Filtrar por tipo">' + typeOptionsHtml + '</select>' +
            '</div>' +
          '</div>' +
        '</div>' +

        listHtml +
      '</div>'
    );
  }

  function renderEventCard(item) {
    const ev = item.event;
    const sub = item.subject;
    const st = item.statusInfo;
    const accentColor = sub ? sub.color : "#6366f1";
    const subjectLabel = sub ? sub.name : "Geral do semestre";
    const weekday = U.getIsoWeekdayShort(ev.date);
    const shortDate = U.formatDateShortBr(ev.date);
    const fullDate = U.formatDateBr(ev.date);
    const typeLabel = U.getEventTypeLabel(ev.type);

    return (
      '<article class="event-card' + (ev.completed ? ' completed' : '') + (st.urgency === 'overdue' ? ' is-overdue' : '') + '">' +
        '<div class="subject-color-stripe" style="background:' + U.escapeHtml(accentColor) + ';"></div>' +

        '<button type="button" class="event-check-btn' + (ev.completed ? ' checked' : '') + '" ' +
          'data-toggle-event="' + U.escapeHtml(ev.id) + '" ' +
          'aria-pressed="' + (ev.completed ? 'true' : 'false') + '" ' +
          'title="' + (ev.completed ? 'Marcar como pendente' : 'Marcar como concluído') + '" ' +
          'aria-label="' + (ev.completed ? 'Marcar evento como pendente' : 'Marcar evento como concluído') + '">' +
          (ev.completed
            ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
            : '') +
        '</button>' +

        '<div class="event-date-box tabular" title="' + U.escapeHtml(fullDate) + '">' +
          '<span class="event-date-day">' + U.escapeHtml(shortDate) + '</span>' +
          '<span class="event-date-weekday">' + U.escapeHtml(weekday) + '</span>' +
          (ev.time ? '<span class="event-date-time">' + U.escapeHtml(ev.time) + '</span>' : '') +
        '</div>' +

        '<div class="event-main">' +
          '<div class="event-badges">' +
            '<span class="urgency-badge ' + U.escapeHtml(st.urgency) + '">' + U.escapeHtml(st.badgeText) + '</span>' +
            '<span class="event-type-badge type-' + U.escapeHtml(ev.type) + '">' + U.escapeHtml(typeLabel) + '</span>' +
            '<span class="event-subject-pill">' +
              '<span class="subject-dot" style="background:' + U.escapeHtml(accentColor) + ';"></span>' +
              '<span>' + U.escapeHtml(subjectLabel) + '</span>' +
            '</span>' +
          '</div>' +
          '<h3 class="event-title">' + U.escapeHtml(ev.title) + '</h3>' +
          (ev.note
            ? '<p class="event-note">' + U.escapeHtml(ev.note) + '</p>'
            : '') +
          (st.urgency === "overdue" && st.detailText
            ? '<div class="event-meta-line danger">' + U.escapeHtml(fullDate) + ' • ' + U.escapeHtml(st.detailText) + '</div>'
            : '<div class="event-meta-line">' + U.escapeHtml(fullDate) + (ev.time ? ' às ' + U.escapeHtml(ev.time) : '') + '</div>') +
        '</div>' +

        '<div class="event-actions">' +
          '<button type="button" class="btn btn-ghost btn-xs" data-edit-event="' + U.escapeHtml(ev.id) + '">Editar</button>' +
          '<button type="button" class="btn btn-danger btn-xs" data-delete-event="' + U.escapeHtml(ev.id) + '">Excluir</button>' +
        '</div>' +
      '</article>'
    );
  }

  function toggleEventCompleted(eventId) {
    const sem = Storage.getActiveSemester();
    if (!sem || !Array.isArray(sem.events)) return;
    const ev = sem.events.find(e => e.id === eventId);
    if (!ev) return;
    ev.completed = !ev.completed;
    Storage.saveState();
    window.PortalApp.renderAll();
    U.showToast(ev.completed ? 'Marcado como concluído!' : 'Marcado como pendente.', ev.completed ? "success" : "info");
  }

  function openEventModal(eventObj, presetSubjectId) {
    const sem = Storage.getActiveSemester();
    if (!sem) {
      U.showToast("Crie um semestre antes de cadastrar eventos.", "error");
      return;
    }

    const isEdit = Boolean(eventObj);
    document.getElementById("eventModalTitle").textContent = isEdit ? "Editar Prova / Entrega" : "Nova Prova / Entrega";
    document.getElementById("eventSubmitBtn").textContent = isEdit ? "Salvar Alterações" : "Cadastrar Evento";
    document.getElementById("eventIdInput").value = isEdit ? eventObj.id : "";
    document.getElementById("eventTitleInput").value = isEdit ? eventObj.title : "";

    const typeSelect = document.getElementById("eventTypeSelect");
    typeSelect.innerHTML = U.EVENT_TYPES.map(t =>
      '<option value="' + U.escapeHtml(t.id) + '">' + U.escapeHtml(t.label) + '</option>'
    ).join("");
    typeSelect.value = isEdit ? eventObj.type : "exam";

    const subSelect = document.getElementById("eventSubjectSelect");
    subSelect.innerHTML =
      '<option value="">Geral do semestre (sem matéria específica)</option>' +
      sem.subjects.map(s =>
        '<option value="' + U.escapeHtml(s.id) + '">' +
          U.escapeHtml(s.name) + (s.code ? ' (' + U.escapeHtml(s.code) + ')' : '') +
        '</option>'
      ).join("");
    const targetSubId = isEdit ? (eventObj.subjectId || "") : (presetSubjectId || "");
    subSelect.value = sem.subjects.some(s => s.id === targetSubId) ? targetSubId : "";

    document.getElementById("eventDateInput").value = isEdit ? eventObj.date : U.getTodayIso();
    document.getElementById("eventTimeInput").value = isEdit ? (eventObj.time || "") : "";
    document.getElementById("eventNoteInput").value = isEdit ? (eventObj.note || "") : "";

    const completedWrap = document.getElementById("eventCompletedFieldWrap");
    const completedInput = document.getElementById("eventCompletedInput");
    completedInput.checked = isEdit ? Boolean(eventObj.completed) : false;
    if (completedWrap) {
      completedWrap.classList.toggle("hidden", !isEdit);
    }

    const err = document.getElementById("eventFormError");
    err.textContent = "";
    err.classList.add("hidden");

    U.openModal("eventModalBackdrop");
    setTimeout(() => document.getElementById("eventTitleInput").focus(), 40);
  }

  function confirmDeleteEvent(ev) {
    if (!ev) return;
    U.openConfirmModal({
      title: "Excluir evento",
      bodyHtml:
        '<p style="margin:0;">Deseja excluir <strong>' + U.escapeHtml(ev.title) + '</strong> (' + U.escapeHtml(U.formatDateBr(ev.date)) + ')?</p>' +
        '<p style="margin:0;color:var(--text-secondary);font-size:0.86rem;">Esta ação não pode ser desfeita.</p>',
      buttons: [
        { label: "Cancelar", className: "btn btn-secondary" },
        {
          label: "Excluir Evento",
          className: "btn btn-danger-solid",
          onClick: () => {
            const sem = Storage.getActiveSemester();
            if (!sem || !Array.isArray(sem.events)) return;
            const idx = sem.events.findIndex(e => e.id === ev.id);
            if (idx !== -1) {
              sem.events.splice(idx, 1);
              Storage.saveState();
              window.PortalApp.renderAll();
              U.showToast('Evento "' + ev.title + '" excluído.', "info");
            }
          }
        }
      ]
    });
  }

  function resetFilters() {
    ST.uiState.eventFilterStatus = "all";
    ST.uiState.eventFilterSubjectId = "all";
    ST.uiState.eventFilterType = "all";
    window.PortalApp.renderActiveTab();
  }

  function bindEvents() {
    const btnCreateSem = document.getElementById("btnEventsCreateSem");
    if (btnCreateSem) {
      btnCreateSem.addEventListener("click", () => window.PortalApp.TabSemesters.openSemesterModal(null));
    }

    const btnNew = document.getElementById("btnNewEvent");
    if (btnNew) btnNew.addEventListener("click", () => openEventModal(null));

    const btnEmptyAdd = document.getElementById("btnEmptyAddEvent");
    if (btnEmptyAdd) btnEmptyAdd.addEventListener("click", () => openEventModal(null));

    document.querySelectorAll("[data-event-status-filter]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.eventFilterStatus = btn.getAttribute("data-event-status-filter") || "all";
        window.PortalApp.renderActiveTab();
      });
    });

    const selSub = document.getElementById("eventsFilterSubject");
    if (selSub) {
      selSub.addEventListener("change", () => {
        ST.uiState.eventFilterSubjectId = selSub.value || "all";
        window.PortalApp.renderActiveTab();
      });
    }

    const selType = document.getElementById("eventsFilterType");
    if (selType) {
      selType.addEventListener("change", () => {
        ST.uiState.eventFilterType = selType.value || "all";
        window.PortalApp.renderActiveTab();
      });
    }

    const btnReset = document.getElementById("btnResetEventsFilters");
    if (btnReset) btnReset.addEventListener("click", resetFilters);

    const btnResetEmpty = document.getElementById("btnResetEventsFiltersEmpty");
    if (btnResetEmpty) btnResetEmpty.addEventListener("click", resetFilters);

    document.querySelectorAll("[data-toggle-event]").forEach(btn => {
      btn.addEventListener("click", () => {
        toggleEventCompleted(btn.getAttribute("data-toggle-event"));
      });
    });

    document.querySelectorAll("[data-edit-event]").forEach(btn => {
      btn.addEventListener("click", () => {
        const sem = Storage.getActiveSemester();
        if (!sem) return;
        const id = btn.getAttribute("data-edit-event");
        const ev = (sem.events || []).find(e => e.id === id);
        if (ev) openEventModal(ev);
      });
    });

    document.querySelectorAll("[data-delete-event]").forEach(btn => {
      btn.addEventListener("click", () => {
        const sem = Storage.getActiveSemester();
        if (!sem) return;
        const id = btn.getAttribute("data-delete-event");
        const ev = (sem.events || []).find(e => e.id === id);
        if (ev) confirmDeleteEvent(ev);
      });
    });
  }

  function initStaticModalListeners() {
    const form = document.getElementById("eventForm");
    if (!form) return;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const sem = Storage.getActiveSemester();
      if (!sem) return;
      if (!Array.isArray(sem.events)) sem.events = [];

      const id = document.getElementById("eventIdInput").value.trim();
      const title = document.getElementById("eventTitleInput").value.trim();
      const type = document.getElementById("eventTypeSelect").value;
      const subjectId = document.getElementById("eventSubjectSelect").value;
      const date = document.getElementById("eventDateInput").value.trim();
      const rawTime = document.getElementById("eventTimeInput").value.trim();
      const note = document.getElementById("eventNoteInput").value.trim();
      const completed = document.getElementById("eventCompletedInput").checked;
      const errEl = document.getElementById("eventFormError");

      function setErr(msg) {
        errEl.textContent = msg;
        errEl.classList.remove("hidden");
      }

      if (!title) return setErr("Informe o título do evento (ex: P2 Química Orgânica).");
      if (!U.isValidIsoDate(date)) return setErr("Informe uma data válida.");

      let time = "";
      if (rawTime) {
        const mins = U.timeToMinutes(rawTime);
        if (!Number.isFinite(mins)) return setErr("Informe um horário válido ou deixe o campo em branco.");
        time = U.minutesToTime(mins);
      }

      const validTypes = U.EVENT_TYPES.map(t => t.id);
      const safeType = validTypes.includes(type) ? type : "other";
      const safeSubjectId = subjectId && sem.subjects.some(s => s.id === subjectId) ? subjectId : "";

      if (id) {
        const existing = sem.events.find(ev => ev.id === id);
        if (existing) {
          existing.title = title;
          existing.type = safeType;
          existing.subjectId = safeSubjectId;
          existing.date = date;
          existing.time = time;
          existing.note = note;
          existing.completed = completed;
          Storage.saveState();
          U.closeModal("eventModalBackdrop");
          window.PortalApp.renderAll();
          U.showToast("Evento atualizado!", "success");
        }
      } else {
        sem.events.push({
          id: U.generateId("evt"),
          title,
          type: safeType,
          subjectId: safeSubjectId,
          date,
          time,
          note,
          completed: false
        });
        Storage.saveState();
        U.closeModal("eventModalBackdrop");
        window.PortalApp.renderAll();
        U.showToast('Evento "' + title + '" adicionado ao mural!', "success");
      }
    });
  }

  window.PortalApp.TabEvents = {
    render,
    bindEvents,
    openEventModal,
    toggleEventCompleted,
    initStaticModalListeners
  };
})();
