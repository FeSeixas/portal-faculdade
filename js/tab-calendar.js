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
          '<h3>Nenhum semestre ativo</h3>' +
          '<p>Crie um semestre e cadastre matérias com horários semanais para montar sua grade automaticamente.</p>' +
          '<div class="empty-actions"><button type="button" class="btn btn-primary" id="btnCalGoSemesters">Ir para Semestres</button></div>' +
        '</div>'
      );
    }

    const subjects = sem.subjects;
    const scheduleInfo = (renderCtx && renderCtx.summary && renderCtx.summary.scheduleInfo)
      ? renderCtx.summary.scheduleInfo
      : Calc.detectScheduleConflicts(subjects);
    const { blocksByDay, conflicts } = scheduleInfo;

    // Collect all blocks to find dynamic time range
    const allBlocks = [];
    U.DAYS.forEach(d => {
      blocksByDay[d.id].forEach(b => allBlocks.push(b));
    });

    const todayWeekday = U.getCurrentWeekday(); // 1..6 for Mon..Sat

    const conflictBanner = conflicts.length > 0
      ? '<div class="alert-banner danger">' +
          '<div class="alert-banner-content">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;margin-top:2px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' +
            '<div>' +
              '<div class="alert-banner-title">Choque de horário detectado (' + conflicts.length + (conflicts.length === 1 ? ' conflito' : ' conflitos') + ')</div>' +
              '<ul class="alert-banner-list">' +
                conflicts.map(c =>
                  '<li><strong>' + U.getDayLabel(c.day) + '</strong>: ' +
                    U.escapeHtml(c.a.subjectName) + ' (' + c.a.start + '–' + c.a.end + ') conflita com ' +
                    U.escapeHtml(c.b.subjectName) + ' (' + c.b.start + '–' + c.b.end + ')' +
                  '</li>'
                ).join("") +
              '</ul>' +
            '</div>' +
          '</div>' +
        '</div>'
      : '';

    if (!allBlocks.length) {
      return (
        '<div class="stack-lg">' +
          '<div class="page-header">' +
            '<div>' +
              '<h2>Calendário Semanal — ' + U.escapeHtml(sem.name) + '</h2>' +
              '<p>Grade montada automaticamente de Segunda a Sábado a partir dos horários das matérias.</p>' +
            '</div>' +
            '<div class="page-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="btnCalOpenPlanner">Planejar próximo semestre</button>' +
              '<button type="button" class="btn btn-primary btn-sm" id="btnCalAddSubject">+ Nova Matéria</button>' +
            '</div>' +
          '</div>' +
          '<div class="empty-state">' +
            '<div class="empty-state-icon" aria-hidden="true">' +
              '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' +
            '</div>' +
            '<h3>Nenhum horário semanal cadastrado</h3>' +
            '<p>Adicione horários nas suas matérias (na aba Semestres e Grade) para visualizar sua semana completa aqui.</p>' +
            '<div class="empty-actions">' +
              '<button type="button" class="btn btn-primary" id="btnCalGoSemesters">Gerenciar Matérias</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    // Dynamic grid range (bounded strictly to 00:00..24:00, minimum 6-hour window)
    const minStart = Math.min.apply(null, allBlocks.map(b => b.startMin));
    const maxEnd = Math.max.apply(null, allBlocks.map(b => b.endMin));
    let startHour = Math.max(0, Math.floor(minStart / 60));
    let endHour = Math.min(24, Math.ceil(maxEnd / 60));
    if (endHour - startHour < 6) {
      const missing = 6 - (endHour - startHour);
      const addAfter = Math.min(missing, 24 - endHour);
      endHour += addAfter;
      const addBefore = missing - addAfter;
      startHour = Math.max(0, startHour - addBefore);
    }
    const gridStartMin = startHour * 60;
    const gridEndMin = endHour * 60;
    const totalHours = Math.max(1, endHour - startHour);
    const HOUR_HEIGHT = 64; // px per hour
    const totalHeight = totalHours * HOUR_HEIGHT;

    // Desktop header
    const headerCells = '<div class="cal-head-cell">Hora</div>' + U.DAYS.map(d => {
      const isToday = d.id === todayWeekday;
      return (
        '<div class="cal-head-cell' + (isToday ? ' today' : '') + '">' +
          '<span>' + d.label + '</span>' +
          (isToday ? '<span class="today-pill">Hoje</span>' : '') +
        '</div>'
      );
    }).join("");

    // Time labels column
    let timeLabelsHtml = "";
    for (let h = startHour; h < endHour; h++) {
      const top = (h - startHour) * HOUR_HEIGHT;
      timeLabelsHtml += '<div class="cal-time-label tabular" style="top:' + (top + 10) + 'px;">' + String(h).padStart(2, "0") + ':00</div>';
    }

    // Hour horizontal guide lines
    let hourLinesHtml = "";
    for (let h = 0; h < totalHours; h++) {
      hourLinesHtml += '<div class="cal-hour-line" style="top:' + (h * HOUR_HEIGHT) + 'px;"></div>';
    }

    // Day columns
    const dayColsHtml = U.DAYS.map(d => {
      const isToday = d.id === todayWeekday;
      const dayBlocks = blocksByDay[d.id];
      const blocksHtml = dayBlocks.map(b => {
        const topPx = ((b.startMin - gridStartMin) / 60) * HOUR_HEIGHT + 2;
        const heightPx = Math.max(36, ((b.endMin - b.startMin) / 60) * HOUR_HEIGHT - 4);
        const widthPct = 100 / b.colTotal;
        const leftPct = b.colIndex * widthPct;
        const bg = U.hexToRgba(b.color, 0.22);

        return (
          '<button type="button" class="cal-block' + (b.hasConflict ? ' conflict' : '') + (b.colTotal >= 2 ? ' is-narrow' : '') + '" ' +
            'data-cal-subject="' + U.escapeHtml(b.subjectId) + '" data-cal-block="' + U.escapeHtml(b.blockId) + '" ' +
            'style="top:' + topPx.toFixed(1) + 'px;height:' + heightPx.toFixed(1) + 'px;' +
            'left:calc(' + leftPct.toFixed(2) + '% + 3px);width:calc(' + widthPct.toFixed(2) + '% - 6px);' +
            'background:' + bg + ';border-left-color:' + U.escapeHtml(b.color) + ';" ' +
            'title="' + U.escapeHtml(b.subjectName + ' • ' + b.start + '–' + b.end + (b.room ? ' • ' + b.room : '')) + '">' +
            '<span class="cal-block-name">' + U.escapeHtml(b.subjectName) + '</span>' +
            '<span class="cal-block-time tabular">' + U.escapeHtml(b.start) + '–' + U.escapeHtml(b.end) + '</span>' +
            (b.room ? '<span class="cal-block-room">' + U.escapeHtml(b.room) + '</span>' : '') +
            (b.hasConflict ? '<span class="cal-conflict-tag" title="Choque de horário">⚠<span class="cal-conflict-label"> Choque</span></span>' : '') +
          '</button>'
        );
      }).join("");

      return (
        '<div class="cal-day-col' + (isToday ? ' today' : '') + '" style="height:' + totalHeight + 'px;">' +
          hourLinesHtml +
          blocksHtml +
        '</div>'
      );
    }).join("");

    // Mobile view (selected day)
    const activeDay = ST.uiState.mobileCalendarDay || 1;
    const mobileTabsHtml = U.DAYS.map(d => {
      const isToday = d.id === todayWeekday;
      const isActive = d.id === activeDay;
      const count = blocksByDay[d.id].length;
      return (
        '<button type="button" class="mobile-day-tab' + (isToday ? ' today' : '') + (isActive ? ' active' : '') + '" data-mobile-day="' + d.id + '">' +
          '<div>' + d.short + '</div>' +
          '<div style="font-size:0.68rem;opacity:0.8;" class="tabular">' + count + '</div>' +
        '</button>'
      );
    }).join("");

    const mobileBlocks = blocksByDay[activeDay] || [];
    const mobileListHtml = mobileBlocks.length
      ? mobileBlocks.map(b =>
          '<button type="button" class="mobile-class-card' + (b.hasConflict ? ' conflict' : '') + '" ' +
            'data-cal-subject="' + U.escapeHtml(b.subjectId) + '" data-cal-block="' + U.escapeHtml(b.blockId) + '" ' +
            'style="border-left-color:' + U.escapeHtml(b.color) + ';">' +
            '<div style="min-width:0;">' +
              '<div style="font-weight:700;font-size:0.95rem;">' + U.escapeHtml(b.subjectName) + '</div>' +
              '<div style="font-size:0.8rem;color:var(--text-secondary);">' +
                (b.room ? U.escapeHtml(b.room) : 'Sem sala definida') +
                (b.professor ? ' • ' + U.escapeHtml(b.professor) : '') +
              '</div>' +
              (b.hasConflict ? '<span class="cal-conflict-tag" style="margin-top:6px;">⚠ Choque de horário</span>' : '') +
            '</div>' +
            '<div style="text-align:right;flex-shrink:0;">' +
              '<div class="tabular" style="font-weight:750;font-size:0.9rem;">' + U.escapeHtml(b.start) + '–' + U.escapeHtml(b.end) + '</div>' +
              '<div class="tabular" style="font-size:0.75rem;color:var(--text-secondary);">' + U.formatDuration(b.durationMinutes) + '</div>' +
            '</div>' +
          '</button>'
        ).join("")
      : '<div class="empty-entries">Nenhuma aula cadastrada para ' + U.getDayLabel(activeDay) + '.</div>';

    return (
      '<div class="stack-lg">' +
        '<div class="page-header">' +
          '<div>' +
            '<h2>Calendário Semanal — ' + U.escapeHtml(sem.name) + '</h2>' +
            '<p>Clique em qualquer aula para registrar falta rapidamente, ver médias ou editar a matéria.</p>' +
          '</div>' +
          '<div class="page-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btnCalOpenPlanner">Planejar próximo semestre</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btnCalAddSubject">+ Nova Matéria</button>' +
          '</div>' +
        '</div>' +

        conflictBanner +

        '<div class="calendar-desktop-wrap">' +
          '<div class="calendar-grid-header">' + headerCells + '</div>' +
          '<div class="calendar-grid-body">' +
            '<div class="cal-time-col" style="height:' + totalHeight + 'px;">' + timeLabelsHtml + '</div>' +
            dayColsHtml +
          '</div>' +
        '</div>' +

        '<div class="calendar-mobile-wrap">' +
          '<div class="mobile-day-tabs">' + mobileTabsHtml + '</div>' +
          '<div class="mobile-day-list">' + mobileListHtml + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function openBlockQuickModal(subjectId, blockId) {
    const sub = Storage.getActiveSubjects().find(s => s.id === subjectId);
    if (!sub) return;
    const sch = (sub.schedules || []).find(s => s.id === blockId);
    if (!sch) return;
    const dur = U.timeToMinutes(sch.end) - U.timeToMinutes(sch.start);

    U.openConfirmModal({
      title: sub.name,
      bodyHtml:
        '<div style="display:flex;flex-direction:column;gap:8px;">' +
          '<div class="info-box">' +
            '<strong>' + U.getDayLabel(sch.day) + ' • ' + U.escapeHtml(sch.start) + '–' + U.escapeHtml(sch.end) + '</strong> (' + U.formatDuration(dur) + ')' +
            (sub.room ? '<br/>Sala: ' + U.escapeHtml(sub.room) : '') +
            (sub.professor ? '<br/>Professor(a): ' + U.escapeHtml(sub.professor) : '') +
          '</div>' +
        '</div>',
      buttons: [
        { label: "Fechar", className: "btn btn-ghost" },
        {
          label: "Editar Matéria",
          className: "btn btn-secondary",
          onClick: () => window.PortalApp.TabSemesters.openSubjectModal(sub)
        },
        {
          label: "Ver Médias",
          className: "btn btn-secondary",
          onClick: () => {
            ST.state.selectedGradeSubjectId = sub.id;
            window.PortalApp.setActiveTab("grades");
          }
        },
        {
          label: "+ Falta (" + U.formatDuration(dur) + ")",
          className: "btn btn-danger",
          onClick: () => {
            window.PortalApp.TabAbsences.recordQuickAbsence(sub, sch);
          }
        }
      ]
    });
  }

  function bindEvents() {
    const btnGoSem = document.getElementById("btnCalGoSemesters");
    if (btnGoSem) btnGoSem.addEventListener("click", () => window.PortalApp.setActiveTab("semesters"));

    const btnAdd = document.getElementById("btnCalAddSubject");
    if (btnAdd) btnAdd.addEventListener("click", () => window.PortalApp.TabSemesters.openSubjectModal(null));

    const btnOpenPlanner = document.getElementById("btnCalOpenPlanner");
    if (btnOpenPlanner) {
      btnOpenPlanner.addEventListener("click", () => {
        ST.uiState.semestersSubTab = "planner";
        window.PortalApp.setActiveTab("semesters");
      });
    }

    document.querySelectorAll("[data-mobile-day]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.mobileCalendarDay = parseInt(btn.getAttribute("data-mobile-day"), 10) || 1;
        window.PortalApp.renderActiveTab();
      });
    });

    document.querySelectorAll("[data-cal-block]").forEach(btn => {
      btn.addEventListener("click", () => {
        openBlockQuickModal(btn.getAttribute("data-cal-subject"), btn.getAttribute("data-cal-block"));
      });
    });
  }

  window.PortalApp.TabCalendar = {
    render,
    bindEvents
  };
})();
