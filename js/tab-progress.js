(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};
  const U = window.PortalApp.Utils;
  const ST = window.PortalApp.State;
  const Storage = window.PortalApp.Storage;
  const Calc = window.PortalApp.Calc;
  const Catalog = window.PortalApp.SubjectCatalog;

  let lastReport = null;

  function formatHours(num) {
    const val = Number(num) || 0;
    if (Math.abs(val - Math.round(val)) < 1e-6) {
      return Math.round(val) + "h";
    }
    return val.toFixed(1).replace(".", ",") + "h";
  }

  function formatHoursInput(num) {
    const val = Number(num) || 0;
    if (Math.abs(val - Math.round(val)) < 1e-6) {
      return String(Math.round(val));
    }
    return String(val).replace(".", ",");
  }

  function formatPercent(num) {
    const safe = Number.isFinite(num) ? Math.max(0, Math.min(100, num)) : 0;
    if (safe === 0 || safe === 100) return Math.round(safe) + "%";
    return safe.toFixed(1).replace(".", ",") + "%";
  }

  function ensureCourseProgressState() {
    if (!ST.state.courseProgress || typeof ST.state.courseProgress !== "object") {
      ST.state.courseProgress = Storage.createDefaultCourseProgressState();
    }
    return ST.state.courseProgress;
  }

  function getProgressReport(renderCtx) {
    if (renderCtx && renderCtx.courseProgress) {
      return renderCtx.courseProgress;
    }
    const activeSem = (renderCtx && renderCtx.activeSem !== undefined)
      ? renderCtx.activeSem
      : Storage.getActiveSemester();
    const activeSummary = renderCtx && renderCtx.summary ? renderCtx.summary : null;
    const catalogItems = Catalog && Array.isArray(Catalog.items) ? Catalog.items : [];
    return Calc.calculateCourseProgress(
      ST.state.semesters,
      activeSem ? activeSem.id : ST.state.activeSemesterId,
      catalogItems,
      ensureCourseProgressState(),
      activeSummary
    );
  }

  function getStatusMeta(entry) {
    if (entry.status === "approved") {
      return {
        label: entry.isManualCompleted && !entry.approvedRecord ? "Concluída (Manual)" : "Aprovada",
        shortLabel: "Aprovada",
        cls: "approved"
      };
    }
    if (entry.status === "in_progress") {
      return { label: "Cursando", shortLabel: "Cursando", cls: "in_progress" };
    }
    if (entry.status === "available") {
      return { label: "Disponível", shortLabel: "Disponível", cls: "available" };
    }
    return { label: "Bloqueada", shortLabel: "Bloqueada", cls: "blocked" };
  }

  function getCategoryBadgeMeta(entry) {
    if (entry.typeKey === "mandatory") {
      return { label: "Obrigatória", cls: "cat-obrigatoria" };
    }
    if (entry.typeKey === "extension") {
      return { label: "Extensão", cls: "cat-extensao" };
    }
    return { label: "Optativa", cls: "cat-optativa" };
  }

  function matchesFilters(entry) {
    const statusFilter = ST.uiState.progressFilterStatus || "all";
    const typeFilter = ST.uiState.progressFilterType || "all";
    const rawSearch = String(ST.uiState.progressSearch || "").trim();

    if (statusFilter !== "all" && entry.status !== statusFilter) {
      return false;
    }
    if (typeFilter !== "all" && entry.typeKey !== typeFilter) {
      return false;
    }
    if (rawSearch) {
      const normQ = Catalog ? Catalog.normalizeText(rawSearch) : rawSearch.toLowerCase();
      const compactQ = normQ.replace(/\s+/g, "");
      const normCode = (Catalog ? Catalog.normalizeText(entry.code) : entry.code.toLowerCase()).replace(/\s+/g, "");
      const normName = Catalog ? Catalog.normalizeText(entry.name) : entry.name.toLowerCase();

      if (normCode.indexOf(compactQ) === -1 && normName.indexOf(normQ) === -1) {
        const tokens = normQ.split(" ").filter(Boolean);
        if (tokens.length <= 1) return false;
        const combined = normCode + " " + normName;
        for (let i = 0; i < tokens.length; i++) {
          if (combined.indexOf(tokens[i]) === -1) return false;
        }
      }
    }
    return true;
  }

  function renderTargetsEditor(cp, hours) {
    if (!ST.uiState.progressEditingTargets) return "";
    return (
      '<section class="card progress-targets-card" aria-label="Ajustar metas de carga horária">' +
        '<div class="progress-targets-head">' +
          '<div>' +
            '<h3>Ajustar Metas de Carga Horária</h3>' +
            '<p>Obrigatórias (' + formatHours(hours.mandatoryTarget) + ') vêm automaticamente do catálogo de Zootecnia. Ajuste abaixo as metas de optativas, complementares e extensão se sua matriz tiver exigência diferente.</p>' +
          '</div>' +
          '<button type="button" class="btn btn-ghost btn-xs" id="btnCloseTargetsEditor">Fechar</button>' +
        '</div>' +
        '<form id="progressTargetsForm" class="progress-targets-form" novalidate>' +
          '<div class="form-grid">' +
            '<div class="field col-4">' +
              '<label for="targetElectiveInput">Meta Optativas (horas)</label>' +
              '<input type="number" id="targetElectiveInput" class="input tabular" min="0" max="5000" step="10" value="' + U.escapeHtml(formatHoursInput(cp.electiveTargetHours)) + '" />' +
            '</div>' +
            '<div class="field col-4">' +
              '<label for="targetComplementaryInput">Meta Ativ. Complementares (horas)</label>' +
              '<input type="number" id="targetComplementaryInput" class="input tabular" min="0" max="5000" step="10" value="' + U.escapeHtml(formatHoursInput(cp.complementaryTargetHours)) + '" />' +
            '</div>' +
            '<div class="field col-4">' +
              '<label for="targetExtensionInput">Meta Extensão (horas)</label>' +
              '<input type="number" id="targetExtensionInput" class="input tabular" min="0" max="5000" step="10" value="' + U.escapeHtml(formatHoursInput(cp.extensionTargetHours)) + '" />' +
            '</div>' +
          '</div>' +
          '<div class="progress-targets-actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="btnResetTargetsDefault">Restaurar padrão UFRRJ (3910h)</button>' +
            '<div class="progress-targets-actions-right">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="btnCancelTargetsEditor">Cancelar</button>' +
              '<button type="submit" class="btn btn-primary btn-sm">Salvar Metas</button>' +
            '</div>' +
          '</div>' +
        '</form>' +
      '</section>'
    );
  }

  function renderKpiSection(report, cp) {
    const h = report.hours;
    const c = report.counts;
    const activeStatus = ST.uiState.progressFilterStatus || "all";

    const overallFillCls = h.overallPercent >= 100 - U.EPSILON ? "approved" : "accent";
    const mandatoryFillCls = h.mandatoryPercent >= 100 - U.EPSILON ? "approved" : "accent";
    const electiveFillCls = h.electivePercent >= 100 - U.EPSILON ? "approved" : "accent";
    const extraFillCls = h.extraActivitiesPercent >= 100 - U.EPSILON ? "approved" : "accent";

    const remainingTotalHours = Math.max(0, Math.round((h.totalTarget - h.totalEffectiveCompleted) * 10) / 10);

    return (
      '<section class="progress-kpi-grid" aria-label="Indicadores de integralização curricular">' +
        // Left: Overall progress + quick counters
        '<div class="card progress-hero-card">' +
          '<div class="progress-hero-top">' +
            '<div>' +
              '<span class="kpi-label">Integralização Geral do Curso</span>' +
              '<div class="progress-hero-main tabular">' +
                '<span class="progress-hero-pct' + (h.overallPercent >= 100 - U.EPSILON ? ' completed' : '') + '">' + formatPercent(h.overallPercent) + '</span>' +
                '<span class="progress-hero-hours"><strong>' + formatHours(h.totalEffectiveCompleted) + '</strong> / ' + formatHours(h.totalTarget) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="progress-hero-meta tabular">' +
              (h.totalInProgress > 0
                ? '<span class="progress-mini-tag in_progress">+' + formatHours(h.totalInProgress) + ' cursando</span>'
                : '') +
              '<span class="progress-mini-tag neutral">Faltam ' + formatHours(remainingTotalHours) + '</span>' +
            '</div>' +
          '</div>' +

          '<div class="progress-wrap progress-wrap-lg">' +
            '<div class="progress-fill ' + overallFillCls + '" style="width:' + h.overallPercent.toFixed(1) + '%;"></div>' +
          '</div>' +

          '<div class="progress-counters-grid">' +
            '<button type="button" class="progress-counter-box status-approved' + (activeStatus === "approved" ? ' is-selected' : '') + '" data-quick-status="approved" title="Filtrar disciplinas aprovadas">' +
              '<span class="counter-val tabular">' + c.approved + '</span>' +
              '<span class="counter-lbl">Aprovadas</span>' +
              '<span class="counter-sub tabular">' + report.mandatoryCounts.approved + '/' + report.mandatoryCounts.total + ' obrig.</span>' +
            '</button>' +
            '<button type="button" class="progress-counter-box status-in_progress' + (activeStatus === "in_progress" ? ' is-selected' : '') + '" data-quick-status="in_progress" title="Filtrar disciplinas em curso">' +
              '<span class="counter-val tabular">' + c.in_progress + '</span>' +
              '<span class="counter-lbl">Cursando</span>' +
              '<span class="counter-sub tabular">' + formatHours(h.totalInProgress) + ' em andamento</span>' +
            '</button>' +
            '<button type="button" class="progress-counter-box status-available' + (activeStatus === "available" ? ' is-selected' : '') + '" data-quick-status="available" title="Filtrar disciplinas disponíveis para puxar">' +
              '<span class="counter-val tabular">' + c.available + '</span>' +
              '<span class="counter-lbl">Disponíveis</span>' +
              '<span class="counter-sub tabular">' + report.mandatoryCounts.available + ' obrig. livres</span>' +
            '</button>' +
            '<button type="button" class="progress-counter-box status-blocked' + (activeStatus === "blocked" ? ' is-selected' : '') + '" data-quick-status="blocked" title="Filtrar disciplinas bloqueadas por pré-requisito">' +
              '<span class="counter-val tabular">' + c.blocked + '</span>' +
              '<span class="counter-lbl">Bloqueadas</span>' +
              '<span class="counter-sub tabular">Pré-req. pendentes</span>' +
            '</button>' +
          '</div>' +
        '</div>' +

        // Right: Category breakdown + editable Complementary / Extension block
        '<div class="card progress-breakdown-card">' +
          '<div class="progress-breakdown-item">' +
            '<div class="progress-breakdown-head">' +
              '<span class="progress-breakdown-title">Obrigatórias</span>' +
              '<span class="progress-breakdown-val tabular"><strong>' + formatHours(h.mandatoryCompleted) + '</strong> / ' + formatHours(h.mandatoryTarget) + ' <span class="pct">(' + Math.round(h.mandatoryPercent) + '%)</span></span>' +
            '</div>' +
            '<div class="progress-wrap thin">' +
              '<div class="progress-fill ' + mandatoryFillCls + '" style="width:' + h.mandatoryPercent.toFixed(1) + '%;"></div>' +
            '</div>' +
            '<div class="progress-breakdown-sub tabular">' +
              '<span>' + report.mandatoryCounts.approved + ' de ' + report.mandatoryCounts.total + ' disciplinas concluídas</span>' +
              (h.mandatoryInProgress > 0 ? '<span>• +' + formatHours(h.mandatoryInProgress) + ' cursando</span>' : '') +
            '</div>' +
          '</div>' +

          '<div class="progress-breakdown-item">' +
            '<div class="progress-breakdown-head">' +
              '<span class="progress-breakdown-title">Optativas</span>' +
              '<span class="progress-breakdown-val tabular"><strong>' + formatHours(h.electiveCompleted) + '</strong> / ' + formatHours(h.electiveTarget) + ' <span class="pct">(' + Math.round(h.electivePercent) + '%)</span></span>' +
            '</div>' +
            '<div class="progress-wrap thin">' +
              '<div class="progress-fill ' + electiveFillCls + '" style="width:' + h.electivePercent.toFixed(1) + '%;"></div>' +
            '</div>' +
            '<div class="progress-breakdown-sub tabular">' +
              '<span>' + report.electiveCounts.approved + ' disciplina(s) optativa(s) aprovada(s)</span>' +
              (h.electiveInProgress > 0 ? '<span>• +' + formatHours(h.electiveInProgress) + ' cursando</span>' : '') +
            '</div>' +
          '</div>' +

          '<div class="progress-breakdown-item progress-extra-block">' +
            '<div class="progress-breakdown-head">' +
              '<span class="progress-breakdown-title">Atividades Complementares / Extensão</span>' +
              '<span class="progress-breakdown-val tabular"><strong>' + formatHours(h.extraActivitiesRawCompleted) + '</strong> / ' + formatHours(h.extraActivitiesTarget) + ' <span class="pct">(' + Math.round(h.extraActivitiesPercent) + '%)</span></span>' +
            '</div>' +
            '<div class="progress-wrap thin">' +
              '<div class="progress-fill ' + extraFillCls + '" style="width:' + h.extraActivitiesPercent.toFixed(1) + '%;"></div>' +
            '</div>' +
            '<div class="progress-extra-inputs">' +
              '<div class="progress-extra-field">' +
                '<label for="inputComplementaryHours">Complementares <span class="tabular">(meta ' + formatHours(h.complementaryTarget) + ')</span></label>' +
                '<div class="progress-hour-input-row">' +
                  '<input type="number" id="inputComplementaryHours" class="input tabular progress-hour-input" min="0" max="5000" step="1" value="' + U.escapeHtml(formatHoursInput(cp.complementaryHours)) + '" aria-label="Horas de Atividades Complementares concluídas" />' +
                  '<span class="progress-hour-unit">h</span>' +
                '</div>' +
              '</div>' +
              '<div class="progress-extra-field">' +
                '<label for="inputExtensionExtraHours">Extensão extra <span class="tabular">(AEIZ ' + formatHours(h.extensionCatalogCompleted) + ' • meta ' + formatHours(h.extensionTarget) + ')</span></label>' +
                '<div class="progress-hour-input-row">' +
                  '<input type="number" id="inputExtensionExtraHours" class="input tabular progress-hour-input" min="0" max="5000" step="1" value="' + U.escapeHtml(formatHoursInput(cp.extensionExtraHours)) + '" aria-label="Horas extras de Extensão fora da grade" />' +
                  '<span class="progress-hour-unit">h</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="progress-extra-foot">' +
              '<span class="kpi-sub">Total Extensão: <strong class="tabular">' + formatHours(h.extensionCompletedTotal) + '</strong> / ' + formatHours(h.extensionTarget) + '</span>' +
              '<button type="button" class="btn btn-secondary btn-xs" id="btnSaveExtraHours">Salvar horas</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function renderFilterToolbar(report, summaryHtml) {
    const curStatus = ST.uiState.progressFilterStatus || "all";
    const curType = ST.uiState.progressFilterType || "all";
    const curSearch = ST.uiState.progressSearch || "";
    const c = report.counts;

    const statusOptions = [
      { id: "all", label: "Todas", count: c.total },
      { id: "available", label: "Disponíveis", count: c.available },
      { id: "in_progress", label: "Cursando", count: c.in_progress },
      { id: "approved", label: "Aprovadas", count: c.approved },
      { id: "blocked", label: "Bloqueadas", count: c.blocked }
    ];

    const typeOptions = [
      { id: "all", label: "Todas", count: c.total },
      { id: "mandatory", label: "Obrigatórias", count: report.mandatoryCounts.total },
      { id: "elective", label: "Optativas", count: report.electiveCounts.total },
      { id: "extension", label: "Extensão", count: report.extensionCounts.total }
    ];

    return (
      '<section class="card progress-toolbar" aria-label="Filtros da grade curricular">' +
        '<div class="progress-search-row">' +
          '<div class="progress-search-wrap">' +
            '<svg class="progress-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
            '<input type="search" id="progressSearchInput" class="input progress-search-input" placeholder="Buscar por código ou nome da disciplina (ex: IB802, Nutrição, Pastagens)..." value="' + U.escapeHtml(curSearch) + '" autocomplete="off" />' +
            '<button type="button" class="progress-search-clear' + (curSearch ? '' : ' hidden') + '" id="btnClearProgressSearch" aria-label="Limpar busca" title="Limpar busca">×</button>' +
          '</div>' +
          '<div class="progress-toolbar-meta" id="progressFilterSummary">' + (summaryHtml || '') + '</div>' +
        '</div>' +

        '<div class="progress-filters-row">' +
          '<div class="progress-filter-group">' +
            '<span class="progress-filter-label">Status:</span>' +
            '<div class="filter-pills" role="group" aria-label="Filtrar por status">' +
              statusOptions.map(opt =>
                '<button type="button" class="filter-pill' + (curStatus === opt.id ? ' active' : '') + '" data-progress-status="' + opt.id + '">' +
                  U.escapeHtml(opt.label) + ' <span class="tabular">(' + opt.count + ')</span>' +
                '</button>'
              ).join("") +
            '</div>' +
          '</div>' +
          '<div class="progress-filter-group">' +
            '<span class="progress-filter-label">Tipo:</span>' +
            '<div class="filter-pills" role="group" aria-label="Filtrar por tipo">' +
              typeOptions.map(opt =>
                '<button type="button" class="filter-pill' + (curType === opt.id ? ' active' : '') + '" data-progress-type="' + opt.id + '">' +
                  U.escapeHtml(opt.label) + ' <span class="tabular">(' + opt.count + ')</span>' +
                '</button>'
              ).join("") +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function renderPrereqBlock(entry) {
    if (!entry.prerequisites || !entry.prerequisites.length) {
      return '<div class="progress-prereq-none">Sem pré-requisitos</div>';
    }

    if (entry.status === "blocked" && entry.missingPrereqs.length > 0) {
      const missingHtml = entry.missingPrereqs.map(req =>
        '<span class="prereq-chip missing" title="' + U.escapeHtml(req.label) + '">' +
          U.escapeHtml(req.label) +
        '</span>'
      ).join("");
      return (
        '<div class="progress-prereq-box missing">' +
          '<div class="progress-prereq-title">Pré-requisitos faltando:</div>' +
          '<div class="progress-prereq-chips">' + missingHtml + '</div>' +
        '</div>'
      );
    }

    const metChips = entry.prerequisites.map(req =>
      '<span class="prereq-chip met" title="' + U.escapeHtml(req.label) + '">' +
        U.escapeHtml(req.shortLabel) + ' ✓' +
      '</span>'
    ).join("");
    return (
      '<div class="progress-prereq-box met">' +
        '<div class="progress-prereq-title">Pré-requisitos cumpridos:</div>' +
        '<div class="progress-prereq-chips">' + metChips + '</div>' +
      '</div>'
    );
  }

  function renderHistoryContext(entry) {
    if (entry.status === "approved") {
      if (entry.approvedRecord) {
        const rec = entry.approvedRecord;
        return (
          '<div class="progress-card-history approved tabular">' +
            'Aprovada em <strong>' + U.escapeHtml(rec.semesterName) + '</strong> • Média ' + U.formatGrade(rec.grades.finalAverage) +
            (entry.isManualCompleted ? ' • + Manual' : '') +
          '</div>'
        );
      }
      if (entry.isManualCompleted) {
        return '<div class="progress-card-history manual">Marcada manualmente como concluída / dispensada</div>';
      }
    }

    if (entry.status === "in_progress" && entry.inProgressRecord) {
      const rec = entry.inProgressRecord;
      const gradeInfo = rec.grades && rec.grades.hasGradedItems
        ? ' • Média atual ' + U.formatGrade(rec.grades.finalAverage)
        : ' • Sem notas lançadas';
      const absWarn = rec.isAbsenceFailed ? ' • ⚠ Reprovada por falta' : '';
      return (
        '<div class="progress-card-history in_progress tabular">' +
          'Cursando em <strong>' + U.escapeHtml(rec.semesterName) + '</strong>' + gradeInfo + absWarn +
        '</div>'
      );
    }

    if (entry.failedRecord) {
      const rec = entry.failedRecord;
      const reason = rec.isAbsenceFailed
        ? 'Reprovada por falta'
        : (rec.grades && rec.grades.hasGradedItems ? 'Média ' + U.formatGrade(rec.grades.finalAverage) : 'Sem aprovação');
      return (
        '<div class="progress-card-history failed tabular">' +
          'Histórico: ' + U.escapeHtml(rec.semesterName) + ' (' + reason + ')' +
        '</div>'
      );
    }

    return "";
  }

  function renderCatalogCard(entry, searchQuery, activeSem) {
    const stMeta = getStatusMeta(entry);
    const catMeta = getCategoryBadgeMeta(entry);
    const codeHtml = searchQuery && Catalog
      ? Catalog.highlightMatch(entry.code, searchQuery)
      : U.escapeHtml(entry.code);
    const nameHtml = searchQuery && Catalog
      ? Catalog.highlightMatch(entry.name, searchQuery)
      : U.escapeHtml(entry.name);

    let footerHtml = "";
    if (entry.status === "available") {
      footerHtml =
        '<button type="button" class="btn btn-primary btn-xs" data-pull-catalog-code="' + U.escapeHtml(entry.code) + '"' +
          ' title="' + (activeSem ? ('Abrir modal preenchido em ' + U.escapeHtml(activeSem.name)) : 'Criar semestre e puxar disciplina') + '">' +
          '+ Puxar no semestre' +
        '</button>' +
        '<button type="button" class="btn btn-ghost btn-xs" data-toggle-manual-code="' + U.escapeHtml(entry.code) + '" title="Marcar manualmente como concluída ou dispensada">' +
          '✓ Concluída' +
        '</button>';
    } else if (entry.status === "blocked") {
      footerHtml =
        '<span class="progress-card-locked-hint">Cumpra os pré-requisitos</span>' +
        '<button type="button" class="btn btn-ghost btn-xs" data-toggle-manual-code="' + U.escapeHtml(entry.code) + '" title="Marcar manualmente como concluída ou dispensada">' +
          '✓ Dispensada' +
        '</button>';
    } else if (entry.status === "in_progress") {
      const rec = entry.inProgressRecord;
      const canOpenGrades = Boolean(rec && rec.isActiveSem && rec.subjectId);
      footerHtml =
        (canOpenGrades
          ? '<button type="button" class="btn btn-secondary btn-xs" data-open-progress-grades="' + U.escapeHtml(rec.subjectId) + '">Ver médias</button>'
          : '<span class="progress-card-locked-hint">Em andamento</span>') +
        '<button type="button" class="btn btn-ghost btn-xs" data-toggle-manual-code="' + U.escapeHtml(entry.code) + '" title="Marcar manualmente como concluída ou dispensada">' +
          '✓ Concluída' +
        '</button>';
    } else if (entry.status === "approved") {
      if (entry.isManualCompleted) {
        footerHtml =
          '<span class="progress-card-done-tag">' + (entry.approvedRecord ? 'Aprovada + Manual' : 'Conclusão manual') + '</span>' +
          '<button type="button" class="btn btn-secondary btn-xs" data-toggle-manual-code="' + U.escapeHtml(entry.code) + '" title="Remover marcação manual de conclusão">' +
            '↺ Desfazer' +
          '</button>';
      } else {
        footerHtml = '<span class="progress-card-done-tag">✓ Contabilizada pelo histórico</span>';
      }
    }

    return (
      '<article class="progress-card status-' + stMeta.cls + '" data-catalog-code="' + U.escapeHtml(entry.code) + '">' +
        '<div class="progress-card-top">' +
          '<div class="progress-card-badges">' +
            '<span class="catalog-code-badge tabular">' + codeHtml + '</span>' +
            '<span class="catalog-wl-tag tabular">' + entry.workloadHours + 'h</span>' +
            '<span class="catalog-cat-tag ' + catMeta.cls + '">' + U.escapeHtml(catMeta.label) + '</span>' +
          '</div>' +
          '<span class="progress-status-pill ' + stMeta.cls + '">' + U.escapeHtml(stMeta.label) + '</span>' +
        '</div>' +
        '<h4 class="progress-card-name">' + nameHtml + '</h4>' +
        renderHistoryContext(entry) +
        renderPrereqBlock(entry) +
        '<div class="progress-card-footer">' + footerHtml + '</div>' +
      '</article>'
    );
  }

  function renderResultsHtml(report, activeSem) {
    const searchQuery = String(ST.uiState.progressSearch || "").trim();
    const hasActiveFilter = Boolean(
      searchQuery ||
      (ST.uiState.progressFilterStatus && ST.uiState.progressFilterStatus !== "all") ||
      (ST.uiState.progressFilterType && ST.uiState.progressFilterType !== "all")
    );
    const collapsedMap = ST.uiState.progressCollapsedGroups || {};

    let visibleTotal = 0;
    const groupsHtml = [];

    report.groups.forEach(group => {
      const filteredItems = group.items.filter(matchesFilters);
      if (!filteredItems.length) return;
      visibleTotal += filteredItems.length;

      // Auto-expand groups while searching or filtering specifically so matches are immediately visible
      const isCollapsed = !hasActiveFilter && Boolean(collapsedMap[group.key]);

      let groupProgressMeta = "";
      let groupPct = 0;
      if (group.typeKey === "mandatory") {
        groupPct = group.totalHours > 0 ? Math.min(100, (group.completedHours / group.totalHours) * 100) : 0;
        groupProgressMeta =
          group.approvedCount + '/' + group.totalCount + ' concluídas • ' +
          formatHours(group.completedHours) + ' / ' + formatHours(group.totalHours);
      } else if (group.typeKey === "elective") {
        groupPct = report.hours.electivePercent;
        groupProgressMeta =
          formatHours(report.hours.electiveCompleted) + ' / ' + formatHours(report.hours.electiveTarget) + ' meta';
      } else {
        groupPct = report.hours.extensionPercent;
        groupProgressMeta =
          formatHours(report.hours.extensionCompletedTotal) + ' / ' + formatHours(report.hours.extensionTarget) + ' meta';
      }

      groupsHtml.push(
        '<section class="progress-group' + (isCollapsed ? ' is-collapsed' : '') + '" data-group-key="' + U.escapeHtml(group.key) + '">' +
          '<button type="button" class="progress-group-head" data-toggle-group="' + U.escapeHtml(group.key) + '" aria-expanded="' + (!isCollapsed ? 'true' : 'false') + '">' +
            '<div class="progress-group-title-wrap">' +
              '<span class="progress-group-chevron" aria-hidden="true">' +
                '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>' +
              '</span>' +
              '<div>' +
                '<h3 class="progress-group-title">' + U.escapeHtml(group.title) + '</h3>' +
                '<span class="progress-group-sub">' + U.escapeHtml(group.subtitle) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="progress-group-right">' +
              '<div class="progress-group-stats tabular">' +
                '<span>' + U.escapeHtml(groupProgressMeta) + '</span>' +
                (hasActiveFilter ? '<span class="progress-group-match-tag">' + filteredItems.length + ' exibida(s)</span>' : '') +
              '</div>' +
              '<div class="progress-wrap thin progress-group-bar">' +
                '<div class="progress-fill ' + (groupPct >= 100 - U.EPSILON ? 'approved' : 'accent') + '" style="width:' + groupPct.toFixed(1) + '%;"></div>' +
              '</div>' +
            '</div>' +
          '</button>' +
          (isCollapsed
            ? ''
            : '<div class="progress-cards-grid">' +
                filteredItems.map(entry => renderCatalogCard(entry, searchQuery, activeSem)).join("") +
              '</div>') +
        '</section>'
      );
    });

    if (!groupsHtml.length) {
      return {
        visibleTotal: 0,
        hasActiveFilter,
        html:
          '<div class="empty-state">' +
            '<div class="empty-state-icon" aria-hidden="true">' +
              '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
            '</div>' +
            '<h3>Nenhuma disciplina encontrada</h3>' +
            '<p>Nenhuma disciplina do catálogo corresponde aos filtros aplicados no momento.</p>' +
            '<div class="empty-actions">' +
              '<button type="button" class="btn btn-secondary" id="btnResetProgressFiltersEmpty">Limpar filtros</button>' +
            '</div>' +
          '</div>'
      };
    }

    return {
      visibleTotal,
      hasActiveFilter,
      html: '<div class="progress-groups-list">' + groupsHtml.join("") + '</div>'
    };
  }

  function renderFilterSummaryHtml(visibleTotal, totalCount, hasActiveFilter) {
    return (
      '<span class="tabular">Exibindo <strong>' + visibleTotal + '</strong> de ' + totalCount + ' disciplinas</span>' +
      (hasActiveFilter
        ? '<button type="button" class="btn btn-ghost btn-xs" id="btnResetProgressFilters">Limpar filtros</button>'
        : '')
    );
  }

  function render(renderCtx) {
    const activeSem = (renderCtx && renderCtx.activeSem !== undefined)
      ? renderCtx.activeSem
      : Storage.getActiveSemester();
    const cp = ensureCourseProgressState();
    const report = getProgressReport(renderCtx);
    lastReport = report;

    const results = renderResultsHtml(report, activeSem);
    const summaryHtml = renderFilterSummaryHtml(results.visibleTotal, report.counts.total, results.hasActiveFilter);

    return (
      '<div class="stack-lg">' +
        '<div class="page-header">' +
          '<div>' +
            '<h2>Progresso do Curso — Zootecnia (UFRRJ)</h2>' +
            '<p>Integralização curricular automática cruzando todos os seus semestres com a matriz oficial de Zootecnia.</p>' +
          '</div>' +
          '<div class="page-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btnToggleTargetsEditor">' +
              (ST.uiState.progressEditingTargets ? 'Fechar metas' : 'Ajustar metas de CH') +
            '</button>' +
          '</div>' +
        '</div>' +

        renderTargetsEditor(cp, report.hours) +
        renderKpiSection(report, cp) +
        renderFilterToolbar(report, summaryHtml) +

        '<div id="progressResultsArea">' +
          results.html +
        '</div>' +
      '</div>'
    );
  }

  function updateFilteredViewOnly() {
    if (!lastReport) {
      lastReport = getProgressReport();
    }
    const activeSem = Storage.getActiveSemester();
    const results = renderResultsHtml(lastReport, activeSem);
    const resultsEl = document.getElementById("progressResultsArea");
    if (resultsEl) {
      resultsEl.innerHTML = results.html;
      bindResultAreaEvents(resultsEl);
    }

    const summaryEl = document.getElementById("progressFilterSummary");
    if (summaryEl) {
      summaryEl.innerHTML = renderFilterSummaryHtml(results.visibleTotal, lastReport.counts.total, results.hasActiveFilter);
      const btnReset = document.getElementById("btnResetProgressFilters");
      if (btnReset) btnReset.addEventListener("click", resetAllFilters);
    }

    const clearSearchBtn = document.getElementById("btnClearProgressSearch");
    if (clearSearchBtn) {
      clearSearchBtn.classList.toggle("hidden", !ST.uiState.progressSearch);
    }

    // Sync active state on filter pills and quick KPI counter boxes
    document.querySelectorAll("[data-progress-status]").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-progress-status") === (ST.uiState.progressFilterStatus || "all"));
    });
    document.querySelectorAll("[data-progress-type]").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-progress-type") === (ST.uiState.progressFilterType || "all"));
    });
    document.querySelectorAll("[data-quick-status]").forEach(btn => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-quick-status") === (ST.uiState.progressFilterStatus || "all"));
    });
  }

  function resetAllFilters() {
    ST.uiState.progressSearch = "";
    ST.uiState.progressFilterStatus = "all";
    ST.uiState.progressFilterType = "all";
    const searchInput = document.getElementById("progressSearchInput");
    if (searchInput) searchInput.value = "";
    updateFilteredViewOnly();
  }

  function toggleManualCompleted(rawCode) {
    const code = String(rawCode || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!code) return;
    const cp = ensureCourseProgressState();
    if (!Array.isArray(cp.manualCompletedCodes)) cp.manualCompletedCodes = [];

    const idx = cp.manualCompletedCodes.findIndex(c => String(c).toUpperCase().replace(/\s+/g, "") === code);
    let added = false;
    if (idx >= 0) {
      cp.manualCompletedCodes.splice(idx, 1);
      added = false;
    } else {
      cp.manualCompletedCodes.push(code);
      added = true;
    }

    Storage.saveState();
    window.PortalApp.renderAll();
    if (added) {
      U.showToast(code + " marcada como concluída / dispensada.", "success");
    } else {
      U.showToast("Marcação manual removida de " + code + ".", "info");
    }
  }

  function saveExtraHoursFromInputs() {
    const compInput = document.getElementById("inputComplementaryHours");
    const extInput = document.getElementById("inputExtensionExtraHours");
    if (!compInput || !extInput) return;

    const compVal = U.parseDecimal(compInput.value);
    const extVal = U.parseDecimal(extInput.value);

    if (!Number.isFinite(compVal) || compVal < 0 || compVal > 5000) {
      U.showToast("Informe um valor válido de horas complementares (0 a 5000h).", "error");
      compInput.focus();
      return;
    }
    if (!Number.isFinite(extVal) || extVal < 0 || extVal > 5000) {
      U.showToast("Informe um valor válido de horas extras de extensão (0 a 5000h).", "error");
      extInput.focus();
      return;
    }

    const cp = ensureCourseProgressState();
    const roundedComp = Math.round(compVal * 10) / 10;
    const roundedExt = Math.round(extVal * 10) / 10;

    if (cp.complementaryHours === roundedComp && cp.extensionExtraHours === roundedExt) {
      return;
    }

    cp.complementaryHours = roundedComp;
    cp.extensionExtraHours = roundedExt;
    Storage.saveState();
    window.PortalApp.renderAll();
    U.showToast("Horas complementares e de extensão atualizadas!", "success");
  }

  function bindResultAreaEvents(scope) {
    const root = scope || document.getElementById("progressResultsArea");
    if (!root) return;

    const btnEmptyReset = root.querySelector("#btnResetProgressFiltersEmpty");
    if (btnEmptyReset) {
      btnEmptyReset.addEventListener("click", resetAllFilters);
    }

    root.querySelectorAll("[data-toggle-group]").forEach(btn => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-toggle-group");
        if (!key) return;
        if (!ST.uiState.progressCollapsedGroups || typeof ST.uiState.progressCollapsedGroups !== "object") {
          ST.uiState.progressCollapsedGroups = {};
        }
        ST.uiState.progressCollapsedGroups[key] = !ST.uiState.progressCollapsedGroups[key];
        updateFilteredViewOnly();
      });
    });

    root.querySelectorAll("[data-pull-catalog-code]").forEach(btn => {
      btn.addEventListener("click", () => {
        const code = btn.getAttribute("data-pull-catalog-code");
        const item = Catalog && typeof Catalog.findByCode === "function" ? Catalog.findByCode(code) : null;
        if (item && window.PortalApp.TabSemesters && typeof window.PortalApp.TabSemesters.openSubjectModal === "function") {
          window.PortalApp.TabSemesters.openSubjectModal(null, item);
        }
      });
    });

    root.querySelectorAll("[data-toggle-manual-code]").forEach(btn => {
      btn.addEventListener("click", () => {
        toggleManualCompleted(btn.getAttribute("data-toggle-manual-code"));
      });
    });

    root.querySelectorAll("[data-open-progress-grades]").forEach(btn => {
      btn.addEventListener("click", () => {
        const subId = btn.getAttribute("data-open-progress-grades");
        if (subId) {
          ST.state.selectedGradeSubjectId = subId;
          window.PortalApp.setActiveTab("grades");
        }
      });
    });
  }

  function bindEvents() {
    const btnResetTop = document.getElementById("btnResetProgressFilters");
    if (btnResetTop) {
      btnResetTop.addEventListener("click", resetAllFilters);
    }

    // Targets editor toggle (UI-only, no Firestore write)
    const btnToggleTargets = document.getElementById("btnToggleTargetsEditor");
    if (btnToggleTargets) {
      btnToggleTargets.addEventListener("click", () => {
        ST.uiState.progressEditingTargets = !ST.uiState.progressEditingTargets;
        window.PortalApp.renderActiveTab();
      });
    }

    const btnCloseTargets = document.getElementById("btnCloseTargetsEditor");
    if (btnCloseTargets) {
      btnCloseTargets.addEventListener("click", () => {
        ST.uiState.progressEditingTargets = false;
        window.PortalApp.renderActiveTab();
      });
    }

    const btnCancelTargets = document.getElementById("btnCancelTargetsEditor");
    if (btnCancelTargets) {
      btnCancelTargets.addEventListener("click", () => {
        ST.uiState.progressEditingTargets = false;
        window.PortalApp.renderActiveTab();
      });
    }

    const btnResetTargets = document.getElementById("btnResetTargetsDefault");
    if (btnResetTargets) {
      btnResetTargets.addEventListener("click", () => {
        const cp = ensureCourseProgressState();
        const def = Storage.DEFAULT_COURSE_PROGRESS_TARGETS;
        cp.electiveTargetHours = def.electiveTargetHours;
        cp.complementaryTargetHours = def.complementaryTargetHours;
        cp.extensionTargetHours = def.extensionTargetHours;
        ST.uiState.progressEditingTargets = false;
        Storage.saveState();
        window.PortalApp.renderAll();
        U.showToast("Metas restauradas para o padrão UFRRJ (3910h).", "success");
      });
    }

    const targetsForm = document.getElementById("progressTargetsForm");
    if (targetsForm) {
      targetsForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const elVal = U.parseDecimal(document.getElementById("targetElectiveInput").value);
        const coVal = U.parseDecimal(document.getElementById("targetComplementaryInput").value);
        const exVal = U.parseDecimal(document.getElementById("targetExtensionInput").value);
        if (
          !Number.isFinite(elVal) || elVal < 0 || elVal > 5000 ||
          !Number.isFinite(coVal) || coVal < 0 || coVal > 5000 ||
          !Number.isFinite(exVal) || exVal < 0 || exVal > 5000
        ) {
          U.showToast("Informe metas válidas entre 0h e 5000h.", "error");
          return;
        }
        const cp = ensureCourseProgressState();
        cp.electiveTargetHours = Math.round(elVal * 10) / 10;
        cp.complementaryTargetHours = Math.round(coVal * 10) / 10;
        cp.extensionTargetHours = Math.round(exVal * 10) / 10;
        ST.uiState.progressEditingTargets = false;
        Storage.saveState();
        window.PortalApp.renderAll();
        U.showToast("Metas de carga horária atualizadas!", "success");
      });
    }

    // Editable Complementary & Extension extra hours
    const btnSaveExtra = document.getElementById("btnSaveExtraHours");
    if (btnSaveExtra) {
      btnSaveExtra.addEventListener("click", saveExtraHoursFromInputs);
    }
    ["inputComplementaryHours", "inputExtensionExtraHours"].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          saveExtraHoursFromInputs();
        }
      });
    });

    // Quick status filter from KPI counter boxes
    document.querySelectorAll("[data-quick-status]").forEach(btn => {
      btn.addEventListener("click", () => {
        const targetStatus = btn.getAttribute("data-quick-status");
        ST.uiState.progressFilterStatus = (ST.uiState.progressFilterStatus === targetStatus) ? "all" : targetStatus;
        updateFilteredViewOnly();
      });
    });

    // Search input (live in-memory filter, zero Firestore writes, preserves focus)
    const searchInput = document.getElementById("progressSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        ST.uiState.progressSearch = searchInput.value;
        updateFilteredViewOnly();
      });
    }

    const btnClearSearch = document.getElementById("btnClearProgressSearch");
    if (btnClearSearch) {
      btnClearSearch.addEventListener("click", () => {
        ST.uiState.progressSearch = "";
        if (searchInput) {
          searchInput.value = "";
          searchInput.focus();
        }
        updateFilteredViewOnly();
      });
    }

    // Status & Type filter pills (UI-only, zero Firestore writes)
    document.querySelectorAll("[data-progress-status]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.progressFilterStatus = btn.getAttribute("data-progress-status") || "all";
        updateFilteredViewOnly();
      });
    });

    document.querySelectorAll("[data-progress-type]").forEach(btn => {
      btn.addEventListener("click", () => {
        ST.uiState.progressFilterType = btn.getAttribute("data-progress-type") || "all";
        updateFilteredViewOnly();
      });
    });

    bindResultAreaEvents(document.getElementById("progressResultsArea"));
  }

  window.PortalApp.TabProgress = {
    render,
    bindEvents
  };
})();
