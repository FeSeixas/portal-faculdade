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
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' +
          '</div>' +
          '<h3>Nenhum semestre selecionado</h3>' +
          '<p>Crie um semestre e cadastre suas matérias para calcular automaticamente o limite exato de faltas em minutos e aulas.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" id="btnAbsCreateSemester">+ Criar primeiro semestre</button>' +
          '</div>' +
        '</div>'
      );
    }
    if (!sem.subjects.length) {
      return (
        '<div class="empty-state">' +
          '<div class="empty-state-icon" aria-hidden="true">' +
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' +
          '</div>' +
          '<h3>Nenhuma matéria em ' + U.escapeHtml(sem.name) + '</h3>' +
          '<p>Cadastre suas matérias com carga horária e horários semanais para calcular automaticamente o limite exato em minutos e aulas.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" id="btnAbsAddSubject">+ Nova Matéria</button>' +
          '</div>' +
        '</div>'
      );
    }

    const summary = (renderCtx && renderCtx.summary) ? renderCtx.summary : Calc.calculateSemesterSummary(sem);

    return (
      '<div class="stack-lg">' +
        '<div class="page-header">' +
          '<div>' +
            '<h2>Controle de Faltas — ' + U.escapeHtml(sem.name) + '</h2>' +
            '<p>Cálculo em minutos reais (carga horária × 60 × limite %) convertido pela duração real de cada aula, sempre arredondado para baixo.</p>' +
          '</div>' +
        '</div>' +

        '<div class="summary-grid-4">' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Faltas Registradas</span>' +
            '<span class="kpi-value tabular">' + summary.totalAbsencesLogged + '</span>' +
            '<span class="kpi-sub">Total no semestre ' + U.escapeHtml(sem.name) + '</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Seguras (≤ 60%)</span>' +
            '<span class="kpi-value tabular safe">' + summary.absenceSafeCount + '</span>' +
            '<span class="kpi-sub">Dentro da zona verde</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Em Atenção (&gt; 60%)</span>' +
            '<span class="kpi-value tabular' + (summary.absenceWarningCount > 0 ? ' warning' : '') + '">' + summary.absenceWarningCount + '</span>' +
            '<span class="kpi-sub">Zona amarela</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Críticas / Reprovadas</span>' +
            '<span class="kpi-value tabular' + (summary.absenceDangerCount > 0 ? ' danger' : '') + '">' + summary.absenceDangerCount + '</span>' +
            '<span class="kpi-sub">Última falta ou excedido</span>' +
          '</div>' +
        '</div>' +

        '<div class="absences-grid">' +
          sem.subjects.map(sub => renderSubjectAbsenceCard(sub, summary.absencesById)).join("") +
        '</div>' +
      '</div>'
    );
  }

  function renderSubjectAbsenceCard(sub, absencesById) {
    const a = (absencesById && absencesById[sub.id]) || Calc.calculateAbsences(sub);
    const pctClamped = Math.min(100, Math.max(0, a.percentUsed));

    const remainingMain = a.isFailed
      ? "Excedeu"
      : (a.remainingClasses <= 0 ? "0 aulas" : a.remainingClasses + (a.remainingClasses === 1 ? " aula" : " aulas"));

    const remainingSub = a.isFailed
      ? "+" + U.formatDuration(Math.abs(a.remainingMinutes)) + " além"
      : U.formatDuration(a.remainingMinutes) + " (" + a.remainingMinutes + " min)";

    const maxSub = a.durationSource === "schedule"
      ? "aulas de " + U.formatDuration(a.refClassMinutes)
      : "padrão " + U.formatDuration(a.refClassMinutes) + " (sem grade)";

    const mixedNoteHtml = a.hasMixedDurations
      ? '<div class="field-hint">Durações variadas na grade: ' +
          a.perDurationBreakdown.map(item =>
            '<strong>' + U.formatDuration(item.durationMinutes) + '</strong> (máx. ' + item.maxClasses + ', restam ' + item.remainingClasses + ')'
          ).join(" • ") +
        '</div>'
      : '';

    // 1-click quick absence buttons per scheduled day
    let quickButtonsHtml = "";
    if (a.schedules.length > 0) {
      quickButtonsHtml = a.schedules.map(sch =>
        '<button type="button" class="quick-absence-btn" data-quick-abs-sub="' + U.escapeHtml(sub.id) + '" data-quick-abs-sch="' + U.escapeHtml(sch.id) + '">' +
          '+ Falta ' + U.getDayShort(sch.day) + ' (' + U.formatDuration(sch.durationMinutes) + ')' +
        '</button>'
      ).join("");
    } else {
      quickButtonsHtml =
        '<button type="button" class="quick-absence-btn" data-quick-abs-default="' + U.escapeHtml(sub.id) + '">' +
          '+ Falta padrão (' + U.formatDuration(a.refClassMinutes) + ')' +
        '</button>';
    }

    const sortedAbsences = (sub.absences || []).slice().reverse();
    const historyHtml = sortedAbsences.length
      ? '<div class="absence-history">' +
          '<div class="absence-history-head">' +
            '<span>Histórico de faltas (' + sortedAbsences.length + ')</span>' +
            '<button type="button" class="btn btn-ghost btn-xs" data-undo-last-abs="' + U.escapeHtml(sub.id) + '">Desfazer última</button>' +
          '</div>' +
          '<div class="absence-history-list">' +
            sortedAbsences.map(abs =>
              '<div class="absence-history-item">' +
                '<div class="absence-history-info">' +
                  '<div class="absence-history-top">' +
                    '<strong class="tabular">' + U.formatDateBr(abs.date) + '</strong>' +
                    '<span class="tabular" style="color:var(--red-light);font-weight:700;">-' + U.formatDuration(abs.durationMinutes) + '</span>' +
                    '<span style="color:var(--text-secondary);">' + U.escapeHtml(abs.scheduleLabel || "Manual") + '</span>' +
                  '</div>' +
                  (abs.note ? '<div class="absence-history-note">' + U.escapeHtml(abs.note) + '</div>' : '') +
                '</div>' +
                '<button type="button" class="btn btn-secondary btn-xs" data-remove-abs-sub="' + U.escapeHtml(sub.id) + '" data-remove-abs-id="' + U.escapeHtml(abs.id) + '">Desfazer</button>' +
              '</div>'
            ).join("") +
          '</div>' +
        '</div>'
      : '<div class="field-hint" style="border-top:1px solid var(--border);padding-top:9px;">Nenhuma falta registrada nesta matéria.</div>';

    return (
      '<article class="absence-card status-' + a.status + '" data-absence-card-id="' + U.escapeHtml(sub.id) + '">' +
        '<div class="subject-color-stripe" style="background:' + U.escapeHtml(sub.color) + ';"></div>' +

        '<div class="absence-card-head">' +
          '<div style="min-width:0;">' +
            '<h3 class="subject-card-title">' + U.escapeHtml(sub.name) + '</h3>' +
            '<div class="subject-card-meta tabular" style="margin-top:3px;">' +
              '<span>' + a.workloadHours + 'h totais</span>' +
              '<span>•</span>' +
              '<span>Limite ' + a.maxAbsencePercent + '% = ' + U.formatDuration(a.maxAllowedMinutes) + ' (' + a.maxAllowedMinutes + ' min)</span>' +
            '</div>' +
          '</div>' +
          '<span class="absence-status-pill ' + a.status + '">' + U.escapeHtml(a.statusLabel) + '</span>' +
        '</div>' +

        '<div class="absence-stats-row">' +
          '<div class="absence-stat-box">' +
            '<span class="lbl">Faltadas</span>' +
            '<span class="val tabular">' + U.formatDuration(a.usedMinutes) + '</span>' +
            '<span class="sub tabular">' + a.usedMinutes + ' min (' + a.absenceCount + ' reg.)</span>' +
          '</div>' +
          '<div class="absence-stat-box">' +
            '<span class="lbl">Restantes</span>' +
            '<span class="val tabular" style="color:' + (a.status === "danger" ? "var(--red-light)" : a.status === "warning" ? "var(--amber-light)" : "var(--green-light)") + ';">' + remainingMain + '</span>' +
            '<span class="sub tabular">' + remainingSub + '</span>' +
          '</div>' +
          '<div class="absence-stat-box">' +
            '<span class="lbl">Máx. Aulas</span>' +
            '<span class="val tabular">' + a.maxClasses + (a.maxClasses === 1 ? ' aula' : ' aulas') + '</span>' +
            '<span class="sub tabular">' + maxSub + '</span>' +
          '</div>' +
        '</div>' +

        mixedNoteHtml +

        '<div>' +
          '<div class="progress-wrap">' +
            '<div class="progress-fill ' + a.status + '" style="width:' + pctClamped.toFixed(1) + '%;"></div>' +
            '<div class="progress-marker" style="left:60%;" title="Atenção: 60% do limite"></div>' +
          '</div>' +
          '<div class="progress-legend tabular">' +
            '<span>Uso: ' + a.percentUsed.toFixed(1).replace(".", ",") + '%</span>' +
            '<span>Alerta: 60%</span>' +
            '<span>Limite: ' + U.formatDuration(a.maxAllowedMinutes) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="absence-quick-actions">' +
          quickButtonsHtml +
          '<button type="button" class="btn btn-secondary btn-xs" data-open-manual-abs="' + U.escapeHtml(sub.id) + '">+ Manual / Obs.</button>' +
        '</div>' +

        historyHtml +
      '</article>'
    );
  }

  function recordQuickAbsence(subject, schedule) {
    if (!subject) return;
    let dur = subject.defaultClassMinutes || 100;
    let label = "Aula padrão (" + U.formatDuration(dur) + ")";

    if (schedule) {
      const sMin = U.timeToMinutes(schedule.start);
      const eMin = U.timeToMinutes(schedule.end);
      if (Number.isFinite(sMin) && Number.isFinite(eMin) && eMin > sMin) {
        dur = eMin - sMin;
        label = U.getDayLabel(schedule.day) + " (" + schedule.start + "–" + schedule.end + ")";
      }
    }

    subject.absences.push({
      id: U.generateId("abs"),
      date: U.getTodayIso(),
      durationMinutes: dur,
      scheduleLabel: label,
      note: ""
    });
    Storage.saveState();
    window.PortalApp.renderAll();
    U.showToast("Falta de " + U.formatDuration(dur) + ' registrada em "' + subject.name + '".', "info");
  }

  function openAbsenceModal(subject) {
    if (!subject) return;
    const a = Calc.calculateAbsences(subject);

    document.getElementById("absenceSubjectIdInput").value = subject.id;
    document.getElementById("absenceModalSubjectLabel").textContent = subject.name + " • Limite restante: " + (a.isFailed ? "Excedido" : U.formatDuration(a.remainingMinutes));
    document.getElementById("absenceDateInput").value = U.getTodayIso();
    document.getElementById("absenceNoteInput").value = "";

    const presetWrap = document.getElementById("absencePresetWrap");
    const presetSelect = document.getElementById("absencePresetSelect");
    presetSelect.innerHTML = "";

    if (a.schedules.length > 0) {
      presetWrap.classList.remove("hidden");
      const manualOpt = document.createElement("option");
      manualOpt.value = "";
      manualOpt.textContent = "Duração manual personalizada";
      presetSelect.appendChild(manualOpt);

      a.schedules.forEach((sch, idx) => {
        const opt = document.createElement("option");
        opt.value = String(sch.durationMinutes) + "|" + U.getDayLabel(sch.day) + " (" + sch.start + "–" + sch.end + ")";
        opt.textContent = U.getDayLabel(sch.day) + " " + sch.start + "–" + sch.end + " (" + U.formatDuration(sch.durationMinutes) + ")";
        if (idx === 0) opt.selected = true;
        presetSelect.appendChild(opt);
      });

      const firstDur = a.schedules[0].durationMinutes;
      document.getElementById("absenceHoursInput").value = String(Math.floor(firstDur / 60));
      document.getElementById("absenceMinutesInput").value = String(firstDur % 60);
    } else {
      presetWrap.classList.add("hidden");
      const def = a.refClassMinutes || 100;
      document.getElementById("absenceHoursInput").value = String(Math.floor(def / 60));
      document.getElementById("absenceMinutesInput").value = String(def % 60);
    }

    const err = document.getElementById("absenceFormError");
    err.textContent = "";
    err.classList.add("hidden");

    U.openModal("absenceModalBackdrop");
    U.focusIfDesktop("absenceNoteInput");
  }

  function initStaticModalListeners() {
    document.getElementById("absencePresetSelect").addEventListener("change", (e) => {
      const val = e.target.value;
      if (!val) return;
      const parts = val.split("|");
      const dur = parseInt(parts[0], 10);
      if (Number.isFinite(dur) && dur > 0) {
        document.getElementById("absenceHoursInput").value = String(Math.floor(dur / 60));
        document.getElementById("absenceMinutesInput").value = String(dur % 60);
      }
    });

    document.getElementById("absenceForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const subId = document.getElementById("absenceSubjectIdInput").value;
      const sub = Storage.getActiveSubjects().find(s => s.id === subId);
      if (!sub) return;

      const rawDate = (document.getElementById("absenceDateInput").value || "").trim();
      const date = rawDate || U.getTodayIso();
      const hours = parseInt(document.getElementById("absenceHoursInput").value, 10) || 0;
      const minutes = parseInt(document.getElementById("absenceMinutesInput").value, 10) || 0;
      const note = document.getElementById("absenceNoteInput").value.trim();
      const presetVal = document.getElementById("absencePresetSelect").value;
      const errEl = document.getElementById("absenceFormError");

      if (!U.isValidIsoDate(date)) {
        errEl.textContent = "Informe uma data válida para a falta.";
        errEl.classList.remove("hidden");
        return;
      }

      const totalMinutes = hours * 60 + minutes;
      if (hours < 0 || minutes < 0 || minutes > 59 || totalMinutes <= 0) {
        errEl.textContent = "Informe uma duração válida maior que 0 minutos.";
        errEl.classList.remove("hidden");
        return;
      }

      let scheduleLabel = "Manual (" + U.formatDuration(totalMinutes) + ")";
      if (presetVal) {
        const parts = presetVal.split("|");
        if (parseInt(parts[0], 10) === totalMinutes && parts[1]) {
          scheduleLabel = parts[1];
        }
      }

      sub.absences.push({
        id: U.generateId("abs"),
        date,
        durationMinutes: totalMinutes,
        scheduleLabel,
        note
      });

      Storage.saveState();
      U.closeModal("absenceModalBackdrop");
      window.PortalApp.renderAll();
      U.showToast("Falta registrada em \"" + sub.name + "\"!", "success");
    });
  }

  function bindEvents() {
    const btnCreateSem = document.getElementById("btnAbsCreateSemester");
    if (btnCreateSem) btnCreateSem.addEventListener("click", () => window.PortalApp.TabSemesters.openSemesterModal(null));

    const btnAdd = document.getElementById("btnAbsAddSubject");
    if (btnAdd) btnAdd.addEventListener("click", () => window.PortalApp.TabSemesters.openSubjectModal(null));

    if (ST.uiState.focusAbsenceSubjectId) {
      const targetId = ST.uiState.focusAbsenceSubjectId;
      ST.uiState.focusAbsenceSubjectId = null;
      const cards = document.querySelectorAll("[data-absence-card-id]");
      for (let i = 0; i < cards.length; i++) {
        if (cards[i].getAttribute("data-absence-card-id") === targetId) {
          const el = cards[i];
          el.classList.add("focus-highlight");
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => el.classList.remove("focus-highlight"), 1800);
          break;
        }
      }
    }

    document.querySelectorAll("[data-quick-abs-sub]").forEach(btn => {
      btn.addEventListener("click", () => {
        const subId = btn.getAttribute("data-quick-abs-sub");
        const schId = btn.getAttribute("data-quick-abs-sch");
        const sub = Storage.getActiveSubjects().find(s => s.id === subId);
        const sch = sub ? (sub.schedules || []).find(x => x.id === schId) : null;
        if (sub && sch) recordQuickAbsence(sub, sch);
      });
    });

    document.querySelectorAll("[data-quick-abs-default]").forEach(btn => {
      btn.addEventListener("click", () => {
        const subId = btn.getAttribute("data-quick-abs-default");
        const sub = Storage.getActiveSubjects().find(s => s.id === subId);
        if (sub) recordQuickAbsence(sub, null);
      });
    });

    document.querySelectorAll("[data-open-manual-abs]").forEach(btn => {
      btn.addEventListener("click", () => {
        const subId = btn.getAttribute("data-open-manual-abs");
        const sub = Storage.getActiveSubjects().find(s => s.id === subId);
        if (sub) openAbsenceModal(sub);
      });
    });

    document.querySelectorAll("[data-undo-last-abs]").forEach(btn => {
      btn.addEventListener("click", () => {
        const subId = btn.getAttribute("data-undo-last-abs");
        const sub = Storage.getActiveSubjects().find(s => s.id === subId);
        if (sub && sub.absences.length) {
          const removed = sub.absences.pop();
          Storage.saveState();
          window.PortalApp.renderAll();
          U.showToast("Falta de " + U.formatDuration(removed.durationMinutes) + " desfeita.", "info");
        }
      });
    });

    document.querySelectorAll("[data-remove-abs-id]").forEach(btn => {
      btn.addEventListener("click", () => {
        const subId = btn.getAttribute("data-remove-abs-sub");
        const absId = btn.getAttribute("data-remove-abs-id");
        const sub = Storage.getActiveSubjects().find(s => s.id === subId);
        if (!sub) return;
        const idx = sub.absences.findIndex(x => x.id === absId);
        if (idx !== -1) {
          const removed = sub.absences.splice(idx, 1)[0];
          Storage.saveState();
          window.PortalApp.renderAll();
          U.showToast("Falta de " + U.formatDuration(removed.durationMinutes) + " removida.", "info");
        }
      });
    });
  }

  window.PortalApp.TabAbsences = {
    render,
    bindEvents,
    recordQuickAbsence,
    openAbsenceModal,
    initStaticModalListeners
  };
})();
