(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};
  const U = window.PortalApp.Utils;
  const ST = window.PortalApp.State;
  const Storage = window.PortalApp.Storage;
  const Calc = window.PortalApp.Calc;
  const EPSILON = U.EPSILON;

  let editingEntryContext = null;
  let lastCrEvolution = null;

  function getSelectedSubject() {
    const subjects = Storage.getActiveSubjects();
    if (!subjects.length) return null;
    const found = subjects.find(s => s.id === ST.state.selectedGradeSubjectId);
    if (found) return found;
    ST.state.selectedGradeSubjectId = subjects[0].id;
    return subjects[0];
  }

  function render(renderCtx) {
    const sem = (renderCtx && renderCtx.activeSem !== undefined) ? renderCtx.activeSem : Storage.getActiveSemester();
    const subjects = sem ? sem.subjects : [];

    if (!sem) {
      return (
        '<div class="empty-state">' +
          '<div class="empty-state-icon" aria-hidden="true">' +
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="8" y1="16" x2="12" y2="16"/></svg>' +
          '</div>' +
          '<h3>Nenhum semestre selecionado</h3>' +
          '<p>Crie um semestre primeiro ou importe um backup da calculadora antiga para lançar provas, prova optativa, pontos extras e simular notas.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" id="btnGradesCreateSemester">+ Criar primeiro semestre</button>' +
            '<button type="button" class="btn btn-secondary" id="btnGradesImportLegacy">Importar da Calculadora antiga</button>' +
          '</div>' +
        '</div>'
      );
    }

    if (!subjects.length) {
      const gradesByIdEmpty = renderCtx && renderCtx.summary ? renderCtx.summary.gradesById : null;
      const evolutionEmpty = Calc.calculateCREvolution(ST.state.semesters, sem.id, gradesByIdEmpty);
      lastCrEvolution = evolutionEmpty;
      return (
        '<div class="stack-lg">' +
          '<div class="empty-state">' +
            '<div class="empty-state-icon" aria-hidden="true">' +
              '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="8" y1="16" x2="12" y2="16"/></svg>' +
            '</div>' +
            '<h3>Nenhuma matéria em ' + U.escapeHtml(sem.name) + '</h3>' +
            '<p>Cadastre uma matéria ou importe um backup da calculadora antiga para lançar provas, prova optativa, pontos extras, trabalhos avulsos e simular notas.</p>' +
            '<div class="empty-actions">' +
              '<button type="button" class="btn btn-primary" id="btnGradesCreateSubject">+ Nova Matéria</button>' +
              '<button type="button" class="btn btn-secondary" id="btnGradesImportLegacy">Importar da Calculadora antiga</button>' +
            '</div>' +
          '</div>' +
          renderCrAnalyticsSection(evolutionEmpty) +
        '</div>'
      );
    }

    const activeSubject = getSelectedSubject();
    const simWeight = ST.uiState.simWeights[activeSubject.id] ?? 1;
    const gradesById = renderCtx && renderCtx.summary ? renderCtx.summary.gradesById : null;
    const calc = (gradesById && gradesById[activeSubject.id] && Math.abs(simWeight - 1) < EPSILON)
      ? gradesById[activeSubject.id]
      : Calc.calculateGrades(activeSubject, simWeight);

    const evolution = Calc.calculateCREvolution(ST.state.semesters, sem.id, gradesById);
    lastCrEvolution = evolution;

    const exams = activeSubject.entries.filter(e => e.type === "exam");
    if (!exams.length && ST.uiState.newWorkMode === "attach_exam") {
      ST.uiState.newWorkMode = "common";
      ST.uiState.newTargetExamId = "";
    } else if (exams.length && !exams.some(e => e.id === ST.uiState.newTargetExamId)) {
      ST.uiState.newTargetExamId = exams[0].id;
    }

    return (
      '<div class="stack-lg">' +
        '<div class="workspace">' +
          renderSidebar(subjects, gradesById) +
          '<section class="main-panel" aria-label="Calculadora de médias da matéria">' +
            renderSubjectOverviewCard(activeSubject, calc) +
            renderSimulatorCard(activeSubject, calc) +
            renderNewEntryCard(activeSubject, exams, calc) +
            renderEntriesListCard(activeSubject, calc) +
          '</section>' +
        '</div>' +
        renderCrAnalyticsSection(evolution) +
      '</div>'
    );
  }

  function renderCrEvolutionSvg(evolution) {
    const W = 560;
    const H = 196;
    const padL = 36;
    const padR = 18;
    const padT = 24;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;

    function yFor(val) {
      const clamped = Math.max(0, Math.min(10, Number(val) || 0));
      return padT + plotH * (1 - clamped / 10);
    }

    const yTicks = [0, 2.5, 5, 7.5, 10];
    const gridLinesHtml = yTicks.map(t => {
      const y = yFor(t).toFixed(1);
      const isMinRef = t === 5;
      const label = t === 2.5 || t === 7.5 ? String(t).replace(".", ",") : String(t) + ",0";
      return (
        '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" ' +
          'stroke="' + (isMinRef ? 'rgba(245, 158, 11, 0.42)' : 'rgba(148, 163, 184, 0.12)') + '" ' +
          (isMinRef ? 'stroke-dasharray="4 4" stroke-width="1.2"' : 'stroke-width="1"') + ' />' +
        '<text x="' + (padL - 7) + '" y="' + (Number(y) + 3.5).toFixed(1) + '" text-anchor="end" ' +
          'fill="' + (isMinRef ? '#fbbf24' : '#64748b') + '" font-size="10" font-weight="' + (isMinRef ? '700' : '500') + '">' +
          label +
        '</text>'
      );
    }).join("");

    const points = evolution.points || [];
    const n = points.length;

    if (!n || evolution.gradedSemestersCount === 0) {
      return (
        '<svg class="cr-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfico de evolução do CR (sem notas lançadas ainda)">' +
          gridLinesHtml +
          '<rect x="' + (padL + 40) + '" y="' + (padT + 46) + '" width="' + (plotW - 80) + '" height="48" rx="10" fill="rgba(17, 24, 39, 0.85)" stroke="rgba(148, 163, 184, 0.2)" />' +
          '<text x="' + (padL + plotW / 2) + '" y="' + (padT + 74) + '" text-anchor="middle" fill="#94a3b8" font-size="12" font-weight="600">' +
            'Lance notas nas matérias para visualizar a evolução do CR' +
          '</text>' +
        '</svg>'
      );
    }

    const sideMargin = n === 1 ? plotW / 2 : Math.min(46, Math.max(24, plotW / (n * 2)));
    const spanX = n > 1 ? (plotW - sideMargin * 2) : 0;
    const barW = n === 1 ? 52 : Math.min(36, Math.max(14, (plotW / n) * 0.42));

    const coords = points.map((p, idx) => {
      const x = n === 1 ? (padL + plotW / 2) : (padL + sideMargin + (idx / (n - 1)) * spanX);
      return Object.assign({}, p, {
        x,
        periodY: p.periodCR !== null ? yFor(p.periodCR) : null,
        cumY: p.cumulativeCR !== null ? yFor(p.cumulativeCR) : null
      });
    });

    // Bars for per-semester average (CR do Período)
    const barsHtml = coords.map(pt => {
      const shortLabel = pt.semesterName.length > 13 ? (pt.semesterName.slice(0, 12) + "…") : pt.semesterName;
      const xLabel =
        '<text x="' + pt.x.toFixed(1) + '" y="' + (baseY + 18) + '" text-anchor="middle" ' +
          'fill="' + (pt.isActive ? '#e0e7ff' : '#94a3b8') + '" font-size="11" font-weight="' + (pt.isActive ? '700' : '600') + '">' +
          U.escapeHtml(shortLabel) +
        '</text>';

      if (pt.periodY === null) {
        return (
          xLabel +
          '<text x="' + pt.x.toFixed(1) + '" y="' + (baseY - 8) + '" text-anchor="middle" fill="#64748b" font-size="10">—</text>'
        );
      }

      const barH = Math.max(2, baseY - pt.periodY);
      const barX = pt.x - barW / 2;
      const tipText = pt.semesterName + " — Média do semestre: " + U.formatGrade(pt.periodCR) + " (" + pt.periodWorkload + "h)";
      const showBarLabel = n > 1 && pt.cumulativeCR !== null && Math.abs(pt.periodCR - pt.cumulativeCR) >= 0.65;
      const barLabelY = Math.min(baseY - 6, pt.periodY + 13);

      return (
        '<g>' +
          '<rect x="' + barX.toFixed(1) + '" y="' + pt.periodY.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + barH.toFixed(1) + '" rx="5" ' +
            'fill="url(#crPeriodBarGrad)" stroke="rgba(56, 189, 248, 0.5)" stroke-width="1">' +
            '<title>' + U.escapeHtml(tipText) + '</title>' +
          '</rect>' +
          (showBarLabel && barH >= 20
            ? '<text x="' + pt.x.toFixed(1) + '" y="' + barLabelY.toFixed(1) + '" text-anchor="middle" fill="#7dd3fc" font-size="9.5" font-weight="700">' +
                U.formatGrade(pt.periodCR) +
              '</text>'
            : '') +
          xLabel +
        '</g>'
      );
    }).join("");

    // Cumulative CR line & area
    const validCum = coords.filter(pt => pt.cumY !== null);
    let areaHtml = "";
    let lineHtml = "";
    if (validCum.length >= 2) {
      const polyPts = validCum.map(pt => pt.x.toFixed(1) + "," + pt.cumY.toFixed(1)).join(" ");
      const firstPt = validCum[0];
      const lastPt = validCum[validCum.length - 1];
      const areaPts = firstPt.x.toFixed(1) + "," + baseY.toFixed(1) + " " + polyPts + " " + lastPt.x.toFixed(1) + "," + baseY.toFixed(1);
      areaHtml = '<polygon points="' + areaPts + '" fill="url(#crCumAreaGrad)" />';
      lineHtml = '<polyline points="' + polyPts + '" fill="none" stroke="#818cf8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />';
    } else if (validCum.length === 1) {
      const only = validCum[0];
      // Subtle horizontal guide from Y-axis to the single data point for crisp visual reading
      lineHtml =
        '<line x1="' + padL + '" y1="' + only.cumY.toFixed(1) + '" x2="' + only.x.toFixed(1) + '" y2="' + only.cumY.toFixed(1) + '" ' +
          'stroke="rgba(129, 140, 248, 0.55)" stroke-width="1.5" stroke-dasharray="4 3" />';
    }

    const dotsHtml = validCum.map(pt => {
      const dotStroke = pt.cumulativeCR >= 7.0 - EPSILON ? "#34d399" : (pt.cumulativeCR < 5.0 - EPSILON ? "#fbbf24" : "#818cf8");
      const labelY = pt.cumY < padT + 14 ? (pt.cumY + 18) : (pt.cumY - 10);
      const tipText = pt.semesterName +
        " — CR Acumulado: " + U.formatGrade(pt.cumulativeCR) + " (" + pt.cumulativeWorkload + "h)" +
        (pt.periodCR !== null ? " • Média do semestre: " + U.formatGrade(pt.periodCR) : "");
      return (
        '<g>' +
          '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.cumY.toFixed(1) + '" r="8" fill="rgba(129, 140, 248, 0.16)" />' +
          '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.cumY.toFixed(1) + '" r="4.6" fill="#090d16" stroke="' + dotStroke + '" stroke-width="2.5">' +
            '<title>' + U.escapeHtml(tipText) + '</title>' +
          '</circle>' +
          '<text x="' + pt.x.toFixed(1) + '" y="' + labelY.toFixed(1) + '" text-anchor="middle" fill="#f1f5f9" font-size="11" font-weight="750">' +
            U.formatGrade(pt.cumulativeCR) +
          '</text>' +
        '</g>'
      );
    }).join("");

    return (
      '<svg class="cr-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Evolução do CR acumulado e da média por semestre">' +
        '<defs>' +
          '<linearGradient id="crPeriodBarGrad" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="rgba(56, 189, 248, 0.34)" />' +
            '<stop offset="100%" stop-color="rgba(56, 189, 248, 0.06)" />' +
          '</linearGradient>' +
          '<linearGradient id="crCumAreaGrad" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="rgba(129, 140, 248, 0.22)" />' +
            '<stop offset="100%" stop-color="rgba(129, 140, 248, 0.01)" />' +
          '</linearGradient>' +
        '</defs>' +
        gridLinesHtml +
        areaHtml +
        barsHtml +
        lineHtml +
        dotsHtml +
      '</svg>'
    );
  }

  function renderCrGoalResultInnerHtml(evolution) {
    const sim = Calc.simulateCRGoal(
      evolution.totalWeightedSum,
      evolution.totalWorkload,
      ST.uiState.crGoalTarget,
      ST.uiState.crGoalHours
    );

    if (!sim.valid) {
      return (
        '<div class="cr-goal-result state-invalid">' +
          '<div class="cr-goal-result-msg">' + U.escapeHtml(sim.error) + '</div>' +
        '</div>'
      );
    }

    let stateCls = "achievable";
    let caption = "Média necessária";
    let valueStr = U.formatGrade(sim.neededAvg);
    let headline = "";
    let detail = "";

    const curCrLabel = sim.currentCR !== null ? U.formatGrade(sim.currentCR) : "sem notas";
    const targetLabel = U.formatGrade(sim.targetCR);
    const nextHLabel = U.formatWeight(sim.nextWorkload) + "h";

    if (sim.status === "guaranteed") {
      stateCls = "guaranteed";
      caption = "Meta já garantida!";
      valueStr = "0,00";
      headline = "Seu CR atual (" + curCrLabel + ") já garante a meta de " + targetLabel + ".";
      detail = "Mesmo tirando 0,00 nas " + nextHLabel + " previstas, seu CR acumulado ficaria em " + U.formatGrade(sim.minPossibleCR) + ".";
    } else if (sim.status === "impossible") {
      stateCls = "impossible";
      caption = "Acima de 10,00";
      valueStr = U.formatGrade(sim.neededAvg);
      headline = "Meta matematicamente acima de 10,00 em um único período.";
      detail = "Mesmo tirando 10,00 em todas as " + nextHLabel + " previstas, seu CR acumulado chegaria no máximo a " + U.formatGrade(sim.maxReachableCR) + " (meta: " + targetLabel + ").";
    } else if (sim.status === "maintain") {
      stateCls = "maintain";
      caption = "Meta já atingida";
      valueStr = U.formatGrade(sim.neededAvg);
      headline = "Seu CR atual (" + curCrLabel + ") já está acima de " + targetLabel + ".";
      detail = "Para manter o CR acumulado ≥ " + targetLabel + " ao cursar " + nextHLabel + ", basta fechar o próximo semestre com média mínima de " + U.formatGrade(sim.neededAvg) + ".";
    } else if (sim.status === "challenging") {
      stateCls = "challenging";
      caption = "Meta desafiadora";
      valueStr = U.formatGrade(sim.neededAvg);
      headline = "Você precisa de média mínima " + U.formatGrade(sim.neededAvg) + " nas " + nextHLabel + " previstas.";
      detail = sim.currentCR !== null
        ? "Isso elevará seu CR acumulado de " + curCrLabel + " para " + targetLabel + " (máx. possível com 10,00: " + U.formatGrade(sim.maxReachableCR) + ")."
        : "Sem histórico de notas anterior: a média do próximo semestre será seu primeiro CR acumulado.";
    } else {
      stateCls = "achievable";
      caption = "Média necessária";
      valueStr = U.formatGrade(sim.neededAvg);
      headline = "Você precisa de média mínima " + U.formatGrade(sim.neededAvg) + " nas " + nextHLabel + " previstas.";
      detail = sim.currentCR !== null
        ? "Com essa média, seu CR acumulado sobe de " + curCrLabel + " para " + targetLabel + " (CH acumulada: " + U.formatWeight(sim.currentWorkload) + "h → " + U.formatWeight(sim.totalWorkloadAfter) + "h)."
        : "Sem notas lançadas ainda: com média " + U.formatGrade(sim.neededAvg) + " nas " + nextHLabel + " previstas, seu CR inicial será " + targetLabel + ".";
    }

    return (
      '<div class="cr-goal-result state-' + stateCls + '">' +
        '<div class="cr-goal-result-text">' +
          '<div class="cr-goal-result-headline">' + U.escapeHtml(headline) + '</div>' +
          '<div class="cr-goal-result-detail tabular">' + U.escapeHtml(detail) + '</div>' +
        '</div>' +
        '<div class="cr-goal-result-badge">' +
          '<span class="cr-goal-badge-caption">' + U.escapeHtml(caption) + '</span>' +
          '<span class="cr-goal-badge-val tabular">' + U.escapeHtml(valueStr) + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function renderCrAnalyticsSection(evolution) {
    const latestPoint = (evolution.points || []).slice().reverse().find(p => p.periodCR !== null) || null;
    const cumLabel = evolution.latestCumulativeCR !== null ? U.formatGrade(evolution.latestCumulativeCR) : "—";
    const lastPeriodLabel = latestPoint ? U.formatGrade(latestPoint.periodCR) : "—";
    const singleSemHint = evolution.totalSemestersCount === 1
      ? '<span class="cr-chart-hint">1 semestre cadastrado — o gráfico escala automaticamente conforme novos semestres forem adicionados.</span>'
      : '';

    const targetPresets = ["7,0", "7,5", "8,0", "8,5"];
    const hoursPresets = ["240", "300", "360"];

    return (
      '<section class="cr-analytics-grid" aria-label="Evolução do CR e Simulador de Meta">' +
        // Left: Inline SVG CR Evolution
        '<div class="card cr-evolution-card">' +
          '<div class="cr-card-header">' +
            '<div>' +
              '<h3>Evolução do CR</h3>' +
              '<p>CR acumulado e média ponderada por semestre</p>' +
            '</div>' +
            '<div class="cr-chart-legend">' +
              '<span class="cr-legend-item"><span class="cr-legend-dot cum"></span>CR Acumulado</span>' +
              '<span class="cr-legend-item"><span class="cr-legend-dot period"></span>Média Semestre</span>' +
              '<span class="cr-legend-item"><span class="cr-legend-dash"></span>Mín. 5,0</span>' +
            '</div>' +
          '</div>' +

          '<div class="cr-chart-wrap">' +
            renderCrEvolutionSvg(evolution) +
          '</div>' +

          '<div class="cr-evolution-foot tabular">' +
            '<div class="cr-mini-stat">' +
              '<span class="lbl">CR Acumulado</span>' +
              '<strong class="val">' + cumLabel + '</strong>' +
            '</div>' +
            '<div class="cr-mini-stat">' +
              '<span class="lbl">Último Semestre</span>' +
              '<strong class="val">' + lastPeriodLabel + '</strong>' +
            '</div>' +
            '<div class="cr-mini-stat">' +
              '<span class="lbl">CH Contabilizada</span>' +
              '<strong class="val">' + Math.round(evolution.totalWorkload) + 'h</strong>' +
            '</div>' +
            '<div class="cr-mini-stat">' +
              '<span class="lbl">Períodos</span>' +
              '<strong class="val">' + evolution.gradedSemestersCount + '/' + evolution.totalSemestersCount + '</strong>' +
            '</div>' +
          '</div>' +
          singleSemHint +
        '</div>' +

        // Right: CR Goal Simulator (100% in-memory, zero Firestore writes)
        '<div class="card cr-goal-card">' +
          '<div class="cr-card-header">' +
            '<div>' +
              '<h3>Simulador de Meta de CR</h3>' +
              '<p>Descubra a média mínima no próximo semestre usando a fórmula ponderada oficial do portal</p>' +
            '</div>' +
            '<span class="cr-memory-pill" title="Cálculo instantâneo em memória — não altera seus dados salvos">Em memória</span>' +
          '</div>' +

          '<div class="cr-goal-inputs-grid">' +
            '<div class="field">' +
              '<label for="crGoalTargetInput">CR acumulado desejado (0 a 10)</label>' +
              '<input type="text" inputmode="decimal" id="crGoalTargetInput" class="input tabular" value="' + U.escapeHtml(ST.uiState.crGoalTarget || "7,0") + '" placeholder="Ex: 7,5" />' +
              '<div class="workload-shortcuts">' +
                targetPresets.map(val =>
                  '<button type="button" class="shortcut-chip' + (ST.uiState.crGoalTarget === val ? ' active' : '') + '" data-cr-target-preset="' + val + '">' + val + '</button>'
                ).join("") +
              '</div>' +
            '</div>' +
            '<div class="field">' +
              '<label for="crGoalHoursInput">Carga horária prevista (próximo sem.)</label>' +
              '<input type="number" id="crGoalHoursInput" class="input tabular" min="1" max="5000" step="15" value="' + U.escapeHtml(ST.uiState.crGoalHours || "300") + '" placeholder="Ex: 300" />' +
              '<div class="workload-shortcuts">' +
                hoursPresets.map(val =>
                  '<button type="button" class="shortcut-chip' + (String(ST.uiState.crGoalHours) === val ? ' active' : '') + '" data-cr-hours-preset="' + val + '">' + val + 'h</button>'
                ).join("") +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div id="crGoalResultBox" aria-live="polite">' +
            renderCrGoalResultInnerHtml(evolution) +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function renderSidebar(subjects, gradesById) {
    const itemsHtml = subjects.map(sub => {
      const c = (gradesById && gradesById[sub.id]) || Calc.calculateGrades(sub);
      const isActive = sub.id === ST.state.selectedGradeSubjectId;
      const gradeLabel = c.hasGradedItems ? U.formatGrade(c.finalAverage) : "—";
      const evalText = c.launchedCount + "/" + c.plannedEvaluations + " aval.";
      return (
        '<button type="button" class="subject-item' + (isActive ? ' active' : '') + '" data-select-grade-subject="' + U.escapeHtml(sub.id) + '">' +
          '<div class="subject-item-info">' +
            '<div class="subject-item-name" title="' + U.escapeHtml(sub.name) + '">' +
              '<span class="subject-dot" style="background:' + U.escapeHtml(sub.color) + ';"></span>' +
              '<span style="overflow:hidden;text-overflow:ellipsis;">' + U.escapeHtml(sub.name) + '</span>' +
            '</div>' +
            '<div class="subject-item-sub">' +
              '<span class="tabular">' + evalText + '</span>' +
              '<span>•</span>' +
              '<span class="tabular">Mín. ' + U.formatGrade(sub.minAverage) + '</span>' +
            '</div>' +
          '</div>' +
          '<span class="grade-chip tabular ' + c.status + '">' + gradeLabel + '</span>' +
        '</button>'
      );
    }).join("");

    return (
      '<aside class="sidebar" aria-label="Matérias do semestre">' +
        '<div class="sidebar-header">' +
          '<h2 class="sidebar-title">Matérias (' + subjects.length + ')</h2>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="btnGradesSidebarNew">+ Adicionar</button>' +
        '</div>' +
        '<div class="subject-list">' + itemsHtml + '</div>' +
      '</aside>'
    );
  }

  function renderSubjectOverviewCard(subject, calc) {
    const partialText = calc.hasGradedItems ? U.formatGrade(calc.partialAverage) : "—";
    const partialSub = calc.hasGradedItems
      ? "Soma " + U.formatGrade(calc.weightedSum) + " ÷ " + U.formatWeight(calc.effectiveDivisor) + " (" + calc.launchedCount + " de " + calc.plannedEvaluations + (calc.plannedEvaluations === 1 ? " avaliação)" : " avaliações)")
      : "0 de " + calc.plannedEvaluations + (calc.plannedEvaluations === 1 ? " avaliação lançada" : " avaliações lançadas");

    const extraPrefix = calc.totalExtraAvg > 0 ? "+" : "";
    const extraSub = calc.extraAvgCount > 0
      ? (calc.extraAvgCount === 1 ? "1 lançamento na média" : calc.extraAvgCount + " lançamentos na média") +
        (calc.totalAttachedBonus > 0 ? " • +" + U.formatGrade(calc.totalAttachedBonus) + " em provas" : "")
      : (calc.totalAttachedBonus > 0 ? "+" + U.formatGrade(calc.totalAttachedBonus) + " somados em provas" : "Sem pontos extras na média");

    const finalText = calc.hasGradedItems ? U.formatGrade(calc.finalAverage) : "—";
    const finalSub = !calc.hasGradedItems && calc.hasAnyEntry
      ? "Aguardando 1ª prova ou trabalho comum"
      : (calc.isCapped
        ? "Limitada a 10,00 (bruta: " + U.formatGrade(calc.rawFinal) + ")"
        : (calc.optativaApplied && calc.lowestExam
          ? "Com Optativa substituindo " + calc.lowestExam.title
          : (subject.capAtTen ? "Limite de 10,00 ativo" : "Sem limite máximo")));

    const finalHighlightClass = calc.status === "neutral" ? "" : " highlight-" + calc.status;
    const finalValClass = calc.status === "neutral" ? "" : " " + calc.status;

    let statusIcon = "";
    let statusTitle = "Sem notas lançadas";
    let statusDetail = "Adicione provas, trabalhos ou pontos extras abaixo para calcular sua média.";

    if (calc.status === "approved") {
      statusIcon = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
      statusTitle = "Aprovado";
      statusDetail = calc.surplus > 0.004
        ? "Você já atingiu " + U.formatGrade(calc.surplus) + " pts acima da média mínima (" + U.formatGrade(calc.minAvg) + ")."
        : "Você atingiu exatamente a média mínima (" + U.formatGrade(calc.minAvg) + ").";
    } else if (calc.status === "close" || calc.status === "below") {
      statusIcon = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
      statusTitle = "Abaixo da média";
      if (calc.remainingCount > 0) {
        statusDetail = "Faltam " + U.formatGrade(calc.missing) + " pts na média (" + U.formatGrade(calc.pointsNeededTotal) + " pts somados " + (calc.remainingCount === 1 ? "na 1 avaliação restante" : "nas " + calc.remainingCount + " avaliações restantes") + ") para atingir " + U.formatGrade(calc.minAvg) + ".";
      } else {
        statusDetail = "Faltam " + U.formatGrade(calc.missing) + " pts para atingir " + U.formatGrade(calc.minAvg) + ".";
      }
    } else {
      statusIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
      if (calc.hasAnyEntry && !calc.hasGradedItems) {
        statusTitle = "Aguardando avaliações";
        statusDetail = "Lançamento auxiliar salvo. Adicione uma prova ou trabalho comum para calcular a média e incluir no CR.";
      }
    }

    const optativaUnusedNotice = (calc.optativaUnused && calc.optativaEntry && calc.lowestExam)
      ? '<div class="field-hint" style="margin-top:10px;color:var(--amber-light);">Aviso: a Prova Optativa (' + U.formatGrade(calc.optativaEntry.value) + ') não superou a menor prova (' + U.escapeHtml(calc.lowestExam.title) + ' — ' + U.formatGrade(calc.lowestExam.effective) + '), portanto a média original foi mantida.</div>'
      : '';

    const scaleMax = Math.max(10, calc.minAvg, calc.hasGradedItems ? calc.finalAverage : 10);
    const fillPct = calc.hasGradedItems ? Math.max(0, Math.min(100, (calc.finalAverage / scaleMax) * 100)) : 0;
    const markerPct = Math.max(0, Math.min(100, (calc.minAvg / scaleMax) * 100));

    return (
      '<div class="card">' +
        '<div class="subject-header">' +
          '<div class="subject-title-wrap">' +
            '<h2><span class="subject-dot" style="width:12px;height:12px;background:' + U.escapeHtml(subject.color) + ';"></span>' + U.escapeHtml(subject.name) + '</h2>' +
            '<div class="subject-badges">' +
              '<span class="meta-badge divisor-badge">' +
                '<span>Divisor:</span>' +
                '<button type="button" class="stepper-btn" id="btnDecDivisor" aria-label="Diminuir quantidade de avaliações"' + (calc.plannedEvaluations <= 1 ? ' disabled' : '') + '>−</button>' +
                '<strong class="tabular">' + calc.plannedEvaluations + (calc.plannedEvaluations === 1 ? ' avaliação' : ' avaliações') + '</strong>' +
                '<button type="button" class="stepper-btn" id="btnIncDivisor" aria-label="Aumentar quantidade de avaliações"' + (calc.plannedEvaluations >= 30 ? ' disabled' : '') + '>+</button>' +
              '</span>' +
              '<span class="meta-badge">Média mínima: <strong class="tabular">' + U.formatGrade(subject.minAverage) + '</strong></span>' +
              '<span class="meta-badge">Limite 10,0: <strong>' + (subject.capAtTen ? "Ativado" : "Desativado") + '</strong></span>' +
            '</div>' +
          '</div>' +
          '<div class="subject-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btnGradesEditSubject">Editar matéria</button>' +
            '<button type="button" class="btn btn-danger btn-sm" id="btnGradesDeleteSubject">Excluir</button>' +
          '</div>' +
        '</div>' +

        '<div class="kpi-grid">' +
          '<div class="kpi-card">' +
            '<span class="kpi-label">Média Parcial das Provas</span>' +
            '<span class="kpi-value tabular">' + partialText + '</span>' +
            '<span class="kpi-sub">' + U.escapeHtml(partialSub) + '</span>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<span class="kpi-label">Pontos Extras na Média</span>' +
            '<span class="kpi-value tabular' + (calc.totalExtraAvg > 0 ? ' extra' : '') + '">' + extraPrefix + U.formatGrade(calc.totalExtraAvg) + '</span>' +
            '<span class="kpi-sub">' + U.escapeHtml(extraSub) + '</span>' +
          '</div>' +
          '<div class="kpi-card' + finalHighlightClass + '">' +
            '<span class="kpi-label">Média Final Atual</span>' +
            '<span class="kpi-value tabular' + finalValClass + '">' + finalText + '</span>' +
            '<span class="kpi-sub">' + U.escapeHtml(finalSub) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="status-banner ' + calc.status + '">' +
          '<div class="status-top">' +
            '<div class="status-main">' + statusIcon + '<span>' + statusTitle + '</span></div>' +
            '<div class="status-detail tabular">' + U.escapeHtml(statusDetail) + '</div>' +
          '</div>' +
          '<div class="progress-wrap" aria-hidden="true">' +
            '<div class="progress-fill ' + calc.status + '" style="width:' + fillPct.toFixed(2) + '%"></div>' +
            '<div class="progress-marker" style="left:' + markerPct.toFixed(2) + '%" title="Média mínima"></div>' +
          '</div>' +
          '<div class="progress-legend tabular">' +
            '<span>0,00</span>' +
            '<span>Mínimo: ' + U.formatGrade(calc.minAvg) + '</span>' +
            '<span>' + U.formatGrade(scaleMax) + '</span>' +
          '</div>' +
        '</div>' +
        optativaUnusedNotice +
      '</div>'
    );
  }

  function renderSimulatorCard(subject, calc) {
    const canSimOptativa = Boolean(calc.optativaSim);
    const savedPref = ST.uiState.simModes[subject.id] || "auto";
    let activeMode = savedPref === "auto"
      ? (calc.shouldDefaultToOptativa ? "optativa" : "extra")
      : savedPref;

    if (activeMode === "optativa" && !canSimOptativa) {
      activeMode = "extra";
    }

    const isOptativaMode = activeMode === "optativa" && canSimOptativa;
    const isUrgentOptativa = isOptativaMode && calc.status !== "approved";

    const extraToggleLabel = calc.remainingCount > 0 ? "Próxima avaliação" : "Prova Extra (adiciona nova)";
    const toggleHtml = canSimOptativa
      ? '<div class="sim-mode-toggle" role="tablist" aria-label="Modo do simulador">' +
          '<button type="button" class="sim-mode-btn' + (isOptativaMode ? ' active' : '') + '" data-sim-mode="optativa">Prova Optativa (substitui menor)</button>' +
          '<button type="button" class="sim-mode-btn' + (!isOptativaMode ? ' active' : '') + '" data-sim-mode="extra">' + extraToggleLabel + '</button>' +
        '</div>'
      : '';

    let sentenceHtml = "";
    let extraNote = "";
    let boxClass = "";
    let caption = "";
    let valueDisplay = "";

    if (isOptativaMode) {
      const opt = calc.optativaSim;
      const needed = opt.needed;

      if (calc.status === "approved" && opt.alreadyApprovedBase) {
        boxClass = " guaranteed";
        caption = "Já aprovado!";
        valueDisplay = "0,00";
        sentenceHtml = '<span>Você já atingiu a média mínima (<strong class="tabular">' + U.formatGrade(calc.minAvg) + '</strong>) sem precisar de Prova Optativa.</span>';
        extraNote = "Menor prova atual: " + opt.targetExamTitle + " (" + U.formatGrade(opt.targetExamEffective) + ", peso " + U.formatWeight(opt.targetExamWeight) + ").";
      } else if (calc.status === "approved" && calc.optativaApplied) {
        boxClass = " guaranteed";
        caption = "Aprovado com Optativa";
        valueDisplay = U.formatGrade(calc.optativaEntry.value);
        sentenceHtml = '<span>Sua Prova Optativa (<strong class="tabular">' + U.formatGrade(calc.optativaEntry.value) + '</strong>) substituiu <strong>' + U.escapeHtml(opt.targetExamTitle) + '</strong> e garantiu média ≥ <strong class="tabular">' + U.formatGrade(calc.minAvg) + '</strong>.</span>';
        extraNote = "Média mínima necessária na Optativa para fechar com " + U.formatGrade(calc.minAvg) + ": " + U.formatGrade(Math.max(0, needed)) + ".";
      } else if (!opt.canReachMin) {
        boxClass = " hard";
        caption = "Máx. c/ 10,00";
        valueDisplay = U.formatGrade(opt.maxFinalWith10);
        sentenceHtml =
          '<span>Mesmo tirando <strong class="tabular">10,00</strong> na Prova Optativa (substituindo <strong>' + U.escapeHtml(opt.targetExamTitle) + '</strong>), não fecha com <strong class="tabular">' + U.formatGrade(calc.minAvg) + '</strong> sozinho — média máxima atingível: <strong class="tabular">' + U.formatGrade(opt.maxFinalWith10) + '</strong>.</span>';
        extraNote = "Seria preciso " + U.formatGrade(needed) + " na Optativa (peso " + U.formatWeight(opt.targetExamWeight) + ")" +
          (calc.totalExtraAvg > 0 ? ", já contando +" + U.formatGrade(calc.totalExtraAvg) + " extra na média." : " — considere pontos extras na média ou outras avaliações.");
      } else {
        const displayNeeded = Math.max(0, needed);
        boxClass = " optativa-target";
        caption = "Nota na Optativa";
        valueDisplay = U.formatGrade(displayNeeded);
        sentenceHtml =
          '<span>Precisa tirar <strong class="tabular">' + U.formatGrade(displayNeeded) + '</strong> na Prova Optativa (substituindo <strong>' + U.escapeHtml(opt.targetExamTitle) + '</strong>) para ficar com <strong class="tabular">' + U.formatGrade(calc.minAvg) + '</strong>.</span>';
        extraNote = "Substitui " + opt.targetExamTitle + " (atual: " + U.formatGrade(opt.targetExamEffective) + ", peso " + U.formatWeight(opt.targetExamWeight) + ")" +
          (calc.totalExtraAvg > 0 ? " considerando +" + U.formatGrade(calc.totalExtraAvg) + " pts extras na média." : ".") +
          (calc.remainingCount > 0 ? " Obs.: ainda restam " + calc.remainingCount + " avaliação(ões) prevista(s) não lançada(s)." : "");
      }
    } else {
      const needed = calc.neededNext;
      const isMultiRemaining = calc.remainingCount > 1;
      caption = isMultiRemaining ? "Média por avaliação" : "Nota necessária";
      valueDisplay = U.formatGrade(needed);

      if (needed <= EPSILON) {
        boxClass = " guaranteed";
        valueDisplay = "0,00";
        caption = "Já garantido!";
        extraNote = isMultiRemaining
          ? "Mesmo tirando 0,00 nas " + calc.remainingCount + " avaliações restantes, sua média final fecha ≥ " + U.formatGrade(calc.minAvg) + "."
          : "Mesmo tirando 0,00 nesta próxima prova, sua média final fecha ≥ " + U.formatGrade(calc.minAvg) + ".";
      } else if (needed > 10 + EPSILON) {
        boxClass = " hard";
        caption = "Acima de 10,00";
        extraNote = "Ultrapassa 10,00 — será necessário contar com pontos extras ou mais avaliações.";
      } else if (isMultiRemaining) {
        extraNote = "Total de " + U.formatGrade(Math.max(0, calc.neededTotalForSim)) + " pts somados entre as " + calc.remainingCount + " avaliações restantes" + (calc.totalExtraAvg > 0 ? " (já considerando +" + U.formatGrade(calc.totalExtraAvg) + " extra)." : ".");
      } else {
        extraNote = "Considerando suas notas atuais" + (calc.totalExtraAvg > 0 ? " e +" + U.formatGrade(calc.totalExtraAvg) + " pts extras na média." : ".");
      }

      let sentenceLead = "";
      let sentenceMiddle = "";
      if (calc.remainingCount > 1) {
        sentenceLead = '<span>Faltam <strong>' + calc.remainingCount + ' avaliações</strong> (de ' + calc.plannedEvaluations + ') de peso</span>';
        sentenceMiddle = '<span>cada: preciso tirar <strong class="tabular">' + (needed <= EPSILON ? "0,00" : U.formatGrade(needed)) + '</strong> em média em cada uma para fechar com <strong class="tabular">' + U.formatGrade(calc.minAvg) + '</strong>.</span>';
      } else if (calc.remainingCount === 1) {
        sentenceLead = '<span>Falta <strong>1 avaliação</strong> (de ' + calc.plannedEvaluations + ') de peso</span>';
        sentenceMiddle = '<span>: preciso tirar <strong class="tabular">' + (needed <= EPSILON ? "0,00" : U.formatGrade(needed)) + '</strong> para fechar com <strong class="tabular">' + U.formatGrade(calc.minAvg) + '</strong>.</span>';
      } else {
        sentenceLead = '<span>Se houver mais <strong>1 prova extra</strong> de peso</span>';
        sentenceMiddle = '<span>, preciso tirar <strong class="tabular">' + (needed <= EPSILON ? "0,00" : U.formatGrade(needed)) + '</strong> para fechar com <strong class="tabular">' + U.formatGrade(calc.minAvg) + '</strong>.</span>';
      }

      sentenceHtml =
        sentenceLead +
        '<input type="text" inputmode="decimal" id="simWeightInput" class="sim-weight-input tabular" value="' + U.escapeHtml(U.formatWeight(calc.simWeight)) + '" aria-label="Peso da próxima prova" />' +
        sentenceMiddle;
    }

    return (
      '<div class="simulator-card' + (isUrgentOptativa ? ' optativa-highlight' : '') + '" aria-label="Mini simulador">' +
        '<div class="sim-top-row">' +
          '<div class="sim-label">' + (isOptativaMode ? 'Mini Simulador • Prova Optativa' : 'Mini Simulador') + '</div>' +
          toggleHtml +
        '</div>' +
        '<div class="sim-body-row">' +
          '<div class="sim-left">' +
            '<div class="sim-icon" aria-hidden="true">' +
              '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
                '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/>' +
                '<line x1="8" y1="10" x2="8.01" y2="10"/><line x1="12" y1="10" x2="12.01" y2="10"/><line x1="16" y1="10" x2="16.01" y2="10"/>' +
                '<line x1="8" y1="14" x2="8.01" y2="14"/><line x1="12" y1="14" x2="12.01" y2="14"/><line x1="16" y1="14" x2="16.01" y2="14"/>' +
                '<line x1="8" y1="18" x2="12" y2="18"/><line x1="16" y1="18" x2="16.01" y2="18"/>' +
              '</svg>' +
            '</div>' +
            '<div>' +
              '<div class="sim-sentence">' + sentenceHtml + '</div>' +
              '<div class="sim-note">' + U.escapeHtml(extraNote) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="sim-result-box' + boxClass + '">' +
            '<div class="sim-result-caption">' + caption + '</div>' +
            '<div class="sim-result-value tabular">' + valueDisplay + '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderNewEntryCard(subject, exams, calc) {
    const type = ST.uiState.newEntryType;
    const workMode = ST.uiState.newWorkMode;
    const hasExams = exams.length > 0;

    const tabsHtml =
      '<div class="type-tabs" role="tablist" aria-label="Tipo de lançamento">' +
        '<button type="button" class="type-tab' + (type === "exam" ? " active" : "") + '" data-entry-type="exam">' +
          '<span class="type-tab-title">Nota de Prova</span>' +
          '<span class="type-tab-desc">Entra na média com peso</span>' +
        '</button>' +
        '<button type="button" class="type-tab' + (type === "optativa" ? " active" : "") + '" data-entry-type="optativa">' +
          '<span class="type-tab-title">Prova Optativa</span>' +
          '<span class="type-tab-desc">Substitui a menor nota</span>' +
        '</button>' +
        '<button type="button" class="type-tab' + (type === "extra_avg" ? " active" : "") + '" data-entry-type="extra_avg">' +
          '<span class="type-tab-title">Ponto Extra na Média</span>' +
          '<span class="type-tab-desc">Soma direto no resultado</span>' +
        '</button>' +
        '<button type="button" class="type-tab' + (type === "work" ? " active" : "") + '" data-entry-type="work">' +
          '<span class="type-tab-title">Pontos / Trabalho</span>' +
          '<span class="type-tab-desc">Soma à prova ou média</span>' +
        '</button>' +
      '</div>';

    // Special guard for Optativa when already launched or when no exams exist yet
    if (type === "optativa" && calc.hasOptativa) {
      const opt = calc.optativaEntry;
      return (
        '<div class="card">' +
          '<div class="section-head"><h3>Adicionar Nota ou Ponto</h3></div>' +
          tabsHtml +
          '<div class="info-box" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
            '<div>Esta matéria já possui uma <strong>Prova Optativa</strong> lançada (<strong>' + U.escapeHtml(opt.title) + ' — ' + U.formatGrade(opt.value) + '</strong>). Edite o lançamento existente em vez de duplicar.</div>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btnEditExistingOptativa">Editar Prova Optativa</button>' +
          '</div>' +
        '</div>'
      );
    }

    if (type === "optativa" && !hasExams) {
      return (
        '<div class="card">' +
          '<div class="section-head"><h3>Adicionar Nota ou Ponto</h3></div>' +
          tabsHtml +
          '<div class="warning-box">Cadastre pelo menos uma <strong>Nota de Prova</strong> antes de lançar a Prova Optativa — ela substitui automaticamente a menor nota de prova sem alterar o divisor.</div>' +
        '</div>'
      );
    }

    const titlePlaceholder =
      type === "exam" ? "Ex: P1, P2, P3..."
      : type === "optativa" ? "Ex: Prova Optativa, Sub..."
      : type === "extra_avg" ? "Ex: Ponto extra seminário, Participação..."
      : "Ex: Trabalho de campo, Seminário, Lista...";

    const valueLabel =
      type === "exam" ? "Nota (0 a 10)"
      : type === "optativa" ? "Nota da Optativa (0 a 10)"
      : type === "extra_avg" ? "Pontos extras"
      : (workMode === "attach_exam" ? "Pontos a somar" : "Nota do trabalho");

    let extraFieldsHtml = "";
    if (type === "exam") {
      extraFieldsHtml =
        '<div class="field col-3">' +
          '<label for="newEntryWeight">Peso</label>' +
          '<input type="text" inputmode="decimal" id="newEntryWeight" class="input tabular" value="' + U.escapeHtml(ST.uiState.draftWeight || "1") + '" required />' +
        '</div>';
    } else if (type === "optativa" && calc.lowestExam) {
      extraFieldsHtml =
        '<div class="col-12">' +
          '<div class="field-hint">Substituirá automaticamente a menor prova atual: <strong>' + U.escapeHtml(calc.lowestExam.title) + ' (' + U.formatGrade(calc.lowestExam.effective) + ')</strong> caso a nota seja maior — sem aumentar o divisor da matéria.</div>' +
        '</div>';
    } else if (type === "work") {
      const examOptionsHtml = hasExams
        ? exams.map(ex => {
            const sel = ex.id === ST.uiState.newTargetExamId ? " selected" : "";
            return '<option value="' + U.escapeHtml(ex.id) + '"' + sel + '>' + U.escapeHtml(ex.title) + ' (Nota base: ' + U.formatGrade(ex.value) + ')</option>';
          }).join("")
        : '<option value="">Nenhuma prova cadastrada</option>';

      extraFieldsHtml =
        '<div class="field col-12">' +
          '<label>Como este trabalho / pontuação deve contar?</label>' +
          '<div class="work-mode-group">' +
            '<label class="radio-card' + (workMode === "attach_exam" ? " active" : "") + (!hasExams ? " disabled" : "") + '">' +
              '<input type="radio" name="newWorkMode" value="attach_exam"' + (workMode === "attach_exam" ? " checked" : "") + (!hasExams ? " disabled" : "") + ' />' +
              '<span>Somar a uma prova específica' + (!hasExams ? ' (cadastre uma prova primeiro)' : '') + '</span>' +
            '</label>' +
            '<label class="radio-card' + (workMode === "common" ? " active" : "") + '">' +
              '<input type="radio" name="newWorkMode" value="common"' + (workMode === "common" ? " checked" : "") + ' />' +
              '<span>Entrar como nota comum na média</span>' +
            '</label>' +
          '</div>' +
        '</div>' +
        (workMode === "attach_exam"
          ? '<div class="field col-8">' +
              '<label for="newEntryTargetExam">Prova que receberá os pontos</label>' +
              '<select id="newEntryTargetExam" class="select">' + examOptionsHtml + '</select>' +
            '</div>'
          : '<div class="field col-4">' +
              '<label for="newEntryWeight">Peso na média</label>' +
              '<input type="text" inputmode="decimal" id="newEntryWeight" class="input tabular" value="' + U.escapeHtml(ST.uiState.draftWeight || "1") + '" required />' +
            '</div>');
    }

    const titleCol = type === "exam" ? "col-6" : "col-8";
    const valCol = type === "exam" ? "col-3" : "col-4";

    return (
      '<div class="card">' +
        '<div class="section-head"><h3>Adicionar Nota ou Ponto</h3></div>' +
        tabsHtml +
        '<form id="newEntryForm" novalidate>' +
          '<div class="form-grid">' +
            '<div class="field ' + titleCol + '">' +
              '<label for="newEntryTitle">Título</label>' +
              '<input type="text" id="newEntryTitle" class="input" value="' + U.escapeHtml(ST.uiState.draftTitle) + '" placeholder="' + U.escapeHtml(titlePlaceholder) + '" maxlength="80" required />' +
            '</div>' +
            '<div class="field ' + valCol + '">' +
              '<label for="newEntryValue">' + valueLabel + '</label>' +
              '<input type="text" inputmode="decimal" id="newEntryValue" class="input tabular" value="' + U.escapeHtml(ST.uiState.draftValue) + '" placeholder="Ex: 7,5" required />' +
            '</div>' +
            extraFieldsHtml +
            '<div class="col-12" style="display:flex;justify-content:flex-end;margin-top:4px;">' +
              '<button type="submit" class="btn btn-primary">' +
                '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' +
                (type === "optativa" ? "Lançar Prova Optativa" : "Adicionar Lançamento") +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div id="newEntryError" class="field-error hidden"></div>' +
        '</form>' +
      '</div>'
    );
  }

  function renderEntriesListCard(subject, calc) {
    const allEntries = subject.entries || [];
    const filter = ST.uiState.entryFilter;
    const examMap = {};
    allEntries.forEach(e => { if (e.type === "exam") examMap[e.id] = e; });

    const filtered = allEntries.filter(e => {
      if (filter === "all") return true;
      if (filter === "exam") return e.type === "exam" || e.type === "optativa";
      return e.type === filter;
    });

    const counts = {
      all: allEntries.length,
      exam: allEntries.filter(e => e.type === "exam" || e.type === "optativa").length,
      work: allEntries.filter(e => e.type === "work").length,
      extra_avg: allEntries.filter(e => e.type === "extra_avg").length
    };

    let listHtml = "";
    if (!allEntries.length) {
      listHtml = '<div class="empty-entries">Nenhum lançamento cadastrado nesta matéria ainda. Use o formulário acima para começar.</div>';
    } else if (!filtered.length) {
      listHtml = '<div class="empty-entries">Nenhum lançamento encontrado neste filtro.</div>';
    } else {
      listHtml = '<div class="entries-list">' + filtered.map(entry => {
        let rowExtraClass = "";
        let badgeClass = "exam";
        let badgeLabel = "Nota de Prova";
        let extraBadgesHtml = "";
        let metaParts = [];
        let scoreMain = U.formatGrade(entry.value);
        let scoreMainClass = "";
        let scoreSub = "";

        if (entry.type === "exam") {
          const det = calc.examDetails[entry.id];
          metaParts.push("Peso: " + U.formatWeight(entry.weight));
          if (det && det.bonus > 0) {
            scoreMain = U.formatGrade(det.effective);
            scoreSub = "Base " + U.formatGrade(det.base) + " + " + U.formatGrade(det.bonus);
            const linkedNames = det.linked.map(l => l.title).join(", ");
            metaParts.push('<span class="bonus-pill">+' + U.formatGrade(det.bonus) + ' de ' + U.escapeHtml(linkedNames) + '</span>');
          } else {
            scoreSub = "Entra na média";
          }
          if (det && det.replacedByOptativa) {
            rowExtraClass = " replaced-by-optativa";
            extraBadgesHtml = '<span class="type-badge replaced-tag">Substituída pela Optativa</span>';
            scoreSub = "Substituída (era " + U.formatGrade(det.effective) + ")";
          }
        } else if (entry.type === "optativa") {
          badgeClass = "optativa";
          badgeLabel = "Prova Optativa";
          if (calc.optativaApplied && calc.lowestExam) {
            metaParts.push("Substituiu <strong>" + U.escapeHtml(calc.lowestExam.title) + "</strong> (" + U.formatGrade(calc.lowestExam.effective) + " → " + U.formatGrade(entry.value) + ", peso " + U.formatWeight(calc.lowestExam.weight) + ")");
            metaParts.push("Não altera divisor");
            scoreMainClass = " optativa";
            scoreSub = "Substituiu " + calc.lowestExam.title;
          } else if (calc.lowestExam) {
            metaParts.push('<span style="color:var(--amber-light);">Sem efeito na média — menor prova é <strong>' + U.escapeHtml(calc.lowestExam.title) + '</strong> (' + U.formatGrade(calc.lowestExam.effective) + ')</span>');
            scoreMainClass = " optativa-unused";
            scoreSub = "Mantida nota original";
          } else {
            metaParts.push("Aguardando alguma Nota de Prova cadastrada (não altera divisor)");
            scoreMainClass = " optativa-unused";
            scoreSub = "Sem prova alvo";
          }
        } else if (entry.type === "extra_avg") {
          badgeClass = "extra_avg";
          badgeLabel = "Ponto Extra na Média";
          metaParts.push("Soma direta na média final (não altera divisor)");
          scoreMain = "+" + U.formatGrade(entry.value);
          scoreMainClass = " extra";
          scoreSub = "Extra na média";
        } else if (entry.type === "work") {
          if (entry.workMode === "attach_exam") {
            badgeClass = "work-attach";
            badgeLabel = "Trabalho • Soma à Prova";
            const target = examMap[entry.targetExamId];
            metaParts.push("Somado à prova: <strong>" + U.escapeHtml(target ? target.title : "Prova removida") + "</strong>");
            scoreMain = "+" + U.formatGrade(entry.value);
            scoreMainClass = " attach";
            scoreSub = "Na prova";
          } else {
            badgeClass = "work-common";
            badgeLabel = "Trabalho • Nota Comum";
            metaParts.push("Peso: " + U.formatWeight(entry.weight));
            metaParts.push("Entra na média ponderada");
            scoreMain = U.formatGrade(entry.value);
            scoreSub = "Nota comum";
          }
        }

        return (
          '<div class="entry-row' + rowExtraClass + '">' +
            '<div class="entry-left">' +
              '<div class="entry-top">' +
                '<span class="type-badge ' + badgeClass + '">' + badgeLabel + '</span>' +
                extraBadgesHtml +
                '<span class="entry-title">' + U.escapeHtml(entry.title) + '</span>' +
              '</div>' +
              '<div class="entry-meta">' + metaParts.join('<span>•</span>') + '</div>' +
            '</div>' +
            '<div class="entry-right">' +
              '<div class="entry-score">' +
                '<div class="entry-score-main tabular' + scoreMainClass + '">' + scoreMain + '</div>' +
                '<div class="entry-score-sub tabular">' + U.escapeHtml(scoreSub) + '</div>' +
              '</div>' +
              '<div class="entry-actions">' +
                '<button type="button" class="btn btn-secondary btn-icon" data-edit-entry="' + U.escapeHtml(entry.id) + '" title="Editar lançamento" aria-label="Editar ' + U.escapeHtml(entry.title) + '">' +
                  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
                '</button>' +
                '<button type="button" class="btn btn-danger btn-icon" data-delete-entry="' + U.escapeHtml(entry.id) + '" title="Remover lançamento" aria-label="Remover ' + U.escapeHtml(entry.title) + '">' +
                  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>' +
                '</button>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join("") + '</div>';
    }

    return (
      '<div class="card">' +
        '<div class="section-head">' +
          '<h3>Lançamentos (' + allEntries.length + ')</h3>' +
          '<div class="filter-pills" role="tablist" aria-label="Filtrar lançamentos">' +
            '<button type="button" class="filter-pill' + (filter === "all" ? " active" : "") + '" data-filter="all">Todos (' + counts.all + ')</button>' +
            '<button type="button" class="filter-pill' + (filter === "exam" ? " active" : "") + '" data-filter="exam">Provas (' + counts.exam + ')</button>' +
            '<button type="button" class="filter-pill' + (filter === "work" ? " active" : "") + '" data-filter="work">Trabalhos (' + counts.work + ')</button>' +
            '<button type="button" class="filter-pill' + (filter === "extra_avg" ? " active" : "") + '" data-filter="extra_avg">Extras (' + counts.extra_avg + ')</button>' +
          '</div>' +
        '</div>' +
        listHtml +
      '</div>'
    );
  }

  function handleAddEntry(subject) {
    const titleInput = document.getElementById("newEntryTitle");
    const valueInput = document.getElementById("newEntryValue");
    const weightInput = document.getElementById("newEntryWeight");
    const targetSelect = document.getElementById("newEntryTargetExam");
    const errEl = document.getElementById("newEntryError");

    const type = ST.uiState.newEntryType;
    const rawTitle = titleInput ? titleInput.value.trim() : "";
    const title = rawTitle || (type === "optativa" ? "Prova Optativa" : "");
    if (valueInput) valueInput.value = U.autoFormatGradeString(valueInput.value);
    const value = U.parseDecimal(valueInput ? valueInput.value : "");

    function setErr(msg) {
      errEl.textContent = msg;
      errEl.classList.remove("hidden");
    }

    if (!title) return setErr("Informe um título para o lançamento (ex: P1, Trabalho...).");
    if (!Number.isFinite(value) || value < 0 || value > 10) return setErr("Informe um valor numérico válido entre 0 e 10,0.");

    if (type === "optativa") {
      if (subject.entries.some(e => e.type === "optativa")) {
        return setErr("Esta matéria já possui uma Prova Optativa. Edite o lançamento existente.");
      }
      if (!subject.entries.some(e => e.type === "exam")) {
        return setErr("Cadastre pelo menos uma Nota de Prova antes de lançar a Prova Optativa.");
      }
    }

    const entry = { id: U.generateId("ent"), type, title, value };

    if (type === "exam") {
      const weight = U.parseDecimal(weightInput ? weightInput.value : "1");
      if (!Number.isFinite(weight) || weight <= 0) return setErr("Informe um peso válido maior que 0.");
      entry.weight = weight;
    } else if (type === "work") {
      entry.workMode = ST.uiState.newWorkMode;
      if (entry.workMode === "attach_exam") {
        const targetId = targetSelect ? targetSelect.value : "";
        if (!targetId || !subject.entries.some(e => e.id === targetId && e.type === "exam")) {
          return setErr("Selecione uma prova válida para receber estes pontos.");
        }
        entry.targetExamId = targetId;
        entry.weight = 1;
      } else {
        const weight = U.parseDecimal(weightInput ? weightInput.value : "1");
        if (!Number.isFinite(weight) || weight <= 0) return setErr("Informe um peso válido maior que 0.");
        entry.weight = weight;
        entry.targetExamId = "";
      }
    }

    subject.entries.push(entry);
    ST.clearNewEntryDraft();
    if (entry.type === "exam") ST.uiState.newTargetExamId = entry.id;
    Storage.saveState();

    const postCalc = Calc.calculateGrades(subject);
    window.PortalApp.renderAll();

    if (type === "optativa" && postCalc.optativaUnused && postCalc.lowestExam) {
      U.showToast("Optativa salva, mas não superou a menor prova (" + postCalc.lowestExam.title + " — " + U.formatGrade(postCalc.lowestExam.effective) + "). Média mantida.", "info");
    } else if (type === "optativa" && postCalc.optativaApplied && postCalc.lowestExam) {
      U.showToast('Optativa aplicada! Substituiu "' + postCalc.lowestExam.title + '" na média.', "success");
    } else {
      U.showToast('"' + title + '" adicionado!', "success");
    }

    const freshTitle = document.getElementById("newEntryTitle");
    if (freshTitle) freshTitle.focus();
  }

  function openEditEntryModal(subject, entry) {
    editingEntryContext = {
      subjectId: subject.id,
      entryId: entry.id,
      type: entry.type,
      workMode: entry.workMode || "common",
      targetExamId: entry.targetExamId || ""
    };
    document.getElementById("editEntryModalBody").innerHTML = "";
    renderEditEntryModalBody(subject, entry);
    U.openModal("editEntryModalBackdrop");
    U.focusIfDesktop("editEntryTitle");
  }

  function renderEditEntryModalBody(subject, originalEntry) {
    const body = document.getElementById("editEntryModalBody");
    const ctx = editingEntryContext;
    const otherExams = subject.entries.filter(e => e.type === "exam" && e.id !== ctx.entryId);
    const hasOtherOptativa = subject.entries.some(e => e.type === "optativa" && e.id !== ctx.entryId);
    const linkedToThisExam = subject.entries.filter(
      e => e.type === "work" && e.workMode === "attach_exam" && e.targetExamId === ctx.entryId
    );

    const currentTitle = document.getElementById("editEntryTitle")?.value ?? originalEntry.title;
    const currentValue = document.getElementById("editEntryValue")?.value ?? U.formatGrade(originalEntry.value);
    const currentWeight = document.getElementById("editEntryWeight")?.value ?? U.formatWeight(originalEntry.weight || 1);

    if (ctx.type === "work" && ctx.workMode === "attach_exam" && !otherExams.length) {
      ctx.workMode = "common";
      ctx.targetExamId = "";
    } else if (ctx.type === "work" && ctx.workMode === "attach_exam" && !otherExams.some(e => e.id === ctx.targetExamId)) {
      ctx.targetExamId = otherExams[0].id;
    }

    let extraFields = "";
    if (ctx.type === "exam") {
      extraFields =
        '<div class="field">' +
          '<label for="editEntryWeight">Peso</label>' +
          '<input type="text" inputmode="decimal" id="editEntryWeight" class="input tabular" value="' + U.escapeHtml(currentWeight) + '" required />' +
        '</div>';
    } else if (ctx.type === "optativa") {
      extraFields =
        '<div class="info-box">Substitui automaticamente a prova com menor nota efetiva da matéria (apenas se esta nota for maior), sem alterar o divisor.</div>';
    } else if (ctx.type === "work") {
      const hasOtherExams = otherExams.length > 0;
      const opts = hasOtherExams
        ? otherExams.map(ex =>
            '<option value="' + U.escapeHtml(ex.id) + '"' + (ex.id === ctx.targetExamId ? " selected" : "") + '>' +
              U.escapeHtml(ex.title) + ' (Nota base: ' + U.formatGrade(ex.value) + ')' +
            '</option>'
          ).join("")
        : '<option value="">Nenhuma prova disponível</option>';

      extraFields =
        '<div class="field">' +
          '<label>Modo do trabalho avulso</label>' +
          '<div class="work-mode-group">' +
            '<label class="radio-card' + (ctx.workMode === "attach_exam" ? " active" : "") + (!hasOtherExams ? " disabled" : "") + '">' +
              '<input type="radio" name="editWorkMode" value="attach_exam"' + (ctx.workMode === "attach_exam" ? " checked" : "") + (!hasOtherExams ? " disabled" : "") + ' />' +
              '<span>Somar a uma prova</span>' +
            '</label>' +
            '<label class="radio-card' + (ctx.workMode === "common" ? " active" : "") + '">' +
              '<input type="radio" name="editWorkMode" value="common"' + (ctx.workMode === "common" ? " checked" : "") + ' />' +
              '<span>Nota comum na média</span>' +
            '</label>' +
          '</div>' +
        '</div>' +
        (ctx.workMode === "attach_exam"
          ? '<div class="field">' +
              '<label for="editEntryTargetExam">Prova alvo</label>' +
              '<select id="editEntryTargetExam" class="select">' + opts + '</select>' +
            '</div>'
          : '<div class="field">' +
              '<label for="editEntryWeight">Peso na média</label>' +
              '<input type="text" inputmode="decimal" id="editEntryWeight" class="input tabular" value="' + U.escapeHtml(currentWeight) + '" required />' +
            '</div>');
    }

    const unlinkWarning = (originalEntry.type === "exam" && ctx.type !== "exam" && linkedToThisExam.length > 0)
      ? '<div class="warning-box">Esta prova possui <strong>' + linkedToThisExam.length + (linkedToThisExam.length === 1 ? ' trabalho vinculado' : ' trabalhos vinculados') + '</strong>. Ao alterar o tipo, eles serão convertidos em notas comuns na média (peso 1).</div>'
      : '';

    const optativaBlockedByNoExams = otherExams.length === 0;
    const disableOptativaOption = hasOtherOptativa || (optativaBlockedByNoExams && ctx.type !== "optativa");
    const optativaDisabledReason = hasOtherOptativa
      ? ' — já cadastrada'
      : (optativaBlockedByNoExams ? ' — exige outra prova' : '');

    body.innerHTML =
      '<div class="field">' +
        '<label for="editEntryType">Tipo de lançamento</label>' +
        '<select id="editEntryType" class="select">' +
          '<option value="exam"' + (ctx.type === "exam" ? " selected" : "") + '>Nota de Prova (com peso)</option>' +
          '<option value="optativa"' + (ctx.type === "optativa" ? " selected" : "") + (disableOptativaOption ? " disabled" : "") + '>Prova Optativa (substitui menor nota)' + optativaDisabledReason + '</option>' +
          '<option value="extra_avg"' + (ctx.type === "extra_avg" ? " selected" : "") + '>Ponto Extra na Média (soma direta)</option>' +
          '<option value="work"' + (ctx.type === "work" ? " selected" : "") + '>Pontos / Trabalho Avulso</option>' +
        '</select>' +
      '</div>' +
      '<div class="field">' +
        '<label for="editEntryTitle">Título</label>' +
        '<input type="text" id="editEntryTitle" class="input" value="' + U.escapeHtml(currentTitle) + '" maxlength="80" required />' +
      '</div>' +
      '<div class="field">' +
        '<label for="editEntryValue">Valor numérico</label>' +
        '<input type="text" inputmode="decimal" id="editEntryValue" class="input tabular" value="' + U.escapeHtml(currentValue) + '" required />' +
      '</div>' +
      extraFields +
      unlinkWarning +
      '<div id="editEntryError" class="field-error hidden"></div>';

    U.bindAutoGradeInput(document.getElementById("editEntryValue"));

    document.getElementById("editEntryType").addEventListener("change", (ev) => {
      ctx.type = ev.target.value;
      if (ctx.type === "work") {
        ctx.workMode = otherExams.length ? "attach_exam" : "common";
        ctx.targetExamId = otherExams.length ? otherExams[0].id : "";
      }
      renderEditEntryModalBody(subject, originalEntry);
    });

    body.querySelectorAll('input[name="editWorkMode"]').forEach(r => {
      r.addEventListener("change", () => {
        ctx.workMode = r.value;
        renderEditEntryModalBody(subject, originalEntry);
      });
    });

    const editTarget = document.getElementById("editEntryTargetExam");
    if (editTarget) {
      editTarget.addEventListener("change", () => { ctx.targetExamId = editTarget.value; });
    }
  }

  function confirmDeleteEntry(subject, entry) {
    const linkedWorks = entry.type === "exam"
      ? subject.entries.filter(w => w.type === "work" && w.workMode === "attach_exam" && w.targetExamId === entry.id)
      : [];

    U.openConfirmModal({
      title: "Remover lançamento",
      bodyHtml:
        '<p style="margin:0;">Deseja remover <strong>' + U.escapeHtml(entry.title) + '</strong>?</p>' +
        (linkedWorks.length > 0
          ? '<div class="warning-box">Esta prova possui <strong>' + linkedWorks.length + (linkedWorks.length === 1 ? ' trabalho vinculado' : ' trabalhos vinculados') + '</strong> (' + linkedWorks.map(w => U.escapeHtml(w.title)).join(", ") + '). Ao excluir a prova, eles serão convertidos automaticamente em <strong>nota comum na média</strong> (peso 1).</div>'
          : ''),
      buttons: [
        { label: "Cancelar", className: "btn btn-secondary" },
        {
          label: "Remover",
          className: "btn btn-danger-solid",
          onClick: () => {
            subject.entries = subject.entries.filter(item => item.id !== entry.id);
            if (linkedWorks.length > 0) {
              subject.entries.forEach(item => {
                if (item.type === "work" && item.workMode === "attach_exam" && item.targetExamId === entry.id) {
                  item.workMode = "common";
                  item.targetExamId = "";
                  item.weight = 1;
                }
              });
            }
            Storage.saveState();
            window.PortalApp.renderAll();
            U.showToast(
              linkedWorks.length > 0
                ? "Prova removida e " + linkedWorks.length + " trabalho(s) convertido(s) para nota comum."
                : '"' + entry.title + '" removido.',
              "info"
            );
          }
        }
      ]
    });
  }

  function initStaticModalListeners() {
    U.setModalCloseHook("editEntryModalBackdrop", () => {
      editingEntryContext = null;
    });

    document.getElementById("editEntryForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!editingEntryContext) return;
      const subject = Storage.getActiveSubjects().find(s => s.id === editingEntryContext.subjectId);
      if (!subject) return;
      const entry = subject.entries.find(item => item.id === editingEntryContext.entryId);
      if (!entry) return;

      const errEl = document.getElementById("editEntryError");
      function setErr(msg) {
        errEl.textContent = msg;
        errEl.classList.remove("hidden");
      }

      const title = document.getElementById("editEntryTitle").value.trim();
      const editValInput = document.getElementById("editEntryValue");
      editValInput.value = U.autoFormatGradeString(editValInput.value);
      const value = U.parseDecimal(editValInput.value);
      const type = editingEntryContext.type;

      if (!title) return setErr("Informe o título do lançamento.");
      if (!Number.isFinite(value) || value < 0 || value > 10) return setErr("Informe um valor numérico válido entre 0 e 10,0.");

      if (type === "optativa" && subject.entries.some(x => x.type === "optativa" && x.id !== entry.id)) {
        return setErr("Esta matéria já possui uma Prova Optativa. Remova ou edite a existente.");
      }
      if (type === "optativa" && entry.type !== "optativa" && !subject.entries.some(x => x.type === "exam" && x.id !== entry.id)) {
        return setErr("A Prova Optativa exige pelo menos uma outra Nota de Prova cadastrada.");
      }

      const updated = { id: entry.id, type, title, value };

      if (type === "exam") {
        const weight = U.parseDecimal(document.getElementById("editEntryWeight").value);
        if (!Number.isFinite(weight) || weight <= 0) return setErr("Informe um peso válido maior que 0.");
        updated.weight = weight;
      } else if (type === "work") {
        updated.workMode = editingEntryContext.workMode;
        if (updated.workMode === "attach_exam") {
          const targetId = document.getElementById("editEntryTargetExam").value;
          if (!targetId || !subject.entries.some(x => x.id === targetId && x.type === "exam" && x.id !== entry.id)) {
            return setErr("Selecione uma prova válida.");
          }
          updated.targetExamId = targetId;
          updated.weight = 1;
        } else {
          const weight = U.parseDecimal(document.getElementById("editEntryWeight").value);
          if (!Number.isFinite(weight) || weight <= 0) return setErr("Informe um peso válido maior que 0.");
          updated.weight = weight;
          updated.targetExamId = "";
        }
      }

      let convertedCount = 0;
      if (entry.type === "exam" && type !== "exam") {
        subject.entries.forEach(item => {
          if (item.type === "work" && item.workMode === "attach_exam" && item.targetExamId === entry.id) {
            item.workMode = "common";
            item.targetExamId = "";
            item.weight = 1;
            convertedCount++;
          }
        });
      }

      const idx = subject.entries.findIndex(item => item.id === entry.id);
      subject.entries[idx] = updated;
      editingEntryContext = null;
      Storage.saveState();
      U.closeModal("editEntryModalBackdrop");
      window.PortalApp.renderAll();
      U.showToast(
        convertedCount > 0
          ? "Lançamento salvo. " + convertedCount + " trabalho(s) vinculado(s) convertidos em nota comum."
          : "Lançamento atualizado!",
        "success"
      );
    });
  }

  function bindCrGoalSimulatorEvents() {
    const targetInput = document.getElementById("crGoalTargetInput");
    const hoursInput = document.getElementById("crGoalHoursInput");
    const resultBox = document.getElementById("crGoalResultBox");
    if (!targetInput || !hoursInput || !resultBox) return;

    function refreshResultOnly() {
      const evo = lastCrEvolution || Calc.calculateCREvolution(ST.state.semesters, ST.state.activeSemesterId, null);
      resultBox.innerHTML = renderCrGoalResultInnerHtml(evo);
      document.querySelectorAll("[data-cr-target-preset]").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-cr-target-preset") === ST.uiState.crGoalTarget);
      });
      document.querySelectorAll("[data-cr-hours-preset]").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-cr-hours-preset") === String(ST.uiState.crGoalHours));
      });
    }

    targetInput.addEventListener("input", () => {
      ST.uiState.crGoalTarget = targetInput.value;
      refreshResultOnly();
    });

    hoursInput.addEventListener("input", () => {
      ST.uiState.crGoalHours = hoursInput.value;
      refreshResultOnly();
    });

    document.querySelectorAll("[data-cr-target-preset]").forEach(btn => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-cr-target-preset") || "7,0";
        ST.uiState.crGoalTarget = val;
        targetInput.value = val;
        refreshResultOnly();
      });
    });

    document.querySelectorAll("[data-cr-hours-preset]").forEach(btn => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-cr-hours-preset") || "300";
        ST.uiState.crGoalHours = val;
        hoursInput.value = val;
        refreshResultOnly();
      });
    });
  }

  function bindEvents() {
    const btnEmptyCreateSem = document.getElementById("btnGradesCreateSemester");
    if (btnEmptyCreateSem) btnEmptyCreateSem.addEventListener("click", () => window.PortalApp.TabSemesters.openSemesterModal(null));

    const btnEmptyCreate = document.getElementById("btnGradesCreateSubject");
    if (btnEmptyCreate) btnEmptyCreate.addEventListener("click", () => window.PortalApp.TabSemesters.openSubjectModal(null));

    const btnEmptyLegacy = document.getElementById("btnGradesImportLegacy");
    if (btnEmptyLegacy) btnEmptyLegacy.addEventListener("click", () => window.PortalApp.openLegacyImportDialog());

    bindCrGoalSimulatorEvents();

    const activeSubject = getSelectedSubject();
    if (!activeSubject) return;

    document.querySelectorAll("[data-select-grade-subject]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-select-grade-subject");
        if (id && id !== ST.state.selectedGradeSubjectId) {
          ST.state.selectedGradeSubjectId = id;
          ST.uiState.entryFilter = "all";
          ST.clearNewEntryDraft();
          Storage.saveLocalUiPreferences();
          window.PortalApp.renderActiveTab();
        }
      });
    });

    const btnSidebarNew = document.getElementById("btnGradesSidebarNew");
    if (btnSidebarNew) btnSidebarNew.addEventListener("click", () => window.PortalApp.TabSemesters.openSubjectModal(null));

    const btnEditSub = document.getElementById("btnGradesEditSubject");
    if (btnEditSub) btnEditSub.addEventListener("click", () => window.PortalApp.TabSemesters.openSubjectModal(activeSubject));

    const btnDeleteSub = document.getElementById("btnGradesDeleteSubject");
    if (btnDeleteSub) btnDeleteSub.addEventListener("click", () => window.PortalApp.TabSemesters.confirmDeleteSubject(activeSubject));

    const btnDecDivisor = document.getElementById("btnDecDivisor");
    if (btnDecDivisor) {
      btnDecDivisor.addEventListener("click", () => {
        const cur = Math.max(1, Math.round(activeSubject.totalEvaluations || 2));
        if (cur > 1) {
          ST.captureNewEntryDraft();
          activeSubject.totalEvaluations = cur - 1;
          Storage.saveState();
          window.PortalApp.renderAll();
        }
      });
    }

    const btnIncDivisor = document.getElementById("btnIncDivisor");
    if (btnIncDivisor) {
      btnIncDivisor.addEventListener("click", () => {
        const cur = Math.max(1, Math.round(activeSubject.totalEvaluations || 2));
        if (cur < 30) {
          ST.captureNewEntryDraft();
          activeSubject.totalEvaluations = cur + 1;
          Storage.saveState();
          window.PortalApp.renderAll();
        }
      });
    }

    // Simulator mode toggle
    document.querySelectorAll("[data-sim-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.captureNewEntryDraft();
        ST.uiState.simModes[activeSubject.id] = btn.getAttribute("data-sim-mode") || "auto";
        window.PortalApp.renderActiveTab();
      });
    });

    const simInput = document.getElementById("simWeightInput");
    if (simInput) {
      simInput.addEventListener("change", () => {
        const val = U.parseDecimal(simInput.value);
        ST.uiState.simWeights[activeSubject.id] = (Number.isFinite(val) && val > 0) ? val : 1;
        window.PortalApp.renderActiveTab();
      });
      simInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); simInput.blur(); }
      });
    }

    document.querySelectorAll("[data-entry-type]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.captureNewEntryDraft();
        const nextType = btn.getAttribute("data-entry-type");
        ST.uiState.newEntryType = nextType;
        if (nextType === "work") {
          const exams = activeSubject.entries.filter(e => e.type === "exam");
          if (exams.length && !ST.uiState.newTargetExamId) ST.uiState.newTargetExamId = exams[0].id;
          if (!exams.length) ST.uiState.newWorkMode = "common";
        }
        window.PortalApp.renderActiveTab();
      });
    });

    const btnEditExistingOpt = document.getElementById("btnEditExistingOptativa");
    if (btnEditExistingOpt) {
      btnEditExistingOpt.addEventListener("click", () => {
        const opt = activeSubject.entries.find(e => e.type === "optativa");
        if (opt) openEditEntryModal(activeSubject, opt);
      });
    }

    document.querySelectorAll('input[name="newWorkMode"]').forEach(radio => {
      radio.addEventListener("change", () => {
        ST.captureNewEntryDraft();
        ST.uiState.newWorkMode = radio.value;
        window.PortalApp.renderActiveTab();
      });
    });

    const targetExamSelect = document.getElementById("newEntryTargetExam");
    if (targetExamSelect) {
      targetExamSelect.addEventListener("change", () => { ST.uiState.newTargetExamId = targetExamSelect.value; });
    }

    U.bindAutoGradeInput(document.getElementById("newEntryValue"));

    const newEntryForm = document.getElementById("newEntryForm");
    if (newEntryForm) {
      newEntryForm.addEventListener("submit", (e) => {
        e.preventDefault();
        handleAddEntry(activeSubject);
      });
    }

    document.querySelectorAll("[data-filter]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.captureNewEntryDraft();
        ST.uiState.entryFilter = btn.getAttribute("data-filter") || "all";
        window.PortalApp.renderActiveTab();
      });
    });

    document.querySelectorAll("[data-edit-entry]").forEach(btn => {
      btn.addEventListener("click", () => {
        const entryId = btn.getAttribute("data-edit-entry");
        const entry = activeSubject.entries.find(item => item.id === entryId);
        if (entry) openEditEntryModal(activeSubject, entry);
      });
    });

    document.querySelectorAll("[data-delete-entry]").forEach(btn => {
      btn.addEventListener("click", () => {
        const entryId = btn.getAttribute("data-delete-entry");
        const entry = activeSubject.entries.find(item => item.id === entryId);
        if (entry) confirmDeleteEntry(activeSubject, entry);
      });
    });
  }

  window.PortalApp.TabGrades = {
    render,
    bindEvents,
    initStaticModalListeners
  };
})();
