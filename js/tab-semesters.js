(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};
  const U = window.PortalApp.Utils;
  const ST = window.PortalApp.State;
  const Storage = window.PortalApp.Storage;
  const Calc = window.PortalApp.Calc;
  const Catalog = window.PortalApp.SubjectCatalog;

  function render(renderCtx) {
    const sem = (renderCtx && renderCtx.activeSem !== undefined) ? renderCtx.activeSem : Storage.getActiveSemester();
    if (!sem) {
      return renderNoSemesterState();
    }

    const summary = (renderCtx && renderCtx.summary) ? renderCtx.summary : Calc.calculateSemesterSummary(sem);
    const period = Calc.calculateSemesterPeriod(sem);
    const periodCr = Calc.calculateSemesterCR(sem, summary.gradesById);
    const cumulativeCr = Calc.calculateCumulativeCR(ST.state.semesters, summary.gradesById);
    const evSummary = (renderCtx && renderCtx.eventsSummary) ? renderCtx.eventsSummary : Calc.getSemesterEventsSummary(sem);
    const conflictBlockIds = summary.scheduleInfo.conflictBlockIds;

    const semesterPillsHtml = ST.state.semesters.map(item => {
      const active = item.id === sem.id;
      const count = item.subjects.length;
      return (
        '<button type="button" class="semester-pill' + (active ? ' active' : '') + '" data-switch-semester="' + U.escapeHtml(item.id) + '">' +
          (active ? '<span class="pill-dot" aria-hidden="true"></span>' : '') +
          '<span>' + U.escapeHtml(item.name) + '</span>' +
          '<span class="pill-count tabular">(' + count + ')</span>' +
        '</button>'
      );
    }).join("");

    const approvalSummarySub = summary.subjectCount === 0
      ? "Nenhuma matéria cadastrada"
      : summary.approvedCount + " aprov. • " + summary.belowAvgCount + " abaixo" + (summary.noGradeCount > 0 ? " • " + summary.noGradeCount + " sem notas" : "");

    const absenceAlertTotal = summary.absenceDangerCount + summary.absenceWarningCount;
    const absenceValClass = summary.absenceDangerCount > 0 ? " danger" : (summary.absenceWarningCount > 0 ? " warning" : " safe");
    const absenceSub = summary.subjectCount === 0
      ? "Sem alertas"
      : (absenceAlertTotal === 0
        ? "Todas as matérias em nível seguro"
        : summary.absenceDangerCount + " crítica(s) • " + summary.absenceWarningCount + " em atenção (>60%)");

    const conflictBannerHtml = summary.conflictCount > 0
      ? '<div class="alert-banner danger">' +
          '<div class="alert-banner-content">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;margin-top:2px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' +
            '<div>' +
              '<div class="alert-banner-title">Choque de horário detectado (' + summary.conflictCount + (summary.conflictCount === 1 ? ' conflito' : ' conflitos') + ')</div>' +
              '<div style="font-size:0.84rem;color:var(--text-primary);">Há matérias com horários sobrepostos neste semestre. Verifique os detalhes na grade horária.</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-danger btn-sm" id="btnGoCalendarConflicts">Ver no Calendário</button>' +
        '</div>'
      : '';

    const subjectsHtml = sem.subjects.length
      ? '<div class="subjects-grid">' + sem.subjects.map(sub => renderSubjectCard(sub, conflictBlockIds, summary.gradesById, summary.absencesById)).join("") + '</div>'
      : '<div class="empty-state">' +
          '<div class="empty-state-icon" aria-hidden="true">' +
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>' +
          '</div>' +
          '<h3>Nenhuma matéria em ' + U.escapeHtml(sem.name) + '</h3>' +
          '<p>Cadastre suas matérias com carga horária, horários semanais e regras de média para alimentar o Calendário, o Controle de Faltas e a Calculadora automaticamente.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" id="btnEmptyAddSubject">+ Cadastrar primeira matéria</button>' +
            '<button type="button" class="btn btn-secondary" id="btnEmptyImportLegacy">Importar da Calculadora antiga</button>' +
          '</div>' +
        '</div>';

    return (
      '<div class="stack-lg">' +
        '<div class="semester-bar">' +
          '<div class="semester-pills" role="group" aria-label="Semestres cadastrados">' +
            semesterPillsHtml +
          '</div>' +
          '<div class="semester-manage-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btnNewSemester">+ Novo Semestre</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="btnRenameSemester" title="Editar nome e datas do semestre ativo">Editar</button>' +
            '<button type="button" class="btn btn-danger btn-sm" id="btnDeleteSemester" title="Excluir semestre ativo">Excluir</button>' +
          '</div>' +
        '</div>' +

        '<div class="page-header">' +
          '<div>' +
            '<h2>Grade do Semestre ' + U.escapeHtml(sem.name) + '</h2>' +
            '<p>Gerencie suas matérias, horários semanais, carga horária e acompanhe médias e faltas de forma integrada.</p>' +
          '</div>' +
          '<div class="page-actions">' +
            '<button type="button" class="btn btn-primary" id="btnNewSubjectTab1">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' +
              'Nova Matéria' +
            '</button>' +
          '</div>' +
        '</div>' +

        '<div class="summary-grid-4">' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Matérias no Semestre</span>' +
            '<span class="kpi-value tabular">' + summary.subjectCount + '</span>' +
            '<span class="kpi-sub">Semestre ativo: ' + U.escapeHtml(sem.name) + '</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Carga Horária Total</span>' +
            '<span class="kpi-value tabular">' + summary.totalWorkloadHours + 'h</span>' +
            '<span class="kpi-sub">' + summary.totalWorkloadHours * 60 + ' minutos planejados</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Status de Aprovação</span>' +
            '<span class="kpi-value tabular' + (summary.approvedCount > 0 && summary.belowAvgCount === 0 ? ' approved' : '') + '">' + summary.approvedCount + '/' + summary.subjectCount + '</span>' +
            '<span class="kpi-sub">' + U.escapeHtml(approvalSummarySub) + '</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Alertas de Faltas</span>' +
            '<span class="kpi-value tabular' + absenceValClass + '">' + absenceAlertTotal + '</span>' +
            '<span class="kpi-sub">' + U.escapeHtml(absenceSub) + '</span>' +
          '</div>' +
        '</div>' +

        renderOverviewPhase1Row(sem, period, periodCr, cumulativeCr) +
        renderTransportMiniWidget(sem) +
        renderUpcomingEventsWidget(sem, evSummary) +
        conflictBannerHtml +
        subjectsHtml +
      '</div>'
    );
  }

  function getCrValueClass(crValue) {
    if (crValue === null || !Number.isFinite(crValue)) return "";
    if (crValue >= 7.0 - U.EPSILON) return " approved";
    if (crValue < 5.0 - U.EPSILON) return " warning";
    return "";
  }

  function renderPeriodCard(period) {
    if (!period.hasDates) {
      return (
        '<div class="kpi-card surface-card period-card period-unset">' +
          '<div class="period-card-head">' +
            '<span class="kpi-label">Progresso do Período</span>' +
            '<span class="period-status-pill unset">Sem datas</span>' +
          '</div>' +
          '<div class="period-empty-row">' +
            '<div>' +
              '<div class="period-empty-title">Datas do semestre não definidas</div>' +
              '<div class="kpi-sub">Informe início e fim para acompanhar a contagem de dias e o progresso do período.</div>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btnSetSemesterDates">Definir datas</button>' +
          '</div>' +
        '</div>'
      );
    }

    const statusLabel = period.status === "active"
      ? "Em andamento"
      : (period.status === "upcoming" ? "A iniciar" : "Encerrado");
    const fillClass = period.status === "ended" ? "safe" : "accent";
    const pctRounded = Math.round(period.percent);
    const rangeText = U.formatDateBr(period.startDate) + " — " + U.formatDateBr(period.endDate);
    const daysMeta = period.status === "upcoming"
      ? period.totalDays + (period.totalDays === 1 ? " dia previsto" : " dias previstos")
      : period.elapsedDays + " / " + period.totalDays + " dias corridos";

    return (
      '<div class="kpi-card surface-card period-card status-' + period.status + '">' +
        '<div class="period-card-head">' +
          '<div class="period-card-title-group">' +
            '<span class="kpi-label">Progresso do Período</span>' +
            '<span class="period-status-pill ' + period.status + '">' + statusLabel + '</span>' +
          '</div>' +
          '<button type="button" class="btn btn-ghost btn-xs" id="btnEditSemesterDates">Editar datas</button>' +
        '</div>' +
        '<div class="period-headline-row">' +
          '<span class="period-headline">' + U.escapeHtml(period.headline) + '</span>' +
          '<span class="period-percent tabular">' + pctRounded + '%</span>' +
        '</div>' +
        '<div class="progress-wrap">' +
          '<div class="progress-fill ' + fillClass + '" style="width:' + period.percent.toFixed(1) + '%;"></div>' +
        '</div>' +
        '<div class="period-card-foot tabular">' +
          '<span>' + U.escapeHtml(daysMeta) + '</span>' +
          '<span>' + U.escapeHtml(rangeText) + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function renderOverviewPhase1Row(sem, period, periodCr, cumulativeCr) {
    const periodCrVal = periodCr.cr !== null ? U.formatGrade(periodCr.cr) : "—";
    const periodCrSub = periodCr.totalCount === 0
      ? "Nenhuma matéria cadastrada"
      : (periodCr.includedCount > 0
        ? "baseado em " + periodCr.includedCount + " de " + periodCr.totalCount + (periodCr.totalCount === 1 ? " matéria com nota" : " matérias com nota")
        : "Sem notas lançadas (" + periodCr.totalCount + (periodCr.totalCount === 1 ? " matéria)" : " matérias)"));

    const cumCrVal = cumulativeCr.cr !== null ? U.formatGrade(cumulativeCr.cr) : "—";
    const cumCrSub = cumulativeCr.totalCount === 0
      ? "Nenhuma matéria cadastrada"
      : (cumulativeCr.includedCount > 0
        ? "baseado em " + cumulativeCr.includedCount + " de " + cumulativeCr.totalCount + " matérias • " + cumulativeCr.semesterCount + (cumulativeCr.semesterCount === 1 ? " sem." : " sems.")
        : "Sem notas lançadas nos semestres");

    return (
      '<div class="overview-phase1-grid">' +
        renderPeriodCard(period) +
        '<div class="kpi-card surface-card cr-card">' +
          '<div class="cr-card-top">' +
            '<span class="kpi-label">CR do Período</span>' +
            '<button type="button" class="btn btn-ghost btn-xs cr-detail-btn" data-open-cr-details="semester" title="Ver contribuição de cada matéria no CR do período">Detalhes</button>' +
          '</div>' +
          '<span class="kpi-value tabular' + getCrValueClass(periodCr.cr) + '">' + periodCrVal + '</span>' +
          '<span class="kpi-sub">' + U.escapeHtml(periodCrSub) + '</span>' +
        '</div>' +
        '<div class="kpi-card surface-card cr-card">' +
          '<div class="cr-card-top">' +
            '<span class="kpi-label">CR Acumulado (Geral)</span>' +
            '<button type="button" class="btn btn-ghost btn-xs cr-detail-btn" data-open-cr-details="cumulative" title="Ver contribuição de todas as matérias no CR acumulado">Detalhes</button>' +
          '</div>' +
          '<span class="kpi-value tabular' + getCrValueClass(cumulativeCr.cr) + '">' + cumCrVal + '</span>' +
          '<span class="kpi-sub">' + U.escapeHtml(cumCrSub) + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function renderTransportMiniWidget(sem) {
    const transport = ST.state.transport || Storage.createDefaultTransportState();
    const overview = Calc.calculateTransportOverview(transport, sem, {
      periodMode: "rest_of_month",
      includeMonthlyReference: false,
      includeRestOfMonth: true,
      skipAutonomyHorizon: true
    });
    const rest = overview.restOfMonth || overview.period;
    const activeCards = overview.cardsReport.filter(item => item.card.active && item.dailyCost > U.EPSILON);

    const pillsHtml = activeCards.length
      ? activeCards.map(item => {
          const au = item.autonomy;
          const levelClass = au.alertLevel === "danger" ? " danger" : (au.alertLevel === "warning" ? " warning" : " safe");
          const daysStr = au.daysCovered === null ? "—" : (au.daysCovered + "d");
          const shortName = item.card.name.split("(")[0].trim() || item.card.name;
          return (
            '<span class="transport-mini-pill tabular' + levelClass + '" title="' + U.escapeHtml(item.card.name) + ': saldo ' + U.formatCurrency(au.balance) + ' (' + (au.daysCovered || 0) + ' dias de aula)">' +
              '<span class="subject-dot" style="background:' + U.escapeHtml(item.card.color) + ';"></span>' +
              '<span class="mini-pill-name">' + U.escapeHtml(shortName) + '</span>' +
              '<strong>' + U.formatCurrency(au.balance) + '</strong>' +
              '<span class="mini-pill-days">(' + daysStr + ')</span>' +
            '</span>'
          );
        }).join("")
      : '<span class="kpi-sub">Nenhum cartão ativo</span>';

    const restText = overview.scheduleWeekdays.length > 0
      ? 'Restante do mês: <strong class="tabular">' + U.formatCurrency(rest.totalPeriodCost) + '</strong> <span class="muted tabular">(' + rest.classDaysCount + (rest.classDaysCount === 1 ? ' dia de aula' : ' dias de aula') + ')</span>'
      : 'Diária padrão: <strong class="tabular">' + U.formatCurrency(overview.totalDailyCost) + '/dia</strong> <span class="muted">(cadastre horários na grade)</span>';

    return (
      '<section class="card transport-mini-strip' + (overview.dangerBalanceCount > 0 ? ' has-danger' : (overview.lowBalanceCount > 0 ? ' has-warning' : '')) + '" aria-label="Resumo rápido de Transporte">' +
        '<div class="transport-mini-left">' +
          '<div class="transport-mini-icon" aria-hidden="true">' +
            '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>' +
          '</div>' +
          '<div class="transport-mini-info">' +
            '<div class="transport-mini-title">' +
              '<span>Transporte</span>' +
              (overview.lowBalanceCount > 0
                ? '<span class="nav-badge alert tabular">' + overview.lowBalanceCount + (overview.lowBalanceCount === 1 ? ' saldo baixo' : ' saldos baixos') + '</span>'
                : '') +
            '</div>' +
            '<div class="transport-mini-sub">' + restText + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="transport-mini-right">' +
          '<div class="transport-mini-pills">' + pillsHtml + '</div>' +
          '<button type="button" class="btn btn-ghost btn-xs" id="btnOpenTransportTab">Abrir Transporte →</button>' +
        '</div>' +
      '</section>'
    );
  }

  function renderUpcomingEventsWidget(sem, evSummary) {
    const items = evSummary.nextPendingSlice;

    let bodyHtml = "";
    if (!items.length) {
      bodyHtml =
        '<div class="upcoming-events-empty">' +
          '<span>Nenhuma prova ou entrega pendente em ' + U.escapeHtml(sem.name) + '.' +
            (evSummary.completedCount > 0 ? ' (' + evSummary.completedCount + ' concluído(s))' : '') +
          '</span>' +
        '</div>';
    } else {
      bodyHtml =
        '<div class="upcoming-events-list">' +
          items.map(item => {
            const ev = item.event;
            const sub = item.subject;
            const st = item.statusInfo;
            const accent = sub ? sub.color : "#6366f1";
            const subName = sub ? sub.name : "Geral do semestre";
            const dateStr = U.formatDateShortBr(ev.date) + (ev.time ? " • " + ev.time : "");
            return (
              '<div class="upcoming-event-row' + (st.urgency === 'overdue' ? ' is-overdue' : '') + '">' +
                '<div class="upcoming-event-left">' +
                  '<button type="button" class="event-check-btn sm" data-quick-toggle-event="' + U.escapeHtml(ev.id) + '" title="Marcar como concluído" aria-label="Marcar ' + U.escapeHtml(ev.title) + ' como concluído"></button>' +
                  '<span class="subject-dot" style="background:' + U.escapeHtml(accent) + ';"></span>' +
                  '<div class="upcoming-event-info">' +
                    '<div class="upcoming-event-title">' + U.escapeHtml(ev.title) + '</div>' +
                    '<div class="upcoming-event-sub">' +
                      '<span>' + U.escapeHtml(subName) + '</span>' +
                      '<span>•</span>' +
                      '<span>' + U.escapeHtml(U.getEventTypeLabel(ev.type)) + '</span>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
                '<div class="upcoming-event-right tabular">' +
                  '<span class="upcoming-event-date">' + U.escapeHtml(dateStr) + '</span>' +
                  '<span class="urgency-badge ' + U.escapeHtml(st.urgency) + '">' + U.escapeHtml(st.badgeText) + '</span>' +
                '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>';
    }

    return (
      '<section class="card upcoming-events-card" aria-label="Próximas Provas e Entregas">' +
        '<div class="upcoming-events-head">' +
          '<div class="upcoming-events-title-wrap">' +
            '<h3>Próximas Provas e Entregas</h3>' +
            '<span class="nav-badge tabular' + (evSummary.urgentCount > 0 ? ' alert' : '') + '">' + evSummary.pendingCount + ' pendente' + (evSummary.pendingCount === 1 ? '' : 's') + '</span>' +
          '</div>' +
          '<div class="upcoming-events-actions">' +
            '<button type="button" class="btn btn-secondary btn-xs" id="btnQuickAddEvent">+ Evento</button>' +
            '<button type="button" class="btn btn-ghost btn-xs" id="btnOpenEventsTab">Ver mural completo →</button>' +
          '</div>' +
        '</div>' +
        bodyHtml +
      '</section>'
    );
  }

  function buildCrDetailBodyHtml(scope) {
    const sem = Storage.getActiveSemester();
    const isCumulative = scope === "cumulative";
    const data = isCumulative
      ? Calc.calculateCumulativeCR(ST.state.semesters)
      : Calc.calculateSemesterCR(sem);

    const crText = data.cr !== null ? U.formatGrade(data.cr) : "—";
    const scopeLabel = isCumulative
      ? "CR Acumulado (" + data.semesterCount + (data.semesterCount === 1 ? " semestre)" : " semestres)")
      : "CR do Período (" + (sem ? sem.name : "—") + ")";

    const formulaHtml = data.includedCount > 0
      ? '<div class="cr-formula-box tabular">' +
          '<div class="cr-formula-top">' +
            '<span>' + U.escapeHtml(scopeLabel) + '</span>' +
            '<strong class="cr-formula-result' + getCrValueClass(data.cr) + '">' + crText + '</strong>' +
          '</div>' +
          '<div class="cr-formula-math">' +
            'CR = Σ(Média × CH) / Σ(CH) = ' +
            U.formatGrade(data.weightedSum) + ' / ' + data.totalWorkload + 'h = ' +
            '<strong>' + crText + '</strong>' +
          '</div>' +
          '<div class="kpi-sub">' +
            'Baseado em ' + data.includedCount + ' de ' + data.totalCount + ' matérias com nota lançada • Matérias sem nota são ignoradas.' +
          '</div>' +
        '</div>'
      : '<div class="info-box">Nenhuma matéria neste escopo possui nota lançada ainda. Assim que você lançar pelo menos uma avaliação, o CR será calculado automaticamente ponderado pela carga horária.</div>';

    const listHtml = data.items.length
      ? '<div class="cr-breakdown-list">' +
          data.items.map(item => {
            const avgText = item.included ? U.formatGrade(item.finalAverage) : "Sem nota";
            const prodText = item.included ? U.formatGrade(item.contribution) : "—";
            const pctText = item.included ? Math.round(item.weightPct) + "% da CH" : "Ignorada no CR";
            return (
              '<div class="cr-breakdown-row' + (item.included ? '' : ' excluded') + '">' +
                '<div class="cr-breakdown-left">' +
                  '<span class="subject-dot" style="background:' + U.escapeHtml(item.color) + ';"></span>' +
                  '<div style="min-width:0;">' +
                    '<div class="cr-breakdown-name">' +
                      U.escapeHtml(item.name) +
                      (isCumulative && item.semesterName ? ' <span class="cr-sem-tag">' + U.escapeHtml(item.semesterName) + '</span>' : '') +
                    '</div>' +
                    '<div class="cr-breakdown-sub tabular">' +
                      item.workloadHours + 'h • ' + pctText +
                      (item.optativaApplied ? ' • Optativa aplicada' : '') +
                    '</div>' +
                  '</div>' +
                '</div>' +
                '<div class="cr-breakdown-right tabular">' +
                  '<div class="cr-breakdown-avg">' + avgText + '</div>' +
                  '<div class="cr-breakdown-prod">' + (item.included ? ('× ' + item.workloadHours + 'h = ' + prodText) : '—') + '</div>' +
                '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>'
      : '';

    return (
      '<div class="cr-modal-tabs" role="tablist">' +
        '<button type="button" class="filter-pill' + (!isCumulative ? ' active' : '') + '" data-cr-modal-scope="semester">CR do Período</button>' +
        '<button type="button" class="filter-pill' + (isCumulative ? ' active' : '') + '" data-cr-modal-scope="cumulative">CR Acumulado (Geral)</button>' +
      '</div>' +
      formulaHtml +
      listHtml
    );
  }

  function openCrDetailsModal(initialScope) {
    let activeScope = initialScope === "cumulative" ? "cumulative" : "semester";

    function renderModalContent() {
      const bodyEl = document.getElementById("confirmModalBody");
      bodyEl.innerHTML = buildCrDetailBodyHtml(activeScope);
      bodyEl.querySelectorAll("[data-cr-modal-scope]").forEach(btn => {
        btn.addEventListener("click", () => {
          activeScope = btn.getAttribute("data-cr-modal-scope") || "semester";
          renderModalContent();
        });
      });
    }

    U.openConfirmModal({
      title: "Detalhamento do CR",
      bodyHtml: "",
      buttons: [{ label: "Fechar", className: "btn btn-primary" }]
    });
    renderModalContent();
  }

  function renderNoSemesterState() {
    return (
      '<div class="empty-state">' +
        '<div class="empty-state-icon" aria-hidden="true">' +
          '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>' +
        '</div>' +
        '<h2>Bem-vindo ao Portal Faculdade</h2>' +
        '<p>Organize seus semestres, grade horária semanal, controle de faltas em minutos reais e calculadora de médias em um só lugar — 100% offline.</p>' +
        '<div class="empty-actions">' +
          '<button type="button" class="btn btn-primary" id="btnWelcomeCreateSemester">+ Criar primeiro semestre</button>' +
          '<button type="button" class="btn btn-secondary" id="btnWelcomeLoadDemo">Carregar semestre de exemplo</button>' +
          '<button type="button" class="btn btn-secondary" id="btnWelcomeImportLegacy">Importar da Calculadora antiga</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderSubjectCard(sub, conflictBlockIds, gradesById, absencesById) {
    const g = (gradesById && gradesById[sub.id]) || Calc.calculateGrades(sub);
    const a = (absencesById && absencesById[sub.id]) || Calc.calculateAbsences(sub);

    const metaParts = [];
    if (sub.professor) metaParts.push("Prof.: " + U.escapeHtml(sub.professor));
    if (sub.room) metaParts.push("Sala: " + U.escapeHtml(sub.room));
    metaParts.push(sub.workloadHours + "h (" + sub.maxAbsencePercent + "% faltas)");

    const schedulesHtml = sub.schedules.length
      ? sub.schedules.map(sch => {
          const isConf = conflictBlockIds.has(sch.id);
          return '<span class="schedule-chip tabular' + (isConf ? ' conflict' : '') + '">' +
            U.getDayShort(sch.day) + ' ' + U.escapeHtml(sch.start) + '–' + U.escapeHtml(sch.end) +
            (isConf ? ' ⚠' : '') +
          '</span>';
        }).join("")
      : '<span class="field-hint">Sem horário semanal cadastrado</span>';

    const gradeText = g.hasGradedItems ? U.formatGrade(g.finalAverage) : "—";
    const gradeStatusText = g.status === "approved"
      ? "Aprovado"
      : (g.status === "neutral" ? "Sem notas" : "Abaixo");

    const pctBar = Math.min(100, Math.max(0, a.percentUsed));
    const remClassesText = a.isFailed
      ? "Reprovado"
      : (a.remainingClasses <= 0 ? "0 aulas rest." : a.remainingClasses + (a.remainingClasses === 1 ? " aula rest." : " aulas rest."));

    return (
      '<article class="subject-card">' +
        '<div class="subject-color-stripe" style="background:' + U.escapeHtml(sub.color) + ';"></div>' +
        '<div class="subject-card-top">' +
          '<div style="min-width:0;">' +
            (sub.code ? '<span class="subject-card-code">' + U.escapeHtml(sub.code) + '</span>' : '') +
            '<h3 class="subject-card-title">' + U.escapeHtml(sub.name) + '</h3>' +
          '</div>' +
          '<span class="grade-chip tabular ' + g.status + '" title="Média final atual">' + gradeText + '</span>' +
        '</div>' +

        '<div class="subject-card-meta">' + metaParts.join('<span>•</span>') + '</div>' +
        '<div class="subject-card-schedules">' + schedulesHtml + '</div>' +

        '<div class="subject-card-metrics">' +
          '<div class="mini-metric">' +
            '<span class="mini-metric-label">Média (' + g.launchedCount + '/' + g.plannedEvaluations + ')</span>' +
            '<div class="mini-metric-val tabular">' +
              '<span>' + gradeText + '</span>' +
              '<span style="font-size:0.72rem;color:' + (g.status === "approved" ? "var(--green-light)" : g.status === "neutral" ? "var(--text-secondary)" : "var(--amber-light)") + ';">' + gradeStatusText + '</span>' +
            '</div>' +
            '<span class="mini-metric-sub tabular">Mínimo: ' + U.formatGrade(sub.minAverage) + '</span>' +
          '</div>' +
          '<div class="mini-metric">' +
            '<span class="mini-metric-label">Faltas (' + U.formatDuration(a.usedMinutes) + '/' + U.formatDuration(a.maxAllowedMinutes) + ')</span>' +
            '<div class="mini-metric-val tabular">' +
              '<span>' + remClassesText + '</span>' +
              '<span style="font-size:0.72rem;color:' + (a.status === "danger" ? "var(--red-light)" : a.status === "warning" ? "var(--amber-light)" : "var(--green-light)") + ';">' + Math.round(a.percentUsed) + '%</span>' +
            '</div>' +
            '<div class="progress-wrap thin"><div class="progress-fill ' + a.status + '" style="width:' + pctBar.toFixed(1) + '%;"></div></div>' +
          '</div>' +
        '</div>' +

        '<div class="subject-card-footer">' +
          '<div class="subject-card-links">' +
            '<button type="button" class="btn btn-secondary btn-xs" data-open-grades="' + U.escapeHtml(sub.id) + '">Médias</button>' +
            '<button type="button" class="btn btn-secondary btn-xs" data-open-absences="' + U.escapeHtml(sub.id) + '">Faltas</button>' +
          '</div>' +
          '<div class="subject-card-links">' +
            '<button type="button" class="btn btn-ghost btn-xs" data-edit-subject="' + U.escapeHtml(sub.id) + '">Editar</button>' +
            '<button type="button" class="btn btn-danger btn-xs" data-delete-subject="' + U.escapeHtml(sub.id) + '">Excluir</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function bindEvents() {
    const btnWelcomeCreate = document.getElementById("btnWelcomeCreateSemester");
    if (btnWelcomeCreate) btnWelcomeCreate.addEventListener("click", () => openSemesterModal(null));

    const btnWelcomeDemo = document.getElementById("btnWelcomeLoadDemo");
    if (btnWelcomeDemo) btnWelcomeDemo.addEventListener("click", () => window.PortalApp.loadDemoSemester());

    const btnWelcomeLegacy = document.getElementById("btnWelcomeImportLegacy");
    if (btnWelcomeLegacy) btnWelcomeLegacy.addEventListener("click", () => window.PortalApp.openLegacyImportDialog());

    document.querySelectorAll("[data-switch-semester]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-switch-semester");
        if (id && id !== ST.state.activeSemesterId) {
          ST.state.activeSemesterId = id;
          ST.clearNewEntryDraft();
          Storage.ensureValidSelections();
          Storage.saveLocalUiPreferences();
          window.PortalApp.renderAll();
        }
      });
    });

    const btnNewSem = document.getElementById("btnNewSemester");
    if (btnNewSem) btnNewSem.addEventListener("click", () => openSemesterModal(null));

    const btnRenameSem = document.getElementById("btnRenameSemester");
    if (btnRenameSem) btnRenameSem.addEventListener("click", () => openSemesterModal(Storage.getActiveSemester()));

    const btnDeleteSem = document.getElementById("btnDeleteSemester");
    if (btnDeleteSem) btnDeleteSem.addEventListener("click", () => confirmDeleteSemester(Storage.getActiveSemester()));

    const btnNewSub = document.getElementById("btnNewSubjectTab1");
    if (btnNewSub) btnNewSub.addEventListener("click", () => openSubjectModal(null));

    const btnEmptyAdd = document.getElementById("btnEmptyAddSubject");
    if (btnEmptyAdd) btnEmptyAdd.addEventListener("click", () => openSubjectModal(null));

    const btnEmptyLegacy = document.getElementById("btnEmptyImportLegacy");
    if (btnEmptyLegacy) btnEmptyLegacy.addEventListener("click", () => window.PortalApp.openLegacyImportDialog());

    const btnGoCal = document.getElementById("btnGoCalendarConflicts");
    if (btnGoCal) btnGoCal.addEventListener("click", () => window.PortalApp.setActiveTab("calendar"));

    const btnSetDates = document.getElementById("btnSetSemesterDates");
    if (btnSetDates) btnSetDates.addEventListener("click", () => openSemesterModal(Storage.getActiveSemester(), "startDate"));

    const btnEditDates = document.getElementById("btnEditSemesterDates");
    if (btnEditDates) btnEditDates.addEventListener("click", () => openSemesterModal(Storage.getActiveSemester(), "startDate"));

    document.querySelectorAll("[data-open-cr-details]").forEach(btn => {
      btn.addEventListener("click", () => {
        openCrDetailsModal(btn.getAttribute("data-open-cr-details"));
      });
    });

    const btnQuickAddEvent = document.getElementById("btnQuickAddEvent");
    if (btnQuickAddEvent) {
      btnQuickAddEvent.addEventListener("click", () => window.PortalApp.TabEvents.openEventModal(null));
    }

    const btnOpenEventsTab = document.getElementById("btnOpenEventsTab");
    if (btnOpenEventsTab) {
      btnOpenEventsTab.addEventListener("click", () => window.PortalApp.setActiveTab("events"));
    }

    const btnOpenTransportTab = document.getElementById("btnOpenTransportTab");
    if (btnOpenTransportTab) {
      btnOpenTransportTab.addEventListener("click", () => window.PortalApp.setActiveTab("transport"));
    }

    document.querySelectorAll("[data-quick-toggle-event]").forEach(btn => {
      btn.addEventListener("click", () => {
        window.PortalApp.TabEvents.toggleEventCompleted(btn.getAttribute("data-quick-toggle-event"));
      });
    });

    document.querySelectorAll("[data-open-grades]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.state.selectedGradeSubjectId = btn.getAttribute("data-open-grades");
        window.PortalApp.setActiveTab("grades");
      });
    });

    document.querySelectorAll("[data-open-absences]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.focusAbsenceSubjectId = btn.getAttribute("data-open-absences") || null;
        window.PortalApp.setActiveTab("absences");
      });
    });

    document.querySelectorAll("[data-edit-subject]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-edit-subject");
        const sub = Storage.getActiveSubjects().find(s => s.id === id);
        if (sub) openSubjectModal(sub);
      });
    });

    document.querySelectorAll("[data-delete-subject]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete-subject");
        const sub = Storage.getActiveSubjects().find(s => s.id === id);
        if (sub) confirmDeleteSubject(sub);
      });
    });
  }

  // ============================
  // Semester Modal
  // ============================
  function openSemesterModal(semester, focusField) {
    const isEdit = Boolean(semester);
    document.getElementById("semesterModalTitle").textContent = isEdit ? "Editar Semestre" : "Novo Semestre";
    document.getElementById("semesterSubmitBtn").textContent = isEdit ? "Salvar Alterações" : "Criar Semestre";
    document.getElementById("semesterIdInput").value = isEdit ? semester.id : "";
    document.getElementById("semesterNameInput").value = isEdit ? semester.name : "";
    document.getElementById("semesterStartDateInput").value = isEdit ? (semester.startDate || "") : "";
    document.getElementById("semesterEndDateInput").value = isEdit ? (semester.endDate || "") : "";
    const err = document.getElementById("semesterFormError");
    err.textContent = "";
    err.classList.add("hidden");
    U.openModal("semesterModalBackdrop");
    setTimeout(() => {
      const targetId = focusField === "startDate" ? "semesterStartDateInput" : "semesterNameInput";
      const el = document.getElementById(targetId);
      if (el) el.focus();
    }, 40);
  }

  function confirmDeleteSemester(semester) {
    if (!semester) return;
    const count = semester.subjects.length;
    const evCount = (semester.events || []).length;
    U.openConfirmModal({
      title: "Excluir semestre",
      bodyHtml:
        '<p style="margin:0;">Tem certeza que deseja excluir o semestre <strong>' + U.escapeHtml(semester.name) + '</strong>?</p>' +
        (count > 0 || evCount > 0
          ? '<div class="warning-box">Este semestre possui <strong>' + count + (count === 1 ? ' matéria' : ' matérias') + '</strong>' + (evCount > 0 ? ' e <strong>' + evCount + (evCount === 1 ? ' evento' : ' eventos') + '</strong>' : '') + ' com notas, horários e faltas que também serão removidos.</div>'
          : '<p style="margin:0;color:var(--text-secondary);font-size:0.86rem;">Esta ação não pode ser desfeita.</p>'),
      buttons: [
        { label: "Cancelar", className: "btn btn-secondary" },
        {
          label: "Excluir Semestre",
          className: "btn btn-danger-solid",
          onClick: () => {
            const idx = ST.state.semesters.findIndex(s => s.id === semester.id);
            if (idx !== -1) {
              ST.state.semesters.splice(idx, 1);
              ST.resetTransientTabState();
              Storage.ensureValidSelections();
              Storage.saveState();
              window.PortalApp.renderAll();
              U.showToast('Semestre "' + semester.name + '" excluído.', "info");
            }
          }
        }
      ]
    });
  }

  // ============================
  // Subject Modal (Unified across Tabs)
  // ============================
  function renderColorPicker(selectedHex) {
    const wrap = document.getElementById("subjectColorPicker");
    const hidden = document.getElementById("subjectColorInput");
    hidden.value = selectedHex;
    wrap.innerHTML = U.SUBJECT_COLORS.map(c =>
      '<button type="button" class="color-swatch' + (c.hex === selectedHex ? ' active' : '') + '" ' +
        'style="background:' + c.hex + ';" data-pick-color="' + c.hex + '" title="' + U.escapeHtml(c.name) + '" aria-label="Cor ' + U.escapeHtml(c.name) + '"></button>'
    ).join("");
    wrap.querySelectorAll("[data-pick-color]").forEach(btn => {
      btn.addEventListener("click", () => {
        renderColorPicker(btn.getAttribute("data-pick-color"));
      });
    });
  }

  function updateAbsencePreview() {
    const wl = U.parseDecimal(document.getElementById("subjectWorkloadInput").value);
    const pct = U.parseDecimal(document.getElementById("subjectMaxAbsPctInput").value);
    const preview = document.getElementById("subjectAbsencePreview");
    // Highlight matching workload shortcut
    document.querySelectorAll("#workloadShortcuts [data-workload]").forEach(btn => {
      const val = Number(btn.getAttribute("data-workload"));
      btn.classList.toggle("active", Number.isFinite(wl) && Math.abs(wl - val) < 0.001);
    });
    if (!Number.isFinite(wl) || wl <= 0 || !Number.isFinite(pct) || pct < 0 || pct > 100) {
      preview.textContent = "Informe carga horária e % válidos.";
      return;
    }
    const maxMin = Math.floor(wl * 60 * (pct / 100) + U.EPSILON);
    preview.textContent = "Limite: " + U.formatDuration(maxMin) + " (" + maxMin + " min)";
  }

  function createScheduleRowElement(schedule) {
    const row = document.createElement("div");
    row.className = "schedule-editor-row";
    const dayVal = schedule ? schedule.day : 1;
    const startVal = schedule ? schedule.start : "08:00";
    const endVal = schedule ? schedule.end : "09:40";
    const schId = schedule && schedule.id ? schedule.id : U.generateId("sch");
    row.setAttribute("data-sch-id", schId);

    const dayOpts = U.DAYS.map(d =>
      '<option value="' + d.id + '"' + (d.id === dayVal ? ' selected' : '') + '>' + d.label + '</option>'
    ).join("");

    row.innerHTML =
      '<select class="select sch-day" aria-label="Dia da semana">' + dayOpts + '</select>' +
      '<input type="time" class="input tabular sch-start" value="' + U.escapeHtml(startVal) + '" aria-label="Hora de início" required />' +
      '<input type="time" class="input tabular sch-end" value="' + U.escapeHtml(endVal) + '" aria-label="Hora de término" required />' +
      '<span class="schedule-duration-tag tabular sch-dur"></span>' +
      '<button type="button" class="btn btn-danger btn-icon sch-remove" title="Remover horário" aria-label="Remover horário">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>' +
      '</button>';

    const startInput = row.querySelector(".sch-start");
    const endInput = row.querySelector(".sch-end");
    const durTag = row.querySelector(".sch-dur");

    function updateDur() {
      const s = U.timeToMinutes(startInput.value);
      const e = U.timeToMinutes(endInput.value);
      if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
        durTag.textContent = U.formatDuration(e - s);
        durTag.style.color = "var(--text-secondary)";
      } else {
        durTag.textContent = "Inválido";
        durTag.style.color = "var(--red-light)";
      }
    }

    startInput.addEventListener("input", updateDur);
    endInput.addEventListener("input", updateDur);
    row.querySelector(".sch-remove").addEventListener("click", () => row.remove());
    updateDur();
    return row;
  }

  // ============================
  // Subject Catalog Autocomplete
  // ============================
  const catalogAC = {
    isOpen: false,
    results: [],
    activeIndex: -1,
    activeInput: null,
    lastQuery: "",
    isEditMode: false,
    initialName: "",
    initialCode: "",
    selectedItem: null,
    suppressFocusOnce: false,
    suppressSubmitUntil: 0
  };

  function getCategoryTagMeta(item) {
    if (item.category === "Obrigatória" && item.period != null) {
      return { label: item.period + "º período", cls: "cat-obrigatoria" };
    }
    if (item.category === "Extensão") {
      return { label: "Extensão", cls: "cat-extensao" };
    }
    return { label: "Optativa", cls: "cat-optativa" };
  }

  function renderPrerequisiteHint(item) {
    const wrap = document.getElementById("subjectPrereqHintWrap");
    const box = document.getElementById("subjectPrereqHint");
    if (!wrap || !box) return;
    if (item && item.prerequisites) {
      box.innerHTML =
        '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<circle cx="12" cy="12" r="10"/>' +
          '<line x1="12" y1="16" x2="12" y2="12"/>' +
          '<line x1="12" y1="8" x2="12.01" y2="8"/>' +
        '</svg>' +
        '<span><strong>Pré-requisitos (informativo):</strong> ' + U.escapeHtml(item.prerequisites) + '</span>';
      wrap.classList.remove("hidden");
    } else {
      box.innerHTML = "";
      wrap.classList.add("hidden");
    }
  }

  function syncDropdownGeometry(inputEl) {
    const dropdown = document.getElementById("subjectCatalogDropdown");
    const grid = document.getElementById("subjectIdentityGrid");
    if (!dropdown || !grid || !inputEl) return;
    const targetWrap = inputEl.closest(".autocomplete-field");
    if (!targetWrap) return;
    if (dropdown.parentElement !== targetWrap) {
      targetWrap.appendChild(dropdown);
    }
    const gridRect = grid.getBoundingClientRect();
    const wrapRect = targetWrap.getBoundingClientRect();
    if (gridRect.width > 0) {
      dropdown.style.left = Math.round(gridRect.left - wrapRect.left) + "px";
      dropdown.style.width = Math.round(gridRect.width) + "px";
    }
  }

  function updateComboboxAria() {
    const nameInput = document.getElementById("subjectNameInput");
    const codeInput = document.getElementById("subjectCodeInput");
    const activeOptId = (catalogAC.isOpen && catalogAC.activeIndex >= 0)
      ? ("catalogOpt_" + catalogAC.activeIndex)
      : "";

    [nameInput, codeInput].forEach(inp => {
      if (!inp) return;
      const expanded = catalogAC.isOpen && catalogAC.activeInput === inp;
      inp.setAttribute("aria-expanded", expanded ? "true" : "false");
      if (expanded && activeOptId) {
        inp.setAttribute("aria-activedescendant", activeOptId);
      } else {
        inp.removeAttribute("aria-activedescendant");
      }
    });
  }

  function closeCatalogDropdown() {
    const dropdown = document.getElementById("subjectCatalogDropdown");
    catalogAC.isOpen = false;
    catalogAC.results = [];
    catalogAC.activeIndex = -1;
    if (dropdown) {
      dropdown.classList.add("hidden");
      dropdown.innerHTML = "";
    }
    updateComboboxAria();
  }

  function setCatalogActiveIndex(nextIndex, shouldScroll) {
    const dropdown = document.getElementById("subjectCatalogDropdown");
    if (!dropdown || !catalogAC.isOpen || !catalogAC.results.length) return;
    const len = catalogAC.results.length;
    if (nextIndex < 0) {
      catalogAC.activeIndex = len - 1;
    } else if (nextIndex >= len) {
      catalogAC.activeIndex = 0;
    } else {
      catalogAC.activeIndex = nextIndex;
    }

    const opts = dropdown.querySelectorAll(".catalog-option");
    opts.forEach((btn, idx) => {
      const isAct = idx === catalogAC.activeIndex;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
      if (isAct && shouldScroll) {
        btn.scrollIntoView({ block: "nearest" });
      }
    });
    updateComboboxAria();
  }

  function selectCatalogItem(item) {
    if (!item) return;
    const nameInput = document.getElementById("subjectNameInput");
    const codeInput = document.getElementById("subjectCodeInput");
    const wlInput = document.getElementById("subjectWorkloadInput");

    if (nameInput) nameInput.value = item.name;
    if (codeInput) codeInput.value = item.code;
    if (wlInput) wlInput.value = String(item.workloadHours);

    catalogAC.selectedItem = item;
    updateAbsencePreview();
    renderPrerequisiteHint(item);
    closeCatalogDropdown();
  }

  function renderCatalogDropdown(inputEl, query, results) {
    const dropdown = document.getElementById("subjectCatalogDropdown");
    if (!dropdown || !Catalog) return;

    if (!results.length) {
      closeCatalogDropdown();
      return;
    }

    catalogAC.isOpen = true;
    catalogAC.results = results;
    catalogAC.activeIndex = -1;
    catalogAC.activeInput = inputEl;
    catalogAC.lastQuery = query;

    const optionsHtml = results.map((item, idx) => {
      const cat = getCategoryTagMeta(item);
      const codeHtml = Catalog.highlightMatch(item.code, query);
      const nameHtml = Catalog.highlightMatch(item.name, query);
      return (
        '<button type="button" id="catalogOpt_' + idx + '" class="catalog-option" role="option" aria-selected="false" data-catalog-idx="' + idx + '">' +
          '<span class="catalog-option-main">' +
            '<span class="catalog-code-badge tabular">' + codeHtml + '</span>' +
            '<span class="catalog-option-name">' + nameHtml + '</span>' +
          '</span>' +
          '<span class="catalog-option-meta">' +
            '<span class="catalog-wl-tag tabular">' + item.workloadHours + 'h</span>' +
            '<span class="catalog-cat-tag ' + cat.cls + '">' + U.escapeHtml(cat.label) + '</span>' +
          '</span>' +
        '</button>'
      );
    }).join("");

    dropdown.innerHTML =
      '<div class="catalog-dropdown-list">' + optionsHtml + '</div>' +
      '<div class="catalog-dropdown-footer">' +
        '<span>Catálogo Zootecnia UFRRJ • ou digite livremente</span>' +
        '<span class="catalog-kbd-hint">↑↓ navegar • Enter selecionar • Esc fechar</span>' +
      '</div>';

    dropdown.classList.remove("hidden");
    syncDropdownGeometry(inputEl);
    updateComboboxAria();

    dropdown.querySelectorAll(".catalog-option").forEach(btn => {
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const idx = parseInt(btn.getAttribute("data-catalog-idx"), 10);
        if (Number.isFinite(idx) && catalogAC.results[idx]) {
          selectCatalogItem(catalogAC.results[idx]);
        }
      });
      btn.addEventListener("mousemove", () => {
        const idx = parseInt(btn.getAttribute("data-catalog-idx"), 10);
        if (Number.isFinite(idx) && idx !== catalogAC.activeIndex) {
          setCatalogActiveIndex(idx, false);
        }
      });
    });
  }

  function triggerCatalogSearch(inputEl, rawQuery) {
    if (!Catalog || !inputEl) return;
    const trimmed = String(rawQuery || "").trim();
    if (!trimmed) {
      closeCatalogDropdown();
      return;
    }
    const results = Catalog.searchCatalog(trimmed, { limit: 10 });
    renderCatalogDropdown(inputEl, trimmed, results);
  }

  function handleCatalogInputKeydown(e, inputEl) {
    if (e.key === "ArrowDown") {
      if (!catalogAC.isOpen) {
        const q = inputEl.value.trim();
        if (q) {
          e.preventDefault();
          triggerCatalogSearch(inputEl, q);
          if (catalogAC.isOpen && catalogAC.results.length) {
            setCatalogActiveIndex(0, true);
          }
        }
        return;
      }
      e.preventDefault();
      setCatalogActiveIndex(catalogAC.activeIndex + 1, true);
      return;
    }

    if (e.key === "ArrowUp") {
      if (!catalogAC.isOpen) return;
      e.preventDefault();
      if (catalogAC.activeIndex <= 0) {
        setCatalogActiveIndex(catalogAC.results.length - 1, true);
      } else {
        setCatalogActiveIndex(catalogAC.activeIndex - 1, true);
      }
      return;
    }

    if (e.key === "Enter") {
      if (catalogAC.isOpen && catalogAC.activeIndex >= 0 && catalogAC.results[catalogAC.activeIndex]) {
        e.preventDefault();
        e.stopPropagation();
        catalogAC.suppressSubmitUntil = Date.now() + 250;
        selectCatalogItem(catalogAC.results[catalogAC.activeIndex]);
      }
      return;
    }

    if (e.key === "Escape") {
      if (catalogAC.isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeCatalogDropdown();
      }
    }
  }

  function openSubjectModal(subject, catalogPrefill) {
    const activeSem = Storage.getActiveSemester();
    if (!activeSem) {
      U.showToast("Crie um semestre antes de cadastrar matérias.", "info");
      openSemesterModal(null);
      return;
    }

    const isEdit = Boolean(subject);
    const prefill = !isEdit && catalogPrefill && typeof catalogPrefill === "object" ? catalogPrefill : null;
    const initialName = isEdit ? subject.name : (prefill ? String(prefill.name || "").trim() : "");
    const initialCode = isEdit ? (subject.code || "") : (prefill ? String(prefill.code || "").trim() : "");
    const initialWorkload = isEdit
      ? String(subject.workloadHours || 60)
      : (prefill && Number(prefill.workloadHours) > 0 ? String(prefill.workloadHours) : "60");

    document.getElementById("subjectModalTitle").textContent = isEdit
      ? "Editar Matéria"
      : (prefill ? ("Puxar Matéria em " + activeSem.name) : "Nova Matéria");
    document.getElementById("subjectSubmitBtn").textContent = isEdit ? "Salvar Alterações" : "Criar Matéria";
    document.getElementById("subjectIdInput").value = isEdit ? subject.id : "";
    document.getElementById("subjectNameInput").value = initialName;
    document.getElementById("subjectCodeInput").value = initialCode;
    document.getElementById("subjectProfInput").value = isEdit ? (subject.professor || "") : "";
    document.getElementById("subjectRoomInput").value = isEdit ? (subject.room || "") : "";
    document.getElementById("subjectWorkloadInput").value = initialWorkload;
    document.getElementById("subjectMaxAbsPctInput").value = isEdit ? String(subject.maxAbsencePercent ?? 25) : "25";
    document.getElementById("subjectTotalEvalsInput").value = isEdit ? String(subject.totalEvaluations || 2) : "2";
    document.getElementById("subjectMinAvgInput").value = isEdit ? U.formatGrade(subject.minAverage) : "5,00";
    document.getElementById("subjectCapInput").checked = isEdit ? Boolean(subject.capAtTen) : true;

    catalogAC.isEditMode = isEdit;
    catalogAC.initialName = initialName;
    catalogAC.initialCode = initialCode;
    catalogAC.selectedItem = prefill || null;
    catalogAC.suppressFocusOnce = true;
    closeCatalogDropdown();
    renderPrerequisiteHint(prefill || null);

    const colorHex = isEdit ? subject.color : U.pickNextColor(Storage.getActiveSubjects());
    renderColorPicker(colorHex);
    updateAbsencePreview();

    const schContainer = document.getElementById("scheduleRowsContainer");
    schContainer.innerHTML = "";
    if (isEdit && subject.schedules && subject.schedules.length) {
      subject.schedules.forEach(s => schContainer.appendChild(createScheduleRowElement(s)));
    }

    const err = document.getElementById("subjectFormError");
    err.textContent = "";
    err.classList.add("hidden");

    U.openModal("subjectModalBackdrop");
    setTimeout(() => {
      const targetEl = prefill ? document.getElementById("subjectProfInput") : document.getElementById("subjectNameInput");
      if (targetEl) targetEl.focus();
    }, 40);
  }

  function confirmDeleteSubject(subject) {
    if (!subject) return;
    const activeSem = Storage.getActiveSemester();
    const entryCount = (subject.entries || []).length;
    const absCount = (subject.absences || []).length;
    const linkedEventsCount = activeSem && Array.isArray(activeSem.events)
      ? activeSem.events.filter(ev => ev.subjectId === subject.id).length
      : 0;
    U.openConfirmModal({
      title: "Excluir matéria",
      bodyHtml:
        '<p style="margin:0;">Tem certeza que deseja excluir <strong>' + U.escapeHtml(subject.name) + '</strong>?</p>' +
        ((entryCount > 0 || absCount > 0)
          ? '<div class="warning-box">Esta matéria possui <strong>' + entryCount + ' nota(s)</strong> e <strong>' + absCount + ' falta(s)</strong> que serão removidas permanentemente.</div>'
          : '<p style="margin:0;color:var(--text-secondary);font-size:0.86rem;">Esta ação não pode ser desfeita.</p>') +
        (linkedEventsCount > 0
          ? '<div class="info-box">' + linkedEventsCount + (linkedEventsCount === 1 ? ' evento vinculado' : ' eventos vinculados') + ' no mural de Provas e Entregas ' + (linkedEventsCount === 1 ? 'será mantido' : 'serão mantidos') + ' como <strong>Geral do semestre</strong>.</div>'
          : ''),
      buttons: [
        { label: "Cancelar", className: "btn btn-secondary" },
        {
          label: "Excluir Matéria",
          className: "btn btn-danger-solid",
          onClick: () => {
            const sem = Storage.getActiveSemester();
            if (!sem) return;
            const idx = sem.subjects.findIndex(s => s.id === subject.id);
            if (idx !== -1) {
              sem.subjects.splice(idx, 1);
              if (Array.isArray(sem.events)) {
                sem.events.forEach(ev => {
                  if (ev.subjectId === subject.id) ev.subjectId = "";
                });
              }
              Storage.ensureValidSelections();
              Storage.saveState();
              window.PortalApp.renderAll();
              U.showToast('Matéria "' + subject.name + '" excluída.', "info");
            }
          }
        }
      ]
    });
  }

  function initStaticModalListeners() {
    // Semester form submit
    document.getElementById("semesterForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("semesterIdInput").value.trim();
      const name = document.getElementById("semesterNameInput").value.trim();
      const startDate = document.getElementById("semesterStartDateInput").value.trim();
      const endDate = document.getElementById("semesterEndDateInput").value.trim();
      const errEl = document.getElementById("semesterFormError");

      function setErr(msg) {
        errEl.textContent = msg;
        errEl.classList.remove("hidden");
      }

      if (!name) return setErr("Informe o nome do semestre (ex: 2026.2).");

      if ((startDate && !endDate) || (!startDate && endDate)) {
        return setErr("Preencha tanto a data de início quanto a data de fim, ou deixe ambas em branco.");
      }
      if (startDate && endDate) {
        if (!U.isValidIsoDate(startDate) || !U.isValidIsoDate(endDate)) {
          return setErr("Informe datas válidas para o semestre.");
        }
        if (U.diffDaysIso(startDate, endDate) < 0) {
          return setErr("A data de fim precisa ser igual ou posterior à data de início.");
        }
      }

      if (id) {
        const sem = ST.state.semesters.find(s => s.id === id);
        if (sem) {
          sem.name = name;
          sem.startDate = startDate;
          sem.endDate = endDate;
          Storage.saveState();
          U.closeModal("semesterModalBackdrop");
          window.PortalApp.renderAll();
          U.showToast("Semestre atualizado!", "success");
        }
      } else {
        const newSem = {
          id: U.generateId("sem"),
          name,
          startDate,
          endDate,
          subjects: [],
          events: []
        };
        ST.state.semesters.push(newSem);
        ST.state.activeSemesterId = newSem.id;
        ST.clearNewEntryDraft();
        Storage.ensureValidSelections();
        Storage.saveState();
        U.closeModal("semesterModalBackdrop");
        window.PortalApp.renderAll();
        U.showToast('Semestre "' + name + '" criado e ativado!', "success");
      }
    });

    // Subject Catalog Autocomplete listeners (Nome + Código)
    const subjectNameInput = document.getElementById("subjectNameInput");
    const subjectCodeInput = document.getElementById("subjectCodeInput");
    const subjectBackdrop = document.getElementById("subjectModalBackdrop");

    if (Catalog && subjectNameInput && subjectCodeInput) {
      subjectNameInput.addEventListener("input", () => {
        const val = subjectNameInput.value;
        if (catalogAC.selectedItem && val.trim() !== catalogAC.selectedItem.name) {
          catalogAC.selectedItem = null;
          renderPrerequisiteHint(null);
        }
        triggerCatalogSearch(subjectNameInput, val);
      });

      subjectNameInput.addEventListener("focus", () => {
        if (catalogAC.suppressFocusOnce) {
          catalogAC.suppressFocusOnce = false;
          return;
        }
        const val = subjectNameInput.value.trim();
        if (!val) return;
        if (catalogAC.isEditMode && val === catalogAC.initialName.trim()) return;
        if (catalogAC.selectedItem && val === catalogAC.selectedItem.name) return;
        triggerCatalogSearch(subjectNameInput, val);
      });

      subjectNameInput.addEventListener("keydown", (e) => {
        handleCatalogInputKeydown(e, subjectNameInput);
      });
      subjectNameInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter" && ((catalogAC.isOpen && catalogAC.activeIndex >= 0) || Date.now() < catalogAC.suppressSubmitUntil)) {
          e.preventDefault();
        }
      });

      subjectCodeInput.addEventListener("input", () => {
        const val = subjectCodeInput.value;
        if (catalogAC.selectedItem && val.trim().toUpperCase() !== catalogAC.selectedItem.code) {
          catalogAC.selectedItem = null;
          renderPrerequisiteHint(null);
        }
        triggerCatalogSearch(subjectCodeInput, val);
      });

      subjectCodeInput.addEventListener("focus", () => {
        const val = subjectCodeInput.value.trim();
        if (!val) return;
        if (catalogAC.isEditMode && val === catalogAC.initialCode.trim()) return;
        if (catalogAC.selectedItem && val.toUpperCase() === catalogAC.selectedItem.code) return;
        triggerCatalogSearch(subjectCodeInput, val);
      });

      subjectCodeInput.addEventListener("keydown", (e) => {
        handleCatalogInputKeydown(e, subjectCodeInput);
      });
      subjectCodeInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter" && ((catalogAC.isOpen && catalogAC.activeIndex >= 0) || Date.now() < catalogAC.suppressSubmitUntil)) {
          e.preventDefault();
        }
      });

      const submitBtn = document.getElementById("subjectSubmitBtn");
      if (submitBtn) {
        submitBtn.addEventListener("mousedown", () => {
          catalogAC.suppressSubmitUntil = 0;
        });
      }

      document.addEventListener("mousedown", (e) => {
        if (!catalogAC.isOpen) return;
        const dropdown = document.getElementById("subjectCatalogDropdown");
        const target = e.target;
        if (
          (dropdown && dropdown.contains(target)) ||
          target === subjectNameInput ||
          target === subjectCodeInput
        ) {
          return;
        }
        closeCatalogDropdown();
      });

      window.addEventListener("resize", () => {
        if (catalogAC.isOpen && catalogAC.activeInput) {
          syncDropdownGeometry(catalogAC.activeInput);
        }
      });

      if (subjectBackdrop) {
        subjectBackdrop.querySelectorAll("[data-close-modal='subjectModalBackdrop']").forEach(btn => {
          btn.addEventListener("click", closeCatalogDropdown);
        });
      }
      U.setModalCloseHook("subjectModalBackdrop", closeCatalogDropdown);
    }

    // Workload shortcuts & live absence preview
    document.querySelectorAll("#workloadShortcuts [data-workload]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.getElementById("subjectWorkloadInput").value = btn.getAttribute("data-workload");
        updateAbsencePreview();
      });
    });
    document.getElementById("subjectWorkloadInput").addEventListener("input", updateAbsencePreview);
    document.getElementById("subjectMaxAbsPctInput").addEventListener("input", updateAbsencePreview);
    U.bindAutoGradeInput(document.getElementById("subjectMinAvgInput"));

    document.getElementById("btnAddScheduleRow").addEventListener("click", () => {
      const container = document.getElementById("scheduleRowsContainer");
      const existingCount = container.querySelectorAll(".schedule-editor-row").length;
      const defaultDay = Math.min(6, 1 + existingCount * 2);
      container.appendChild(createScheduleRowElement({ day: defaultDay <= 6 ? defaultDay : 1, start: "08:00", end: "09:40" }));
    });

    // Subject form submit
    document.getElementById("subjectForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (Date.now() < catalogAC.suppressSubmitUntil) {
        catalogAC.suppressSubmitUntil = 0;
        return;
      }
      closeCatalogDropdown();
      const sem = Storage.getActiveSemester();
      if (!sem) return;

      const id = document.getElementById("subjectIdInput").value.trim();
      const name = document.getElementById("subjectNameInput").value.trim();
      const code = document.getElementById("subjectCodeInput").value.trim();
      const professor = document.getElementById("subjectProfInput").value.trim();
      const room = document.getElementById("subjectRoomInput").value.trim();
      const color = document.getElementById("subjectColorInput").value || "#6366f1";
      const workloadHours = U.parseDecimal(document.getElementById("subjectWorkloadInput").value);
      const maxAbsencePercent = U.parseDecimal(document.getElementById("subjectMaxAbsPctInput").value);
      const totalEvaluations = parseInt(document.getElementById("subjectTotalEvalsInput").value, 10);
      const minAvgInput = document.getElementById("subjectMinAvgInput");
      minAvgInput.value = U.autoFormatGradeString(minAvgInput.value);
      const minAverage = U.parseDecimal(minAvgInput.value);
      const capAtTen = document.getElementById("subjectCapInput").checked;
      const errEl = document.getElementById("subjectFormError");

      function setErr(msg) {
        errEl.textContent = msg;
        errEl.classList.remove("hidden");
      }

      if (!name) return setErr("Informe o nome da matéria.");
      if (!Number.isFinite(workloadHours) || workloadHours < 1 || workloadHours > 500) {
        return setErr("Informe uma carga horária válida (entre 1h e 500h).");
      }
      if (!Number.isFinite(maxAbsencePercent) || maxAbsencePercent < 0 || maxAbsencePercent > 100) {
        return setErr("Informe um limite de faltas válido (entre 0% e 100%).");
      }
      if (!Number.isFinite(totalEvaluations) || totalEvaluations < 1 || totalEvaluations > 30) {
        return setErr("Informe a quantidade de avaliações (entre 1 e 30).");
      }
      if (!Number.isFinite(minAverage) || minAverage <= 0 || minAverage > 10) {
        return setErr("Informe uma média mínima válida entre 0,1 e 10,0.");
      }

      // Collect schedules
      const schedules = [];
      const rows = document.querySelectorAll("#scheduleRowsContainer .schedule-editor-row");
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const day = parseInt(row.querySelector(".sch-day").value, 10);
        const start = row.querySelector(".sch-start").value;
        const end = row.querySelector(".sch-end").value;
        const sMin = U.timeToMinutes(start);
        const eMin = U.timeToMinutes(end);
        if (!Number.isFinite(sMin) || !Number.isFinite(eMin) || eMin <= sMin) {
          return setErr("Verifique os horários semanais: a hora final precisa ser maior que a inicial.");
        }
        schedules.push({
          id: row.getAttribute("data-sch-id") || U.generateId("sch"),
          day,
          start: U.minutesToTime(sMin),
          end: U.minutesToTime(eMin)
        });
      }

      if (id) {
        const existing = sem.subjects.find(s => s.id === id);
        if (existing) {
          existing.name = name;
          existing.code = code;
          existing.professor = professor;
          existing.room = room;
          existing.color = color;
          existing.workloadHours = workloadHours;
          existing.maxAbsencePercent = maxAbsencePercent;
          existing.totalEvaluations = totalEvaluations;
          existing.minAverage = minAverage;
          existing.capAtTen = capAtTen;
          existing.schedules = schedules;
          Storage.saveState();
          U.closeModal("subjectModalBackdrop");
          window.PortalApp.renderAll();
          U.showToast("Matéria atualizada!", "success");
        }
      } else {
        const newSub = {
          id: U.generateId("sub"),
          name,
          code,
          professor,
          room,
          color,
          workloadHours,
          maxAbsencePercent,
          defaultClassMinutes: 100,
          totalEvaluations,
          minAverage,
          capAtTen,
          schedules,
          absences: [],
          entries: []
        };
        sem.subjects.push(newSub);
        ST.state.selectedGradeSubjectId = newSub.id;
        Storage.saveState();
        U.closeModal("subjectModalBackdrop");
        window.PortalApp.renderAll();
        U.showToast('Matéria "' + name + '" cadastrada!', "success");
      }
    });
  }

  window.PortalApp.TabSemesters = {
    render,
    bindEvents,
    openSemesterModal,
    openSubjectModal,
    confirmDeleteSubject,
    initStaticModalListeners
  };
})();
