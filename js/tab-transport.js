(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};
  const U = window.PortalApp.Utils;
  const ST = window.PortalApp.State;
  const Storage = window.PortalApp.Storage;
  const Calc = window.PortalApp.Calc;

  function getTransport() {
    if (!ST.state.transport) {
      ST.state.transport = Storage.createDefaultTransportState();
    }
    return ST.state.transport;
  }

  function buildOverviewOptions() {
    return {
      periodMode: ST.uiState.transportPeriodMode || "rest_of_month",
      monthYear: ST.uiState.transportMonthYear,
      monthNum: ST.uiState.transportMonthNum,
      customStart: ST.uiState.transportCustomStart,
      customEnd: ST.uiState.transportCustomEnd,
      manualDaysEnabled: Boolean(ST.uiState.transportManualDaysEnabled),
      manualDays: ST.uiState.transportManualDays || [],
      includeRestOfMonth: false
    };
  }

  function render() {
    const sem = Storage.getActiveSemester();
    const transport = getTransport();
    const overview = Calc.calculateTransportOverview(transport, sem, buildOverviewOptions());
    const subTab = ST.uiState.transportSubTab === "holidays" ? "holidays" : "calculator";

    const noClassCount = (transport.holidays || []).filter(h => h.noClass).length;
    const activeDaily = overview.totalDailyCost;
    const canRegisterTrip = activeDaily > U.EPSILON;

    return (
      '<div class="stack-lg">' +
        '<div class="page-header">' +
          '<div>' +
            '<h2>Transporte e Feriados</h2>' +
            '<p>Calcule gastos com passagens a partir da sua grade' + (sem ? ' (' + U.escapeHtml(sem.name) + ')' : '') + ', acompanhe autonomia dos cartões e gerencie feriados da UFRRJ.</p>' +
          '</div>' +
          '<div class="page-actions">' +
            '<button type="button" class="btn btn-primary" id="btnRegisterTripToday"' + (canRegisterTrip ? '' : ' disabled') + ' title="Desconta 1 dia de aula de todos os cartões ativos de uma vez">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>' +
              'Registrar ida hoje' + (canRegisterTrip ? ' (-' + U.formatCurrency(activeDaily) + ')' : '') +
            '</button>' +
          '</div>' +
        '</div>' +

        '<div class="transport-subtabs" role="tablist" aria-label="Seções de Transporte e Feriados">' +
          '<button type="button" class="transport-subtab' + (subTab === "calculator" ? ' active' : '') + '" role="tab" aria-selected="' + (subTab === "calculator" ? 'true' : 'false') + '" data-transport-subtab="calculator">' +
            '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>' +
            '<span>Calculadora &amp; Cartões</span>' +
            (overview.lowBalanceCount > 0 ? '<span class="nav-badge alert tabular">' + overview.lowBalanceCount + '</span>' : '') +
          '</button>' +
          '<button type="button" class="transport-subtab' + (subTab === "holidays" ? ' active' : '') + '" role="tab" aria-selected="' + (subTab === "holidays" ? 'true' : 'false') + '" data-transport-subtab="holidays">' +
            '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' +
            '<span>Calendário de Feriados e Dias Sem Aula</span>' +
            '<span class="nav-badge tabular">' + noClassCount + '</span>' +
          '</button>' +
        '</div>' +

        (subTab === "holidays"
          ? renderHolidaysSubTab(transport, overview, sem)
          : renderCalculatorSubTab(transport, overview, sem)) +
      '</div>'
    );
  }

  // ============================
  // Sub-Tab 1: Calculadora & Cartões
  // ============================
  function renderCalculatorSubTab(transport, overview, sem) {
    const period = overview.period;
    const range = overview.range;

    // Low balance warning banner
    const lowCards = overview.cardsReport.filter(item => item.card.active && item.dailyCost > U.EPSILON && item.autonomy.isLowBalance);
    const lowBannerHtml = lowCards.length > 0
      ? '<div class="alert-banner ' + (overview.dangerBalanceCount > 0 ? 'danger' : 'warning') + '">' +
          '<div class="alert-banner-content">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="' + (overview.dangerBalanceCount > 0 ? '#f87171' : '#fbbf24') + '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;margin-top:2px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' +
            '<div>' +
              '<div class="alert-banner-title">Alerta de saldo baixo (' + lowCards.length + (lowCards.length === 1 ? ' cartão com 3 dias ou menos' : ' cartões com 3 dias ou menos') + ')</div>' +
              '<div style="font-size:0.84rem;color:var(--text-primary);">' +
                lowCards.map(item =>
                  '<strong>' + U.escapeHtml(item.card.name) + '</strong>: ' +
                  U.formatCurrency(item.autonomy.balance) + ' (' + item.autonomy.daysCovered + (item.autonomy.daysCovered === 1 ? ' dia' : ' dias') + ')'
                ).join(' • ') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>'
      : '';

    const kpiRechargeVal = !range.valid
      ? '—'
      : (overview.totalNeededToRecharge > U.EPSILON
        ? U.formatCurrency(overview.totalNeededToRecharge)
        : 'R$ 0,00');
    const kpiRechargeClass = !range.valid
      ? ''
      : (overview.totalNeededToRecharge > U.EPSILON ? ' warning' : ' approved');
    const kpiRechargeSub = !range.valid
      ? 'Defina um período válido'
      : (overview.totalNeededToRecharge > U.EPSILON
        ? 'Saldo total atual: ' + U.formatCurrency(overview.totalBalance)
        : 'Saldo atual cobre o período selecionado');

    const kpiDaysSub = period.discountedHolidays.length > 0
      ? period.discountedHolidays.length + (period.discountedHolidays.length === 1 ? ' feriado descontado' : ' feriados descontados')
      : (overview.activeWeekdays.length === 0 ? 'Nenhum dia de aula selecionado' : 'Sem feriados em dia de aula');

    return (
      '<div class="stack-lg">' +
        lowBannerHtml +

        '<div class="summary-grid-4">' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Custo Diário Padrão</span>' +
            '<span class="kpi-value tabular">' + U.formatCurrency(overview.totalDailyCost) + '</span>' +
            '<span class="kpi-sub">' + period.activeCardsCount + (period.activeCardsCount === 1 ? ' cartão ativo' : ' cartões ativos') + ' • ' + period.activeLegsCount + (period.activeLegsCount === 1 ? ' trecho' : ' trechos') + '</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Dias de Aula no Período</span>' +
            '<span class="kpi-value tabular">' + (range.valid ? period.classDaysCount : '—') + '</span>' +
            '<span class="kpi-sub">' + U.escapeHtml(kpiDaysSub) + '</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Custo Total do Período</span>' +
            '<span class="kpi-value tabular">' + (range.valid ? U.formatCurrency(overview.totalPeriodCost) : '—') + '</span>' +
            '<span class="kpi-sub">' + U.escapeHtml(range.label) + '</span>' +
          '</div>' +
          '<div class="kpi-card surface-card">' +
            '<span class="kpi-label">Falta Recarregar</span>' +
            '<span class="kpi-value tabular' + kpiRechargeClass + '">' + kpiRechargeVal + '</span>' +
            '<span class="kpi-sub">' + U.escapeHtml(kpiRechargeSub) + '</span>' +
          '</div>' +
        '</div>' +

        renderCalculatorPanel(overview, sem) +
        renderCardsSection(transport, overview) +
        renderAllowanceSimulator(overview) +
      '</div>'
    );
  }

  function renderCalculatorPanel(overview, sem) {
    const mode = ST.uiState.transportPeriodMode || "rest_of_month";
    const range = overview.range;
    const period = overview.period;
    const activeSet = new Set(overview.activeWeekdays);

    const periodShortcuts = [
      { id: "rest_of_month", label: "Restante do mês atual" },
      { id: "specific_month", label: "Mês específico" },
      { id: "rest_of_semester", label: "Restante do semestre" },
      { id: "full_semester", label: "Semestre completo" },
      { id: "custom", label: "Personalizado" }
    ];

    const weekdayChipsHtml = U.DAYS.map(d => {
      const isOn = activeSet.has(d.id);
      const isInteractive = overview.usingManualDays;
      return (
        '<button type="button" class="weekday-chip' + (isOn ? ' active' : '') + (isInteractive ? ' interactive' : '') + '" ' +
          'data-sim-weekday="' + d.id + '" ' +
          (isInteractive ? '' : 'title="Ative a simulação manual para alterar os dias da semana"') + '>' +
          U.escapeHtml(d.short) +
        '</button>'
      );
    }).join("");

    let weekdayNoticeHtml = "";
    if (!overview.usingManualDays && overview.scheduleWeekdays.length === 0) {
      weekdayNoticeHtml =
        '<div class="info-box" style="margin-top:8px;">' +
          (sem
            ? 'Nenhuma matéria de <strong>' + U.escapeHtml(sem.name) + '</strong> possui horários semanais cadastrados ainda. Cadastre horários na Aba 1 ou ative <strong>Simular dias manualmente</strong> acima.'
            : 'Nenhum semestre ativo encontrado. Crie um semestre com horários na Aba 1 ou ative <strong>Simular dias manualmente</strong> acima.') +
        '</div>';
    }

    let modeControlsHtml = "";
    if (mode === "specific_month") {
      const curYear = U.getCurrentYearMonth().year;
      const years = [];
      for (let y = curYear - 1; y <= curYear + 3; y++) years.push(y);
      if (!years.includes(ST.uiState.transportMonthYear)) {
        years.push(ST.uiState.transportMonthYear);
        years.sort((a, b) => a - b);
      }
      modeControlsHtml =
        '<div class="transport-period-inputs">' +
          '<div class="field">' +
            '<label for="transportMonthSelect">Mês</label>' +
            '<select id="transportMonthSelect" class="select">' +
              U.MONTH_NAMES.map((mName, idx) =>
                '<option value="' + (idx + 1) + '"' + (ST.uiState.transportMonthNum === idx + 1 ? ' selected' : '') + '>' + U.escapeHtml(mName) + '</option>'
              ).join("") +
            '</select>' +
          '</div>' +
          '<div class="field">' +
            '<label for="transportYearSelect">Ano</label>' +
            '<select id="transportYearSelect" class="select tabular">' +
              years.map(y =>
                '<option value="' + y + '"' + (ST.uiState.transportMonthYear === y ? ' selected' : '') + '>' + y + '</option>'
              ).join("") +
            '</select>' +
          '</div>' +
        '</div>';
    } else if (mode === "custom") {
      modeControlsHtml =
        '<div class="transport-period-inputs">' +
          '<div class="field">' +
            '<label for="transportCustomStart">Data inicial</label>' +
            '<input type="date" id="transportCustomStart" class="input tabular" value="' + U.escapeHtml(ST.uiState.transportCustomStart || "") + '" />' +
          '</div>' +
          '<div class="field">' +
            '<label for="transportCustomEnd">Data final</label>' +
            '<input type="date" id="transportCustomEnd" class="input tabular" value="' + U.escapeHtml(ST.uiState.transportCustomEnd || "") + '" />' +
          '</div>' +
        '</div>';
    }

    let rangeFeedbackHtml = "";
    if (!range.valid) {
      rangeFeedbackHtml =
        '<div class="warning-box" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
          '<span>' + U.escapeHtml(range.warning) + '</span>' +
          (range.needsSemesterDates && sem
            ? '<button type="button" class="btn btn-secondary btn-xs" id="btnTransportSetSemDates">Definir datas de ' + U.escapeHtml(sem.name) + '</button>'
            : '') +
        '</div>';
    } else if (range.emptyReason) {
      rangeFeedbackHtml = '<div class="info-box">' + U.escapeHtml(range.emptyReason) + '</div>';
    }

    // Per-card breakdown summary inside calculator
    const activeBreakdowns = overview.cardsReport.filter(item => item.card.active);
    const breakdownRowsHtml = activeBreakdowns.length
      ? '<div class="transport-breakdown-grid">' +
          activeBreakdowns.map(item => {
            const au = item.autonomy;
            const needText = au.neededToRecharge > U.EPSILON
              ? '<span class="text-amber">Recarregar ' + U.formatCurrency(au.neededToRecharge) + '</span>'
              : '<span class="text-green">Coberto (sobra ' + U.formatCurrency(au.surplusForPeriod) + ')</span>';
            return (
              '<div class="transport-breakdown-item">' +
                '<div class="transport-breakdown-head">' +
                  '<span class="subject-dot" style="background:' + U.escapeHtml(item.card.color) + ';"></span>' +
                  '<span class="transport-breakdown-name">' + U.escapeHtml(item.card.name) + '</span>' +
                  '<span class="transport-breakdown-daily tabular">' + U.formatCurrency(item.dailyCost) + '/dia</span>' +
                '</div>' +
                '<div class="transport-breakdown-metrics tabular">' +
                  '<div>' +
                    '<span class="metric-k">No período (' + period.classDaysCount + 'd)</span>' +
                    '<strong class="metric-v">' + U.formatCurrency(item.periodCost) + '</strong>' +
                  '</div>' +
                  '<div>' +
                    '<span class="metric-k">Saldo atual</span>' +
                    '<strong class="metric-v">' + U.formatCurrency(au.balance) + '</strong>' +
                  '</div>' +
                  '<div>' +
                    '<span class="metric-k">Situação</span>' +
                    '<strong class="metric-v">' + (range.valid ? needText : '—') + '</strong>' +
                  '</div>' +
                '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>'
      : '<div class="info-box">Nenhum cartão ativo configurado. Ative ou adicione um cartão abaixo.</div>';

    // Discounted holidays list (transparency)
    let discountedHtml = "";
    if (range.valid) {
      if (period.discountedHolidays.length > 0) {
        discountedHtml =
          '<div class="discounted-holidays-box">' +
            '<div class="discounted-holidays-head">' +
              '<span>Feriados / recessos descontados no período (' + period.discountedHolidays.length + ')</span>' +
              '<button type="button" class="btn btn-ghost btn-xs" id="btnGotoHolidaysFromCalc">Gerenciar feriados →</button>' +
            '</div>' +
            '<div class="discounted-holidays-list">' +
              period.discountedHolidays.map(d => {
                const names = d.holidays.map(h => h.name).join(" • ");
                const cat = d.holidays[0] ? d.holidays[0].category : "suspension";
                return (
                  '<div class="discounted-holiday-pill">' +
                    '<span class="tabular discounted-holiday-date">' + U.formatDateShortBr(d.date) + ' (' + U.escapeHtml(d.weekdayShort) + ')</span>' +
                    '<span class="discounted-holiday-name">' + U.escapeHtml(names) + '</span>' +
                    '<span class="holiday-cat-badge cat-' + U.escapeHtml(cat) + '">' + U.escapeHtml(U.getHolidayCategoryLabel(cat)) + '</span>' +
                  '</div>'
                );
              }).join("") +
            '</div>' +
          '</div>';
      } else if (overview.activeWeekdays.length > 0 && !range.forceZero) {
        discountedHtml =
          '<div class="discounted-holidays-empty">' +
            '<span>Nenhum feriado ou dia sem aula caiu nos dias da sua grade neste intervalo (' + U.formatDateBr(range.startDate) + ' — ' + U.formatDateBr(range.endDate) + ').</span>' +
            '<button type="button" class="btn btn-ghost btn-xs" id="btnGotoHolidaysFromCalc">Ver calendário de feriados →</button>' +
          '</div>';
      }
    }

    return (
      '<section class="card transport-calc-card" aria-label="Calculadora Automática de Passagens">' +
        '<div class="card-section-head">' +
          '<div>' +
            '<h3 class="card-section-title">Calculadora Automática de Passagens</h3>' +
            '<p class="card-section-sub">Contagem real em UTC considerando seus dias de aula e descontando automaticamente feriados e suspensões.</p>' +
          '</div>' +
          (range.valid && range.startDate && range.endDate
            ? '<span class="period-range-chip tabular">' + U.formatDateBr(range.startDate) + ' — ' + U.formatDateBr(range.endDate) + '</span>'
            : '') +
        '</div>' +

        '<div class="transport-calc-block">' +
          '<div class="transport-weekdays-bar">' +
            '<div class="transport-weekdays-left">' +
              '<span class="transport-label">Dias da semana com aula' + (overview.usingManualDays ? ' (simulação manual)' : ' (automático da grade)') + ':</span>' +
              '<div class="weekday-chips" role="group" aria-label="Dias da semana considerados">' +
                weekdayChipsHtml +
              '</div>' +
            '</div>' +
            '<div class="transport-weekdays-right">' +
              '<label class="inline-switch">' +
                '<input type="checkbox" id="chkManualWeekdays" class="switch-input"' + (overview.usingManualDays ? ' checked' : '') + ' />' +
                '<span>Simular dias manualmente</span>' +
              '</label>' +
              (overview.usingManualDays
                ? '<button type="button" class="btn btn-ghost btn-xs" id="btnRestoreScheduleDays">Usar grade</button>'
                : '') +
            '</div>' +
          '</div>' +
          weekdayNoticeHtml +
        '</div>' +

        '<div class="transport-calc-block">' +
          '<span class="transport-label">Período de cálculo:</span>' +
          '<div class="filter-pills" role="group" aria-label="Atalhos de período">' +
            periodShortcuts.map(p =>
              '<button type="button" class="filter-pill' + (mode === p.id ? ' active' : '') + '" data-period-mode="' + p.id + '">' +
                U.escapeHtml(p.label) +
              '</button>'
            ).join("") +
          '</div>' +
          modeControlsHtml +
          rangeFeedbackHtml +
        '</div>' +

        '<div class="transport-calc-block">' +
          '<div class="transport-result-summary tabular">' +
            '<span><strong>' + (range.valid ? period.classDaysCount : 0) + '</strong> ' + (period.classDaysCount === 1 ? 'dia de aula' : 'dias de aula') +
              (period.discountedHolidays.length > 0 ? ' <span class="muted">(' + period.potentialClassDaysCount + ' na grade − ' + period.discountedHolidays.length + ' feriado' + (period.discountedHolidays.length === 1 ? '' : 's') + ')</span>' : '') +
            '</span>' +
            '<span>Custo total: <strong>' + (range.valid ? U.formatCurrency(overview.totalPeriodCost) : '—') + '</strong></span>' +
          '</div>' +
          breakdownRowsHtml +
          discountedHtml +
        '</div>' +
      '</section>'
    );
  }

  function renderCardsSection(transport, overview) {
    const cardsReport = overview.cardsReport;

    const cardsHtml = cardsReport.length
      ? '<div class="transport-cards-grid">' +
          cardsReport.map(item => renderTransportCard(item, overview)).join("") +
        '</div>'
      : '<div class="empty-state">' +
          '<h3>Nenhum cartão de transporte cadastrado</h3>' +
          '<p>Adicione seus cartões (ex.: Jaé, RiocardMais) e os trechos diários para acompanhar saldos e recargas.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" id="btnEmptyAddCard">+ Adicionar cartão</button>' +
          '</div>' +
        '</div>';

    return (
      '<section class="stack-md" aria-label="Cartões e Trechos Diários">' +
        '<div class="section-bar">' +
          '<div>' +
            '<h3 class="section-bar-title">Cartões, Saldos e Trechos Diários</h3>' +
            '<p class="section-bar-sub">Edite saldos, registre recargas, desconte dias de aula ou ajuste tarifas a qualquer momento.</p>' +
          '</div>' +
          '<div class="section-bar-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btnAddTransportCard">+ Novo Cartão</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btnAddTransportLeg"' + (transport.cards.length ? '' : ' disabled') + '>+ Novo Trecho</button>' +
          '</div>' +
        '</div>' +
        cardsHtml +
      '</section>'
    );
  }

  function renderTransportCard(item, overview) {
    const card = item.card;
    const legs = item.legs;
    const au = item.autonomy;
    const rangeValid = overview.range.valid;

    const statusClass = !card.active
      ? "status-inactive"
      : (au.alertLevel === "danger" ? "status-danger" : (au.alertLevel === "warning" ? "status-warning" : "status-safe"));

    let autonomyBadgeHtml = "";
    if (!card.active) {
      autonomyBadgeHtml = '<span class="transport-status-pill inactive">Cartão inativo</span>';
    } else if (item.dailyCost <= U.EPSILON) {
      autonomyBadgeHtml = '<span class="transport-status-pill inactive">Sem trechos ativos</span>';
    } else if (au.alertLevel === "danger") {
      autonomyBadgeHtml = '<span class="transport-status-pill danger">Crítico • ' + au.daysCovered + (au.daysCovered === 1 ? ' dia' : ' dias') + '</span>';
    } else if (au.alertLevel === "warning") {
      autonomyBadgeHtml = '<span class="transport-status-pill warning">Atenção • ' + au.daysCovered + ' dias</span>';
    } else {
      autonomyBadgeHtml = '<span class="transport-status-pill safe">Autonomia • ' + au.daysCovered + ' dias</span>';
    }

    let coveredUntilText = "—";
    if (!card.active || item.dailyCost <= U.EPSILON) {
      coveredUntilText = "Cartão sem custo diário ativo";
    } else if (au.daysCovered === 0) {
      coveredUntilText = "Saldo insuficiente para 1 dia de aula";
    } else if (overview.activeWeekdays.length === 0) {
      coveredUntilText = "Cadastre horários na grade para projetar a data";
    } else if (au.exceededHorizon) {
      coveredUntilText = "Mais de 2 anos de aulas";
    } else if (au.coveredUntilDate) {
      coveredUntilText = "Até " + U.formatDateBr(au.coveredUntilDate) + " (" + U.getIsoWeekdayShort(au.coveredUntilDate) + ")";
    }

    let periodNeedHtml = "";
    if (!card.active || item.dailyCost <= U.EPSILON) {
      periodNeedHtml = '<span class="muted">Não incluído no cálculo atual</span>';
    } else if (!rangeValid) {
      periodNeedHtml = '<span class="muted">Selecione um período válido</span>';
    } else if (au.neededToRecharge > U.EPSILON) {
      periodNeedHtml = '<strong class="text-amber">Recarregar ' + U.formatCurrency(au.neededToRecharge) + '</strong> <span class="muted">para fechar o período</span>';
    } else {
      periodNeedHtml = '<strong class="text-green">Cobre o período</strong> <span class="muted">(sobra ' + U.formatCurrency(au.surplusForPeriod) + ')</span>';
    }

    const legsHtml = legs.length
      ? '<div class="transport-legs-list">' +
          legs.map(leg =>
            '<div class="transport-leg-row' + (leg.active ? '' : ' is-inactive') + '">' +
              '<label class="leg-toggle-label">' +
                '<input type="checkbox" class="leg-checkbox" data-toggle-leg="' + U.escapeHtml(leg.id) + '"' + (leg.active ? ' checked' : '') + ' />' +
                '<span class="leg-name">' + U.escapeHtml(leg.name) + '</span>' +
              '</label>' +
              '<div class="leg-right tabular">' +
                '<span class="leg-fare">' + U.formatCurrency(leg.fare) + '</span>' +
                '<button type="button" class="btn btn-ghost btn-xs" data-edit-leg="' + U.escapeHtml(leg.id) + '" title="Editar trecho">Editar</button>' +
                '<button type="button" class="btn btn-danger btn-xs" data-delete-leg="' + U.escapeHtml(leg.id) + '" title="Excluir trecho">×</button>' +
              '</div>' +
            '</div>'
          ).join("") +
        '</div>'
      : '<div class="transport-legs-empty">Nenhum trecho vinculado a este cartão.</div>';

    return (
      '<article class="card transport-card ' + statusClass + '">' +
        '<div class="subject-color-stripe" style="background:' + U.escapeHtml(card.color) + ';"></div>' +

        '<div class="transport-card-head">' +
          '<div class="transport-card-title-wrap">' +
            '<div class="transport-card-title-row">' +
              '<h4 class="transport-card-name">' + U.escapeHtml(card.name) + '</h4>' +
              autonomyBadgeHtml +
            '</div>' +
            '<div class="transport-card-daily tabular">' +
              'Custo diário: <strong>' + U.formatCurrency(item.dailyCost) + '</strong>' +
              ' <span class="muted">(' + item.activeLegs.length + ' de ' + legs.length + (legs.length === 1 ? ' trecho ativo' : ' trechos ativos') + ')</span>' +
            '</div>' +
          '</div>' +
          '<div class="transport-card-head-actions">' +
            '<button type="button" class="btn btn-ghost btn-xs" data-edit-card="' + U.escapeHtml(card.id) + '">Editar</button>' +
            '<button type="button" class="btn btn-danger btn-xs" data-delete-card="' + U.escapeHtml(card.id) + '">Excluir</button>' +
          '</div>' +
        '</div>' +

        '<div class="transport-balance-box">' +
          '<div class="balance-input-row">' +
            '<label class="balance-label" for="cardBalance_' + U.escapeHtml(card.id) + '">Saldo atual (R$)</label>' +
            '<div class="balance-input-group">' +
              '<span class="currency-prefix">R$</span>' +
              '<input type="text" inputmode="decimal" class="input tabular balance-input" ' +
                'id="cardBalance_' + U.escapeHtml(card.id) + '" ' +
                'data-card-balance-input="' + U.escapeHtml(card.id) + '" ' +
                'value="' + U.escapeHtml(U.formatCurrencyInput(card.balance)) + '" />' +
              '<button type="button" class="btn btn-secondary btn-xs" data-save-card-balance="' + U.escapeHtml(card.id) + '">Salvar</button>' +
            '</div>' +
          '</div>' +
          '<div class="balance-quick-actions">' +
            '<button type="button" class="btn btn-primary btn-xs" data-open-recharge="' + U.escapeHtml(card.id) + '">+ Registrar recarga</button>' +
            '<button type="button" class="btn btn-secondary btn-xs" data-deduct-day="' + U.escapeHtml(card.id) + '"' + (card.active && item.dailyCost > U.EPSILON ? '' : ' disabled') + '>- Descontar 1 dia' + (card.active && item.dailyCost > U.EPSILON ? ' (' + U.formatCurrency(item.dailyCost) + ')' : '') + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="transport-autonomy-box ' + statusClass + ' tabular">' +
          '<div class="autonomy-row">' +
            '<span class="autonomy-k">Autonomia do saldo</span>' +
            '<strong class="autonomy-v">' +
              (au.daysCovered === null
                ? '—'
                : (au.daysCovered + (au.daysCovered === 1 ? ' dia de aula' : ' dias de aula') +
                  (au.leftoverAfterFullDays > U.EPSILON ? ' <span class="muted">(+' + U.formatCurrency(au.leftoverAfterFullDays) + ')</span>' : ''))) +
            '</strong>' +
          '</div>' +
          '<div class="autonomy-row">' +
            '<span class="autonomy-k">Cobertura estimada</span>' +
            '<strong class="autonomy-v">' + U.escapeHtml(coveredUntilText) + '</strong>' +
          '</div>' +
          '<div class="autonomy-row">' +
            '<span class="autonomy-k">Período selecionado</span>' +
            '<span class="autonomy-v">' + periodNeedHtml + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="transport-legs-section">' +
          '<div class="transport-legs-head">' +
            '<span>Trechos vinculados</span>' +
            '<button type="button" class="btn btn-ghost btn-xs" data-add-leg-for-card="' + U.escapeHtml(card.id) + '">+ Trecho</button>' +
          '</div>' +
          legsHtml +
        '</div>' +
      '</article>'
    );
  }

  function renderAllowanceSimulator(overview) {
    const ref = overview.monthlyReference;
    const hasSurplus = ref.diff >= -U.EPSILON;
    const diffTitle = hasSurplus ? "Sobra mensal estimada" : "Completar do bolso / mês";
    const diffVal = hasSurplus ? U.formatCurrency(ref.surplus) : U.formatCurrency(ref.outOfPocket);
    const diffClass = hasSurplus ? "approved" : (ref.allowance > U.EPSILON ? "warning" : "");

    return (
      '<section class="card allowance-card" aria-label="Simulador de Auxílio Transporte">' +
        '<div class="allowance-top">' +
          '<div>' +
            '<h3 class="card-section-title">Simulador de Auxílio Transporte</h3>' +
            '<p class="card-section-sub">Compare o gasto mensal completo estimado (' + U.escapeHtml(ref.label) + ' • ' + ref.classDaysCount + ' dias de aula) com um valor mensal de auxílio.</p>' +
          '</div>' +
          '<div class="allowance-input-wrap">' +
            '<label for="transportAllowanceInput" class="balance-label">Auxílio mensal (R$)</label>' +
            '<div class="balance-input-group">' +
              '<span class="currency-prefix">R$</span>' +
              '<input type="text" inputmode="decimal" id="transportAllowanceInput" class="input tabular balance-input" value="' + U.escapeHtml(U.formatCurrencyInput(ref.allowance)) + '" />' +
              '<button type="button" class="btn btn-secondary btn-xs" id="btnSaveAllowance">Aplicar</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="allowance-metrics tabular">' +
          '<div class="allowance-metric">' +
            '<span class="metric-k">Gasto mensal estimado (' + U.escapeHtml(ref.label) + ')</span>' +
            '<strong class="metric-v">' + U.formatCurrency(ref.estimatedCost) + '</strong>' +
          '</div>' +
          '<div class="allowance-metric">' +
            '<span class="metric-k">Auxílio Transporte mensal</span>' +
            '<strong class="metric-v">' + U.formatCurrency(ref.allowance) + '</strong>' +
          '</div>' +
          '<div class="allowance-metric">' +
            '<span class="metric-k">' + U.escapeHtml(diffTitle) + '</span>' +
            '<strong class="metric-v ' + diffClass + '">' + diffVal + '</strong>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  // ============================
  // Sub-Tab 2: Calendário de Feriados e Dias Sem Aula
  // ============================
  function renderHolidaysSubTab(transport, overview) {
    const holidays = (transport.holidays || []).slice().sort((a, b) => {
      const cmp = String(a.date).localeCompare(String(b.date));
      if (cmp !== 0) return cmp;
      return String(a.name).localeCompare(String(b.name), "pt-BR");
    });

    const yearsSet = new Set();
    holidays.forEach(h => {
      if (h.date && h.date.length >= 4) yearsSet.add(h.date.slice(0, 4));
    });
    const years = Array.from(yearsSet).sort();

    if (ST.uiState.holidayFilterYear !== "all" && !yearsSet.has(ST.uiState.holidayFilterYear)) {
      ST.uiState.holidayFilterYear = "all";
    }

    const filterYear = ST.uiState.holidayFilterYear || "all";
    const filterCat = ST.uiState.holidayFilterCategory || "all";
    const onlyClassDays = Boolean(ST.uiState.holidayFilterOnlyClassDays);
    const activeWeekdaysSet = new Set(overview.activeWeekdays);

    const filtered = holidays.filter(h => {
      if (filterYear !== "all" && !h.date.startsWith(filterYear + "-")) return false;
      if (filterCat !== "all" && h.category !== filterCat) return false;
      if (onlyClassDays) {
        const wd = U.getIsoWeekdayNumber(h.date);
        if (!activeWeekdaysSet.has(wd)) return false;
      }
      return true;
    });

    const hasActiveFilter = filterYear !== "all" || filterCat !== "all" || onlyClassDays;
    const totalNoClass = filtered.filter(h => h.noClass).length;
    const hitsClassDayCount = filtered.filter(h => h.noClass && activeWeekdaysSet.has(U.getIsoWeekdayNumber(h.date))).length;

    let listHtml = "";
    if (!holidays.length) {
      listHtml =
        '<div class="empty-state">' +
          '<h3>Nenhum feriado ou suspensão cadastrada</h3>' +
          '<p>Cadastre feriados, recessos da UFRRJ ou dias pontuais sem aula, ou restaure o calendário padrão da UFRRJ (2026–2027).</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" id="btnEmptyAddHoliday">+ Cadastrar feriado</button>' +
            '<button type="button" class="btn btn-secondary" id="btnEmptyRestoreHolidays">Restaurar padrão UFRRJ</button>' +
          '</div>' +
        '</div>';
    } else if (!filtered.length) {
      listHtml =
        '<div class="empty-entries">' +
          '<p style="margin:0 0 10px 0;">Nenhum feriado encontrado com os filtros selecionados.</p>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="btnResetHolidayFiltersEmpty">Limpar filtros</button>' +
        '</div>';
    } else {
      listHtml =
        '<div class="holidays-list">' +
          filtered.map(h => renderHolidayRow(h, activeWeekdaysSet)).join("") +
        '</div>';
    }

    return (
      '<div class="stack-lg">' +
        '<div class="ufrrj-ref-box">' +
          '<div class="ufrrj-ref-title">Referência Oficial UFRRJ — Campus Seropédica (Deliberação nº 461/2026-CEPE)</div>' +
          '<div class="ufrrj-ref-grid tabular">' +
            '<span><strong>2027.1:</strong> 01/03/2027 a 10/07/2027 <span class="muted">(Optativas: 05 a 10/07 • 106 dias letivos)</span></span>' +
            '<span><strong>Recesso Escolar:</strong> 11/07/2027 a 15/08/2027</span>' +
            '<span><strong>2027.2:</strong> 16/08/2027 a 18/12/2027 <span class="muted">(Optativas: 13 a 17/12 • 101 dias letivos)</span></span>' +
            '<span><strong>Semana Rural:</strong> 31/05 a 06/06/2027 <span class="muted">(letiva na tabela oficial)</span> • <strong>Consolidação 2026.2:</strong> 14 a 19/12/2026</span>' +
          '</div>' +
        '</div>' +

        '<div class="card holidays-toolbar">' +
          '<div class="holidays-toolbar-top">' +
            '<div class="holidays-toolbar-stats tabular">' +
              '<span><strong>' + filtered.length + '</strong> ' + (filtered.length === 1 ? 'registro' : 'registros') + '</span>' +
              '<span>•</span>' +
              '<span><strong>' + totalNoClass + '</strong> marcado(s) sem aula</span>' +
              (overview.activeWeekdays.length > 0
                ? '<span>•</span><span class="text-sky"><strong>' + hitsClassDayCount + '</strong> cai(em) em dia da sua grade</span>'
                : '') +
            '</div>' +
            '<div class="holidays-toolbar-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="btnRestoreDefaultHolidays" title="Adiciona de volta feriados padrão da UFRRJ (2026–2027) que estiverem faltando">Restaurar padrão UFRRJ</button>' +
              '<button type="button" class="btn btn-primary btn-sm" id="btnAddHoliday">+ Novo Feriado / Suspensão</button>' +
            '</div>' +
          '</div>' +

          '<div class="holidays-toolbar-filters">' +
            '<div class="field">' +
              '<label for="holidayFilterYearSelect" class="sr-only">Filtrar por ano</label>' +
              '<select id="holidayFilterYearSelect" class="select tabular" aria-label="Filtrar por ano">' +
                '<option value="all"' + (filterYear === "all" ? ' selected' : '') + '>Todos os anos</option>' +
                years.map(y => '<option value="' + U.escapeHtml(y) + '"' + (filterYear === y ? ' selected' : '') + '>' + U.escapeHtml(y) + '</option>').join("") +
              '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label for="holidayFilterCatSelect" class="sr-only">Filtrar por categoria</label>' +
              '<select id="holidayFilterCatSelect" class="select" aria-label="Filtrar por categoria">' +
                '<option value="all"' + (filterCat === "all" ? ' selected' : '') + '>Todas as categorias</option>' +
                U.HOLIDAY_CATEGORIES.map(c => '<option value="' + U.escapeHtml(c.id) + '"' + (filterCat === c.id ? ' selected' : '') + '>' + U.escapeHtml(c.label) + '</option>').join("") +
              '</select>' +
            '</div>' +
            '<label class="inline-switch holiday-filter-switch">' +
              '<input type="checkbox" id="chkHolidayOnlyClassDays" class="switch-input"' + (onlyClassDays ? ' checked' : '') + ' />' +
              '<span>Somente dias da minha grade</span>' +
            '</label>' +
            (hasActiveFilter
              ? '<button type="button" class="btn btn-ghost btn-xs" id="btnResetHolidayFilters">Limpar filtros</button>'
              : '') +
          '</div>' +
        '</div>' +

        listHtml +
      '</div>'
    );
  }

  function renderHolidayRow(h, activeWeekdaysSet) {
    const wdNum = U.getIsoWeekdayNumber(h.date);
    const wdShort = U.getIsoWeekdayShort(h.date);
    const hitsClassDay = activeWeekdaysSet.has(wdNum);
    const yearStr = h.date.slice(0, 4);

    return (
      '<article class="holiday-row' + (h.noClass ? '' : ' is-class-normal') + (hitsClassDay && h.noClass ? ' hits-schedule' : '') + '">' +
        '<div class="event-date-box tabular" title="' + U.escapeHtml(U.formatDateBr(h.date)) + '">' +
          '<span class="event-date-day">' + U.escapeHtml(U.formatDateShortBr(h.date)) + '</span>' +
          '<span class="event-date-weekday">' + U.escapeHtml(wdShort) + ' • ' + U.escapeHtml(yearStr) + '</span>' +
        '</div>' +

        '<div class="holiday-main">' +
          '<div class="holiday-badges">' +
            '<span class="holiday-cat-badge cat-' + U.escapeHtml(h.category) + '">' + U.escapeHtml(U.getHolidayCategoryLabel(h.category)) + '</span>' +
            (activeWeekdaysSet.size > 0
              ? (hitsClassDay
                ? '<span class="holiday-grade-badge hits">Cai em dia de aula</span>'
                : '<span class="holiday-grade-badge miss">Fora da grade</span>')
              : '') +
          '</div>' +
          '<div class="holiday-name">' + U.escapeHtml(h.name) + '</div>' +
        '</div>' +

        '<div class="holiday-controls">' +
          '<label class="holiday-noclass-toggle" title="Quando marcado, desconta esta data do cálculo de passagens">' +
            '<input type="checkbox" class="leg-checkbox" data-toggle-holiday-noclass="' + U.escapeHtml(h.id) + '"' + (h.noClass ? ' checked' : '') + ' />' +
            '<span>Sem aula</span>' +
          '</label>' +
          '<div class="holiday-actions">' +
            '<button type="button" class="btn btn-ghost btn-xs" data-edit-holiday="' + U.escapeHtml(h.id) + '">Editar</button>' +
            '<button type="button" class="btn btn-danger btn-xs" data-delete-holiday="' + U.escapeHtml(h.id) + '">Excluir</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  // ============================
  // Actions & Modals
  // ============================
  function saveCardBalanceFromInput(cardId) {
    const transport = getTransport();
    const card = transport.cards.find(c => c.id === cardId);
    const input = document.getElementById("cardBalance_" + cardId);
    if (!card || !input) return;

    const val = U.parseCurrency(input.value);
    if (!Number.isFinite(val) || val < 0) {
      U.showToast("Informe um saldo válido (maior ou igual a R$ 0,00).", "error");
      input.value = U.formatCurrencyInput(card.balance);
      return;
    }
    if (Math.abs(val - card.balance) < U.EPSILON) {
      input.value = U.formatCurrencyInput(card.balance);
      return;
    }
    card.balance = val;
    Storage.saveState();
    window.PortalApp.renderAll();
    U.showToast('Saldo de "' + card.name + '" atualizado para ' + U.formatCurrency(val) + '.', "success");
  }

  function deductOneDayFromCard(cardId) {
    const transport = getTransport();
    const daily = Calc.getTransportDailySummary(transport);
    const entry = daily.cards.find(c => c.card.id === cardId);
    if (!entry || !entry.card.active || entry.dailyCost <= U.EPSILON) return;

    const card = entry.card;
    const cost = entry.dailyCost;
    if (card.balance + U.EPSILON < cost) {
      const missing = U.roundCurrency(cost - card.balance);
      card.balance = 0;
      Storage.saveState();
      window.PortalApp.renderAll();
      U.showToast('Saldo de "' + card.name + '" zerado (faltaram ' + U.formatCurrency(missing) + ' para cobrir o dia inteiro).', "info");
      return;
    }
    card.balance = U.roundCurrency(card.balance - cost);
    Storage.saveState();
    window.PortalApp.renderAll();
    U.showToast('Descontado 1 dia (' + U.formatCurrency(cost) + ') de "' + card.name + '". Saldo: ' + U.formatCurrency(card.balance) + '.', "success");
  }

  function registerTripTodayAllCards() {
    const transport = getTransport();
    const daily = Calc.getTransportDailySummary(transport);
    const activeWithCost = daily.cards.filter(c => c.card.active && c.dailyCost > U.EPSILON);
    if (!activeWithCost.length) {
      U.showToast("Nenhum cartão ativo com trechos configurados.", "error");
      return;
    }

    const lowWarnings = [];
    let totalDeducted = 0;
    activeWithCost.forEach(entry => {
      const card = entry.card;
      const cost = entry.dailyCost;
      if (card.balance + U.EPSILON < cost) {
        lowWarnings.push(card.name);
        totalDeducted = U.roundCurrency(totalDeducted + card.balance);
        card.balance = 0;
      } else {
        card.balance = U.roundCurrency(card.balance - cost);
        totalDeducted = U.roundCurrency(totalDeducted + cost);
      }
    });

    Storage.saveState();
    window.PortalApp.renderAll();
    if (lowWarnings.length > 0) {
      U.showToast('Ida registrada (-' + U.formatCurrency(totalDeducted) + '). Atenção: saldo zerado em ' + lowWarnings.join(', ') + '.', "info");
    } else {
      U.showToast('Ida de hoje registrada! Descontado ' + U.formatCurrency(totalDeducted) + ' dos cartões ativos.', "success");
    }
  }

  function saveAllowanceFromInput() {
    const transport = getTransport();
    const input = document.getElementById("transportAllowanceInput");
    if (!input) return;
    const val = U.parseCurrency(input.value);
    if (!Number.isFinite(val) || val < 0) {
      U.showToast("Informe um valor de auxílio válido (maior ou igual a R$ 0,00).", "error");
      input.value = U.formatCurrencyInput(transport.monthlyAllowance);
      return;
    }
    transport.monthlyAllowance = val;
    Storage.saveState();
    window.PortalApp.renderAll();
    U.showToast("Auxílio Transporte mensal atualizado para " + U.formatCurrency(val) + ".", "success");
  }

  function openCardModal(cardObj) {
    const isEdit = Boolean(cardObj);
    const transport = getTransport();
    document.getElementById("transportCardModalTitle").textContent = isEdit ? "Editar Cartão" : "Novo Cartão de Transporte";
    document.getElementById("transportCardSubmitBtn").textContent = isEdit ? "Salvar Alterações" : "Adicionar Cartão";
    document.getElementById("transportCardIdInput").value = isEdit ? cardObj.id : "";
    document.getElementById("transportCardNameInput").value = isEdit ? cardObj.name : "";
    document.getElementById("transportCardBalanceInput").value = isEdit ? U.formatCurrencyInput(cardObj.balance) : "0,00";
    document.getElementById("transportCardActiveInput").checked = isEdit ? Boolean(cardObj.active) : true;

    const chosenColor = isEdit ? cardObj.color : U.pickNextColor(transport.cards);
    document.getElementById("transportCardColorInput").value = chosenColor;
    const picker = document.getElementById("transportCardColorPicker");
    picker.innerHTML = U.SUBJECT_COLORS.map(c =>
      '<button type="button" class="color-swatch' + (c.hex === chosenColor ? ' active' : '') + '" ' +
        'role="radio" aria-checked="' + (c.hex === chosenColor ? 'true' : 'false') + '" ' +
        'data-card-color="' + c.hex + '" style="background:' + c.hex + ';" title="' + U.escapeHtml(c.name) + '" aria-label="' + U.escapeHtml(c.name) + '"></button>'
    ).join("");
    picker.querySelectorAll("[data-card-color]").forEach(btn => {
      btn.addEventListener("click", () => {
        const hex = btn.getAttribute("data-card-color");
        document.getElementById("transportCardColorInput").value = hex;
        picker.querySelectorAll(".color-swatch").forEach(b => {
          const isMatch = b === btn;
          b.classList.toggle("active", isMatch);
          b.setAttribute("aria-checked", isMatch ? "true" : "false");
        });
      });
    });

    const err = document.getElementById("transportCardFormError");
    err.textContent = "";
    err.classList.add("hidden");

    U.openModal("transportCardModalBackdrop");
    setTimeout(() => document.getElementById("transportCardNameInput").focus(), 40);
  }

  function confirmDeleteCard(cardId) {
    const transport = getTransport();
    const card = transport.cards.find(c => c.id === cardId);
    if (!card) return;
    const linkedLegs = transport.legs.filter(l => l.cardId === cardId);

    U.openConfirmModal({
      title: "Excluir cartão de transporte",
      bodyHtml:
        '<p style="margin:0;">Deseja excluir o cartão <strong>' + U.escapeHtml(card.name) + '</strong> (saldo ' + U.formatCurrency(card.balance) + ')?</p>' +
        (linkedLegs.length > 0
          ? '<div class="warning-box">Este cartão possui <strong>' + linkedLegs.length + (linkedLegs.length === 1 ? ' trecho vinculado' : ' trechos vinculados') + '</strong> que também ' + (linkedLegs.length === 1 ? 'será excluído' : 'serão excluídos') + '.</div>'
          : '<p style="margin:0;color:var(--text-secondary);font-size:0.86rem;">Esta ação não pode ser desfeita.</p>'),
      buttons: [
        { label: "Cancelar", className: "btn btn-secondary" },
        {
          label: "Excluir Cartão",
          className: "btn btn-danger-solid",
          onClick: () => {
            transport.cards = transport.cards.filter(c => c.id !== cardId);
            transport.legs = transport.legs.filter(l => l.cardId !== cardId);
            Storage.saveState();
            window.PortalApp.renderAll();
            U.showToast('Cartão "' + card.name + '" excluído.', "info");
          }
        }
      ]
    });
  }

  function openLegModal(legObj, presetCardId) {
    const transport = getTransport();
    if (!transport.cards.length) {
      U.showToast("Cadastre um cartão antes de adicionar trechos.", "error");
      return;
    }
    const isEdit = Boolean(legObj);
    document.getElementById("transportLegModalTitle").textContent = isEdit ? "Editar Trecho" : "Novo Trecho Diário";
    document.getElementById("transportLegSubmitBtn").textContent = isEdit ? "Salvar Alterações" : "Adicionar Trecho";
    document.getElementById("transportLegIdInput").value = isEdit ? legObj.id : "";
    document.getElementById("transportLegNameInput").value = isEdit ? legObj.name : "";
    document.getElementById("transportLegFareInput").value = isEdit ? U.formatCurrencyInput(legObj.fare) : "5,00";
    document.getElementById("transportLegActiveInput").checked = isEdit ? Boolean(legObj.active) : true;

    const cardSel = document.getElementById("transportLegCardSelect");
    cardSel.innerHTML = transport.cards.map(c =>
      '<option value="' + U.escapeHtml(c.id) + '">' + U.escapeHtml(c.name) + (c.active ? '' : ' (inativo)') + '</option>'
    ).join("");
    const targetCardId = isEdit ? legObj.cardId : (presetCardId || transport.cards[0].id);
    cardSel.value = transport.cards.some(c => c.id === targetCardId) ? targetCardId : transport.cards[0].id;

    const err = document.getElementById("transportLegFormError");
    err.textContent = "";
    err.classList.add("hidden");

    U.openModal("transportLegModalBackdrop");
    setTimeout(() => document.getElementById("transportLegNameInput").focus(), 40);
  }

  function confirmDeleteLeg(legId) {
    const transport = getTransport();
    const leg = transport.legs.find(l => l.id === legId);
    if (!leg) return;
    U.openConfirmModal({
      title: "Excluir trecho",
      bodyHtml:
        '<p style="margin:0;">Deseja excluir o trecho <strong>' + U.escapeHtml(leg.name) + '</strong> (' + U.formatCurrency(leg.fare) + ')?</p>',
      buttons: [
        { label: "Cancelar", className: "btn btn-secondary" },
        {
          label: "Excluir Trecho",
          className: "btn btn-danger-solid",
          onClick: () => {
            transport.legs = transport.legs.filter(l => l.id !== legId);
            Storage.saveState();
            window.PortalApp.renderAll();
            U.showToast('Trecho "' + leg.name + '" excluído.', "info");
          }
        }
      ]
    });
  }

  function openRechargeModal(cardId) {
    const transport = getTransport();
    const sem = Storage.getActiveSemester();
    const overview = Calc.calculateTransportOverview(transport, sem, buildOverviewOptions());
    const report = overview.cardsReport.find(item => item.card.id === cardId);
    if (!report) return;

    document.getElementById("transportRechargeCardIdInput").value = cardId;
    document.getElementById("transportRechargeCardLabel").innerHTML =
      '<span class="subject-dot" style="background:' + U.escapeHtml(report.card.color) + ';"></span>' +
      '<span>' + U.escapeHtml(report.card.name) + ' • Saldo atual: <strong class="tabular">' + U.formatCurrency(report.card.balance) + '</strong></span>';

    const amountInput = document.getElementById("transportRechargeAmountInput");
    amountInput.value = report.autonomy.neededToRecharge > U.EPSILON
      ? U.formatCurrencyInput(report.autonomy.neededToRecharge)
      : "";

    const shortcutsWrap = document.getElementById("rechargeShortcuts");
    const chips = [
      { label: "+ R$ 20", val: 20 },
      { label: "+ R$ 50", val: 50 },
      { label: "+ R$ 100", val: 100 }
    ];
    if (report.autonomy.neededToRecharge > U.EPSILON) {
      chips.unshift({
        label: "Fechar período (" + U.formatCurrency(report.autonomy.neededToRecharge) + ")",
        val: report.autonomy.neededToRecharge
      });
    }
    shortcutsWrap.innerHTML = chips.map(ch =>
      '<button type="button" class="shortcut-chip tabular" data-recharge-preset="' + ch.val + '">' + U.escapeHtml(ch.label) + '</button>'
    ).join("");
    shortcutsWrap.querySelectorAll("[data-recharge-preset]").forEach(btn => {
      btn.addEventListener("click", () => {
        const v = Number(btn.getAttribute("data-recharge-preset"));
        amountInput.value = U.formatCurrencyInput(v);
      });
    });

    const err = document.getElementById("transportRechargeFormError");
    err.textContent = "";
    err.classList.add("hidden");

    U.openModal("transportRechargeModalBackdrop");
    setTimeout(() => amountInput.focus(), 40);
  }

  function openHolidayModal(holidayObj) {
    const isEdit = Boolean(holidayObj);
    document.getElementById("holidayModalTitle").textContent = isEdit ? "Editar Feriado / Suspensão" : "Novo Feriado / Suspensão de Aula";
    document.getElementById("holidaySubmitBtn").textContent = isEdit ? "Salvar Alterações" : "Cadastrar Data";
    document.getElementById("holidayIdInput").value = isEdit ? holidayObj.id : "";
    document.getElementById("holidayDateInput").value = isEdit ? holidayObj.date : U.getTodayIso();
    document.getElementById("holidayEndDateInput").value = "";
    document.getElementById("holidayEndDateWrap").classList.toggle("hidden", isEdit);
    document.getElementById("holidayNameInput").value = isEdit ? holidayObj.name : "";

    const catSel = document.getElementById("holidayCategorySelect");
    catSel.innerHTML = U.HOLIDAY_CATEGORIES.map(c =>
      '<option value="' + U.escapeHtml(c.id) + '">' + U.escapeHtml(c.label) + '</option>'
    ).join("");
    catSel.value = isEdit ? holidayObj.category : "suspension";
    document.getElementById("holidayNoClassInput").checked = isEdit ? Boolean(holidayObj.noClass) : true;

    const err = document.getElementById("holidayFormError");
    err.textContent = "";
    err.classList.add("hidden");

    U.openModal("holidayModalBackdrop");
    setTimeout(() => document.getElementById("holidayNameInput").focus(), 40);
  }

  function confirmDeleteHoliday(holidayId) {
    const transport = getTransport();
    const hol = transport.holidays.find(h => h.id === holidayId);
    if (!hol) return;
    U.openConfirmModal({
      title: "Excluir data do calendário",
      bodyHtml:
        '<p style="margin:0;">Deseja excluir <strong>' + U.escapeHtml(hol.name) + '</strong> (' + U.formatDateBr(hol.date) + ')?</p>',
      buttons: [
        { label: "Cancelar", className: "btn btn-secondary" },
        {
          label: "Excluir",
          className: "btn btn-danger-solid",
          onClick: () => {
            transport.holidays = transport.holidays.filter(h => h.id !== holidayId);
            Storage.saveState();
            window.PortalApp.renderAll();
            U.showToast('Data "' + hol.name + '" removida.', "info");
          }
        }
      ]
    });
  }

  function confirmRestoreDefaultHolidays() {
    U.openConfirmModal({
      title: "Restaurar feriados padrão UFRRJ",
      bodyHtml:
        '<p style="margin:0;">Esta ação adiciona novamente quaisquer feriados oficiais da base UFRRJ (2026–2027) que não estejam na lista, <strong>mantendo intactos</strong> seus registros personalizados e edições atuais.</p>',
      buttons: [
        { label: "Cancelar", className: "btn btn-secondary" },
        {
          label: "Restaurar faltantes",
          className: "btn btn-primary",
          onClick: () => {
            const added = Storage.restoreMissingDefaultHolidays();
            Storage.saveState();
            window.PortalApp.renderAll();
            U.showToast(
              added > 0
                ? added + (added === 1 ? " feriado padrão restaurado!" : " feriados padrão restaurados!")
                : "Todos os feriados padrão da UFRRJ já estão presentes.",
              added > 0 ? "success" : "info"
            );
          }
        }
      ]
    });
  }

  // ============================
  // Dynamic DOM Event Binding
  // ============================
  function bindEvents() {
    const transport = getTransport();
    const sem = Storage.getActiveSemester();

    const btnTripToday = document.getElementById("btnRegisterTripToday");
    if (btnTripToday) btnTripToday.addEventListener("click", registerTripTodayAllCards);

    // Internal sub-tabs
    document.querySelectorAll("[data-transport-subtab]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.transportSubTab = btn.getAttribute("data-transport-subtab") === "holidays" ? "holidays" : "calculator";
        window.PortalApp.renderActiveTab();
      });
    });

    // Sub-tab 1 events
    const chkManual = document.getElementById("chkManualWeekdays");
    if (chkManual) {
      chkManual.addEventListener("change", () => {
        const enabled = chkManual.checked;
        if (enabled && (!ST.uiState.transportManualDays || !ST.uiState.transportManualDays.length)) {
          const fromSchedule = Calc.getSemesterClassWeekdays(sem);
          ST.uiState.transportManualDays = fromSchedule.length ? fromSchedule.slice() : [1, 2, 3, 4, 5];
        } else if (enabled) {
          const fromSchedule = Calc.getSemesterClassWeekdays(sem);
          if (fromSchedule.length && !ST.uiState.transportManualDaysEnabled) {
            ST.uiState.transportManualDays = fromSchedule.slice();
          }
        }
        ST.uiState.transportManualDaysEnabled = enabled;
        window.PortalApp.renderActiveTab();
      });
    }

    const btnRestoreDays = document.getElementById("btnRestoreScheduleDays");
    if (btnRestoreDays) {
      btnRestoreDays.addEventListener("click", () => {
        ST.uiState.transportManualDaysEnabled = false;
        window.PortalApp.renderActiveTab();
      });
    }

    document.querySelectorAll("[data-sim-weekday]").forEach(btn => {
      btn.addEventListener("click", () => {
        const dayId = parseInt(btn.getAttribute("data-sim-weekday"), 10);
        if (!ST.uiState.transportManualDaysEnabled) {
          // Friendly UX: clicking a chip auto-enables simulation starting from current schedule days
          const fromSchedule = Calc.getSemesterClassWeekdays(sem);
          ST.uiState.transportManualDays = fromSchedule.slice();
          ST.uiState.transportManualDaysEnabled = true;
        }
        const list = (ST.uiState.transportManualDays || []).slice();
        const idx = list.indexOf(dayId);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(dayId);
        ST.uiState.transportManualDays = list.sort((a, b) => a - b);
        window.PortalApp.renderActiveTab();
      });
    });

    document.querySelectorAll("[data-period-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.transportPeriodMode = btn.getAttribute("data-period-mode") || "rest_of_month";
        window.PortalApp.renderActiveTab();
      });
    });

    const monthSel = document.getElementById("transportMonthSelect");
    if (monthSel) {
      monthSel.addEventListener("change", () => {
        ST.uiState.transportMonthNum = parseInt(monthSel.value, 10) || 1;
        window.PortalApp.renderActiveTab();
      });
    }
    const yearSel = document.getElementById("transportYearSelect");
    if (yearSel) {
      yearSel.addEventListener("change", () => {
        ST.uiState.transportMonthYear = parseInt(yearSel.value, 10) || U.getCurrentYearMonth().year;
        window.PortalApp.renderActiveTab();
      });
    }

    const customStart = document.getElementById("transportCustomStart");
    if (customStart) {
      customStart.addEventListener("change", () => {
        ST.uiState.transportCustomStart = customStart.value;
        window.PortalApp.renderActiveTab();
      });
    }
    const customEnd = document.getElementById("transportCustomEnd");
    if (customEnd) {
      customEnd.addEventListener("change", () => {
        ST.uiState.transportCustomEnd = customEnd.value;
        window.PortalApp.renderActiveTab();
      });
    }

    const btnSetSemDates = document.getElementById("btnTransportSetSemDates");
    if (btnSetSemDates && sem) {
      btnSetSemDates.addEventListener("click", () => window.PortalApp.TabSemesters.openSemesterModal(sem, "startDate"));
    }

    const btnGotoHolidays = document.getElementById("btnGotoHolidaysFromCalc");
    if (btnGotoHolidays) {
      btnGotoHolidays.addEventListener("click", () => {
        ST.uiState.transportSubTab = "holidays";
        window.PortalApp.renderActiveTab();
      });
    }

    // Cards & Legs actions
    const btnAddCard = document.getElementById("btnAddTransportCard");
    if (btnAddCard) btnAddCard.addEventListener("click", () => openCardModal(null));
    const btnEmptyAddCard = document.getElementById("btnEmptyAddCard");
    if (btnEmptyAddCard) btnEmptyAddCard.addEventListener("click", () => openCardModal(null));

    const btnAddLeg = document.getElementById("btnAddTransportLeg");
    if (btnAddLeg) btnAddLeg.addEventListener("click", () => openLegModal(null, null));

    document.querySelectorAll("[data-edit-card]").forEach(btn => {
      btn.addEventListener("click", () => {
        const card = transport.cards.find(c => c.id === btn.getAttribute("data-edit-card"));
        if (card) openCardModal(card);
      });
    });

    document.querySelectorAll("[data-delete-card]").forEach(btn => {
      btn.addEventListener("click", () => confirmDeleteCard(btn.getAttribute("data-delete-card")));
    });

    document.querySelectorAll("[data-save-card-balance]").forEach(btn => {
      btn.addEventListener("click", () => saveCardBalanceFromInput(btn.getAttribute("data-save-card-balance")));
    });

    document.querySelectorAll("[data-card-balance-input]").forEach(input => {
      const cardId = input.getAttribute("data-card-balance-input");
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          saveCardBalanceFromInput(cardId);
        }
      });
    });

    document.querySelectorAll("[data-open-recharge]").forEach(btn => {
      btn.addEventListener("click", () => openRechargeModal(btn.getAttribute("data-open-recharge")));
    });

    document.querySelectorAll("[data-deduct-day]").forEach(btn => {
      btn.addEventListener("click", () => deductOneDayFromCard(btn.getAttribute("data-deduct-day")));
    });

    document.querySelectorAll("[data-add-leg-for-card]").forEach(btn => {
      btn.addEventListener("click", () => openLegModal(null, btn.getAttribute("data-add-leg-for-card")));
    });

    document.querySelectorAll("[data-toggle-leg]").forEach(chk => {
      chk.addEventListener("change", () => {
        const leg = transport.legs.find(l => l.id === chk.getAttribute("data-toggle-leg"));
        if (!leg) return;
        leg.active = chk.checked;
        Storage.saveState();
        window.PortalApp.renderAll();
      });
    });

    document.querySelectorAll("[data-edit-leg]").forEach(btn => {
      btn.addEventListener("click", () => {
        const leg = transport.legs.find(l => l.id === btn.getAttribute("data-edit-leg"));
        if (leg) openLegModal(leg, null);
      });
    });

    document.querySelectorAll("[data-delete-leg]").forEach(btn => {
      btn.addEventListener("click", () => confirmDeleteLeg(btn.getAttribute("data-delete-leg")));
    });

    // Allowance simulator
    const btnSaveAllowance = document.getElementById("btnSaveAllowance");
    if (btnSaveAllowance) btnSaveAllowance.addEventListener("click", saveAllowanceFromInput);
    const allowInput = document.getElementById("transportAllowanceInput");
    if (allowInput) {
      allowInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          saveAllowanceFromInput();
        }
      });
    }

    // Sub-tab 2: Holidays events
    const btnAddHol = document.getElementById("btnAddHoliday");
    if (btnAddHol) btnAddHol.addEventListener("click", () => openHolidayModal(null));
    const btnEmptyAddHol = document.getElementById("btnEmptyAddHoliday");
    if (btnEmptyAddHol) btnEmptyAddHol.addEventListener("click", () => openHolidayModal(null));

    const btnRestoreHol = document.getElementById("btnRestoreDefaultHolidays");
    if (btnRestoreHol) btnRestoreHol.addEventListener("click", confirmRestoreDefaultHolidays);
    const btnEmptyRestoreHol = document.getElementById("btnEmptyRestoreHolidays");
    if (btnEmptyRestoreHol) btnEmptyRestoreHol.addEventListener("click", confirmRestoreDefaultHolidays);

    const selHolYear = document.getElementById("holidayFilterYearSelect");
    if (selHolYear) {
      selHolYear.addEventListener("change", () => {
        ST.uiState.holidayFilterYear = selHolYear.value || "all";
        window.PortalApp.renderActiveTab();
      });
    }
    const selHolCat = document.getElementById("holidayFilterCatSelect");
    if (selHolCat) {
      selHolCat.addEventListener("change", () => {
        ST.uiState.holidayFilterCategory = selHolCat.value || "all";
        window.PortalApp.renderActiveTab();
      });
    }
    const chkOnlyClass = document.getElementById("chkHolidayOnlyClassDays");
    if (chkOnlyClass) {
      chkOnlyClass.addEventListener("change", () => {
        ST.uiState.holidayFilterOnlyClassDays = chkOnlyClass.checked;
        window.PortalApp.renderActiveTab();
      });
    }

    const resetHolFilters = () => {
      ST.uiState.holidayFilterYear = "all";
      ST.uiState.holidayFilterCategory = "all";
      ST.uiState.holidayFilterOnlyClassDays = false;
      window.PortalApp.renderActiveTab();
    };
    const btnResetHol = document.getElementById("btnResetHolidayFilters");
    if (btnResetHol) btnResetHol.addEventListener("click", resetHolFilters);
    const btnResetHolEmpty = document.getElementById("btnResetHolidayFiltersEmpty");
    if (btnResetHolEmpty) btnResetHolEmpty.addEventListener("click", resetHolFilters);

    document.querySelectorAll("[data-toggle-holiday-noclass]").forEach(chk => {
      chk.addEventListener("change", () => {
        const hol = transport.holidays.find(h => h.id === chk.getAttribute("data-toggle-holiday-noclass"));
        if (!hol) return;
        hol.noClass = chk.checked;
        Storage.saveState();
        window.PortalApp.renderAll();
        U.showToast(
          hol.noClass
            ? '"' + hol.name + '" marcado como sem aula (desconta das passagens).'
            : '"' + hol.name + '" marcado como dia letivo normal.',
          "info"
        );
      });
    });

    document.querySelectorAll("[data-edit-holiday]").forEach(btn => {
      btn.addEventListener("click", () => {
        const hol = transport.holidays.find(h => h.id === btn.getAttribute("data-edit-holiday"));
        if (hol) openHolidayModal(hol);
      });
    });

    document.querySelectorAll("[data-delete-holiday]").forEach(btn => {
      btn.addEventListener("click", () => confirmDeleteHoliday(btn.getAttribute("data-delete-holiday")));
    });
  }

  // ============================
  // Static Modal Form Listeners
  // ============================
  function initStaticModalListeners() {
    // Card form
    const cardForm = document.getElementById("transportCardForm");
    if (cardForm) {
      cardForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const transport = getTransport();
        const id = document.getElementById("transportCardIdInput").value.trim();
        const name = document.getElementById("transportCardNameInput").value.trim();
        const balance = U.parseCurrency(document.getElementById("transportCardBalanceInput").value);
        const color = document.getElementById("transportCardColorInput").value || "#0ea5e9";
        const active = document.getElementById("transportCardActiveInput").checked;
        const errEl = document.getElementById("transportCardFormError");

        const setErr = (msg) => {
          errEl.textContent = msg;
          errEl.classList.remove("hidden");
        };

        if (!name) return setErr("Informe o nome do cartão (ex.: Jaé, RiocardMais).");
        if (!Number.isFinite(balance) || balance < 0) return setErr("Informe um saldo inicial válido (≥ R$ 0,00).");

        if (id) {
          const existing = transport.cards.find(c => c.id === id);
          if (existing) {
            existing.name = name;
            existing.balance = balance;
            existing.color = color;
            existing.active = active;
          }
          Storage.saveState();
          U.closeModal("transportCardModalBackdrop");
          window.PortalApp.renderAll();
          U.showToast("Cartão atualizado!", "success");
        } else {
          transport.cards.push({
            id: U.generateId("card"),
            name,
            color,
            balance,
            active
          });
          Storage.saveState();
          U.closeModal("transportCardModalBackdrop");
          window.PortalApp.renderAll();
          U.showToast('Cartão "' + name + '" adicionado!', "success");
        }
      });
    }

    // Leg form
    const legForm = document.getElementById("transportLegForm");
    if (legForm) {
      legForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const transport = getTransport();
        const id = document.getElementById("transportLegIdInput").value.trim();
        const name = document.getElementById("transportLegNameInput").value.trim();
        const fare = U.parseCurrency(document.getElementById("transportLegFareInput").value);
        const cardId = document.getElementById("transportLegCardSelect").value;
        const active = document.getElementById("transportLegActiveInput").checked;
        const errEl = document.getElementById("transportLegFormError");

        const setErr = (msg) => {
          errEl.textContent = msg;
          errEl.classList.remove("hidden");
        };

        if (!name) return setErr("Informe o nome do trecho (ex.: Casa → Rodoviária).");
        if (!Number.isFinite(fare) || fare < 0) return setErr("Informe uma tarifa válida (≥ R$ 0,00).");
        if (!cardId || !transport.cards.some(c => c.id === cardId)) return setErr("Selecione um cartão válido.");

        if (id) {
          const existing = transport.legs.find(l => l.id === id);
          if (existing) {
            existing.name = name;
            existing.fare = fare;
            existing.cardId = cardId;
            existing.active = active;
          }
          Storage.saveState();
          U.closeModal("transportLegModalBackdrop");
          window.PortalApp.renderAll();
          U.showToast("Trecho atualizado!", "success");
        } else {
          transport.legs.push({
            id: U.generateId("leg"),
            name,
            fare,
            cardId,
            active
          });
          Storage.saveState();
          U.closeModal("transportLegModalBackdrop");
          window.PortalApp.renderAll();
          U.showToast('Trecho "' + name + '" adicionado!', "success");
        }
      });
    }

    // Recharge form
    const rechargeForm = document.getElementById("transportRechargeForm");
    if (rechargeForm) {
      rechargeForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const transport = getTransport();
        const cardId = document.getElementById("transportRechargeCardIdInput").value.trim();
        const amount = U.parseCurrency(document.getElementById("transportRechargeAmountInput").value);
        const errEl = document.getElementById("transportRechargeFormError");

        const setErr = (msg) => {
          errEl.textContent = msg;
          errEl.classList.remove("hidden");
        };

        const card = transport.cards.find(c => c.id === cardId);
        if (!card) return setErr("Cartão não encontrado.");
        if (!Number.isFinite(amount) || amount <= 0) return setErr("Informe um valor de recarga maior que R$ 0,00.");

        card.balance = U.roundCurrency((Number(card.balance) || 0) + amount);
        Storage.saveState();
        U.closeModal("transportRechargeModalBackdrop");
        window.PortalApp.renderAll();
        U.showToast('Recarga de ' + U.formatCurrency(amount) + ' adicionada em "' + card.name + '"!', "success");
      });
    }

    // Holiday form
    const holidayForm = document.getElementById("holidayForm");
    if (holidayForm) {
      holidayForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const transport = getTransport();
        const id = document.getElementById("holidayIdInput").value.trim();
        const date = document.getElementById("holidayDateInput").value.trim();
        const endDate = document.getElementById("holidayEndDateInput").value.trim();
        const name = document.getElementById("holidayNameInput").value.trim();
        const category = document.getElementById("holidayCategorySelect").value || "suspension";
        const noClass = document.getElementById("holidayNoClassInput").checked;
        const errEl = document.getElementById("holidayFormError");

        const setErr = (msg) => {
          errEl.textContent = msg;
          errEl.classList.remove("hidden");
        };

        if (!U.isValidIsoDate(date)) return setErr("Informe uma data válida.");
        if (!name) return setErr("Informe o nome ou descrição do feriado/suspensão.");

        if (id) {
          const existing = transport.holidays.find(h => h.id === id);
          if (existing) {
            existing.date = date;
            existing.name = name;
            existing.category = category;
            existing.noClass = noClass;
          }
          Storage.saveState();
          U.closeModal("holidayModalBackdrop");
          window.PortalApp.renderAll();
          U.showToast("Registro atualizado!", "success");
          return;
        }

        // Support optional date range when creating recess / multi-day suspension
        if (endDate) {
          if (!U.isValidIsoDate(endDate)) return setErr("Informe uma data final válida ou deixe em branco.");
          const span = U.diffDaysIso(date, endDate);
          if (span < 0) return setErr("A data final precisa ser igual ou posterior à data inicial.");
          if (span > 90) return setErr("O intervalo máximo por cadastro em lote é de 90 dias.");

          const existingKeys = new Set(
            transport.holidays.map(h => h.date + "::" + h.name.toLowerCase())
          );
          let addedCount = 0;
          for (let offset = 0; offset <= span; offset++) {
            const dIso = U.addDaysIso(date, offset);
            const key = dIso + "::" + name.toLowerCase();
            if (existingKeys.has(key)) continue;
            transport.holidays.push({
              id: U.generateId("hol"),
              date: dIso,
              name,
              category,
              noClass
            });
            existingKeys.add(key);
            addedCount++;
          }
          Storage.saveState();
          U.closeModal("holidayModalBackdrop");
          window.PortalApp.renderAll();
          U.showToast(
            addedCount > 0
              ? addedCount + (addedCount === 1 ? ' dia cadastrado para "' : ' dias cadastrados para "') + name + '"!'
              : 'Todas as datas desse intervalo já estavam cadastradas para "' + name + '".',
            addedCount > 0 ? "success" : "info"
          );
          return;
        }

        transport.holidays.push({
          id: U.generateId("hol"),
          date,
          name,
          category,
          noClass
        });
        Storage.saveState();
        U.closeModal("holidayModalBackdrop");
        window.PortalApp.renderAll();
        U.showToast('"' + name + '" adicionado ao calendário!', "success");
      });
    }
  }

  window.PortalApp.TabTransport = {
    render,
    bindEvents,
    openCardModal,
    openLegModal,
    openRechargeModal,
    openHolidayModal,
    initStaticModalListeners
  };
})();
