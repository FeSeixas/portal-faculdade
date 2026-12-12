(function () {
  "use strict";

  const App = window.PortalApp;
  const U = App.Utils;
  const ST = App.State;
  const Storage = App.Storage;
  const Calc = App.Calc;

  const SIDEBAR_COLLAPSED_KEY = "portal_faculdade_sidebar_collapsed_v1";

  function closeUtilitiesMenu() {
    const popover = document.getElementById("utilitiesMenuPopover");
    const trigger = document.getElementById("btnUtilitiesMenu");
    if (popover) popover.classList.add("hidden");
    if (trigger) trigger.setAttribute("aria-expanded", "false");
  }

  function toggleUtilitiesMenu(forceOpen) {
    const popover = document.getElementById("utilitiesMenuPopover");
    const trigger = document.getElementById("btnUtilitiesMenu");
    if (!popover || !trigger) return;
    const isCurrentlyOpen = !popover.classList.contains("hidden");
    const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : !isCurrentlyOpen;
    popover.classList.toggle("hidden", !shouldOpen);
    trigger.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
  }

  function closeMobileNavSheet() {
    const backdrop = document.getElementById("mobileNavSheetBackdrop");
    const btnMore = document.getElementById("btnMobileNavMore");
    if (backdrop) {
      backdrop.classList.remove("open");
      backdrop.setAttribute("aria-hidden", "true");
    }
    if (btnMore) btnMore.setAttribute("aria-expanded", "false");
    U.syncBodyModalLock();
  }

  function openMobileNavSheet() {
    closeUtilitiesMenu();
    const backdrop = document.getElementById("mobileNavSheetBackdrop");
    const btnMore = document.getElementById("btnMobileNavMore");
    if (backdrop) {
      backdrop.classList.add("open");
      backdrop.setAttribute("aria-hidden", "false");
    }
    if (btnMore) btnMore.setAttribute("aria-expanded", "true");
    U.syncBodyModalLock();
  }

  function applySidebarCollapsed(collapsed, persist) {
    const isCollapsed = Boolean(collapsed);
    document.body.classList.toggle("sidebar-collapsed", isCollapsed);
    const btn = document.getElementById("btnToggleSidebar");
    if (btn) {
      btn.setAttribute("aria-expanded", isCollapsed ? "false" : "true");
      btn.title = isCollapsed ? "Expandir menu lateral" : "Recolher menu lateral";
    }
    if (persist) {
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, isCollapsed ? "1" : "0");
      } catch (err) {
        // Ignore storage errors for UI preference
      }
    }
  }

  function restoreSidebarPreference() {
    try {
      const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (saved === "1") {
        applySidebarCollapsed(true, false);
      }
    } catch (err) {
      // Ignore storage errors
    }
  }

  function setActiveTab(tabName, options) {
    const valid = ["semesters", "calendar", "absences", "grades", "events", "transport", "progress", "news"];
    if (!valid.includes(tabName)) return;
    if (tabName === "semesters" && options && (options.subTab === "planner" || options.subTab === "current")) {
      ST.uiState.semestersSubTab = options.subTab;
    }
    ST.state.activeTab = tabName;
    closeMobileNavSheet();
    closeUtilitiesMenu();
    renderAll();
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
      window.scrollTo(0, 0);
    }
  }

  function openEnrollmentPlanner() {
    setActiveTab("semesters", { subTab: "planner" });
  }

  function isNavButtonActive(btn) {
    if (!btn) return false;
    const btnTab = btn.getAttribute("data-tab");
    const btnSubTab = btn.getAttribute("data-subtab");
    if (btnTab === "semesters") {
      if (btnSubTab === "planner") {
        return ST.state.activeTab === "semesters" && ST.uiState.semestersSubTab === "planner";
      }
      return ST.state.activeTab === "semesters" && ST.uiState.semestersSubTab !== "planner";
    }
    return btnTab === ST.state.activeTab;
  }

  function syncMirroredNavBadges() {
    document.querySelectorAll("[data-badge-mirror]").forEach(mirror => {
      const srcId = mirror.getAttribute("data-badge-mirror");
      const src = srcId ? document.getElementById(srcId) : null;
      if (!src) return;
      mirror.textContent = src.textContent;
      mirror.classList.toggle("hidden", src.classList.contains("hidden"));
      mirror.classList.toggle("alert", src.classList.contains("alert"));
    });

    document.querySelectorAll("[data-badge-mirror-dot]").forEach(dot => {
      const srcId = dot.getAttribute("data-badge-mirror-dot");
      const src = srcId ? document.getElementById(srcId) : null;
      if (!src) return;
      dot.classList.toggle("hidden", src.classList.contains("hidden"));
      dot.classList.toggle("alert", src.classList.contains("alert"));
    });

    const moreDot = document.getElementById("mobileMoreAlertDot");
    if (moreDot) {
      const badgeEvents = document.getElementById("badgeEvents");
      const badgeTransport = document.getElementById("badgeTransport");
      const badgePlanner = document.getElementById("badgePlanner");
      const badgeNews = document.getElementById("badgeNews");

      const hasUrgent = Boolean(
        (badgeEvents && !badgeEvents.classList.contains("hidden") && badgeEvents.classList.contains("alert")) ||
        (badgeTransport && !badgeTransport.classList.contains("hidden")) ||
        (badgePlanner && !badgePlanner.classList.contains("hidden") && badgePlanner.classList.contains("alert"))
      );
      const hasInfo = Boolean(
        (badgeNews && !badgeNews.classList.contains("hidden")) ||
        (badgeEvents && !badgeEvents.classList.contains("hidden"))
      );

      moreDot.classList.toggle("hidden", !hasUrgent && !hasInfo);
      moreDot.classList.toggle("alert", hasUrgent);
    }

    const btnMore = document.getElementById("btnMobileNavMore");
    if (btnMore) {
      const inMoreMenu =
        ST.state.activeTab === "events" ||
        ST.state.activeTab === "progress" ||
        ST.state.activeTab === "transport" ||
        ST.state.activeTab === "news" ||
        (ST.state.activeTab === "semesters" && ST.uiState.semestersSubTab === "planner");
      btnMore.classList.toggle("active", inMoreMenu);
    }
  }

  const BACKUP_REMINDER_DAYS = 30;

  function renderBackupHeaderMeta(snapshot) {
    const info = snapshot || (typeof Storage.getCloudSnapshot === "function" ? Storage.getCloudSnapshot() : null);
    const lastBackupEl = document.getElementById("lastBackupText");
    const sepEl = document.getElementById("backupMetaSep");
    const btnExport = document.getElementById("btnExportPortal");

    const shortTs = U.formatTimestampBr(ST.state.lastBackupAt, false);
    const fullTs = U.formatTimestampBr(ST.state.lastBackupAt, true);
    const backupMs = ST.state.lastBackupAt ? new Date(ST.state.lastBackupAt).getTime() : NaN;
    const hasBackup = Number.isFinite(backupMs) && Boolean(shortTs);
    const daysSinceBackup = hasBackup ? Math.max(0, Math.floor((Date.now() - backupMs) / 86400000)) : null;
    const isStale = hasBackup && daysSinceBackup > BACKUP_REMINDER_DAYS;

    if (btnExport) {
      btnExport.title = fullTs
        ? "Exportar backup completo do portal em JSON (último backup local: " + fullTs + ")"
        : "Exportar backup completo do portal em JSON (nenhum backup local exportado ainda)";
    }

    const reminderDot = document.getElementById("utilitiesReminderDot");
    if (reminderDot) {
      reminderDot.classList.toggle("hidden", !isStale);
    }

    if (!lastBackupEl) return;

    const isCloudSynced = Boolean(
      info && info.user && (info.syncStatus === "synced" || info.syncStatus === "syncing")
    );
    const isOfflineMode = Boolean(info && info.syncStatus === "offline");

    if (isCloudSynced || isOfflineMode) {
      if (isStale) {
        lastBackupEl.textContent = "Backup há " + daysSinceBackup + "d";
        lastBackupEl.title = "Último backup JSON exportado em " + fullTs + " (há mais de 30 dias). Recomendado exportar uma cópia local.";
        lastBackupEl.classList.remove("has-backup");
        lastBackupEl.classList.add("is-reminder");
      } else if (hasBackup) {
        lastBackupEl.textContent = shortTs;
        lastBackupEl.title = "Último backup JSON exportado em " + fullTs;
        lastBackupEl.classList.add("has-backup");
        lastBackupEl.classList.remove("is-reminder");
      } else {
        lastBackupEl.textContent = "Sem backup JSON";
        lastBackupEl.title = "Nenhum backup JSON exportado ainda";
        lastBackupEl.classList.remove("has-backup", "is-reminder");
      }
      lastBackupEl.classList.remove("hidden");
      if (sepEl) sepEl.classList.add("hidden");
      return;
    }

    // Modo local (sem login na nuvem) ou sem sincronização ativa
    lastBackupEl.classList.remove("hidden");
    if (sepEl) sepEl.classList.add("hidden");

    if (isStale) {
      lastBackupEl.textContent = "Backup há " + daysSinceBackup + "d";
      lastBackupEl.title = "Último backup JSON exportado em " + fullTs + " (há mais de 30 dias). Recomendado exportar uma cópia.";
      lastBackupEl.classList.remove("has-backup");
      lastBackupEl.classList.add("is-reminder");
    } else if (hasBackup) {
      lastBackupEl.textContent = "Backup: " + shortTs;
      lastBackupEl.title = "Último backup JSON exportado em " + fullTs;
      lastBackupEl.classList.add("has-backup");
      lastBackupEl.classList.remove("is-reminder");
    } else {
      lastBackupEl.textContent = "Sem backup";
      lastBackupEl.title = "Nenhum backup JSON exportado ainda";
      lastBackupEl.classList.remove("has-backup", "is-reminder");
    }
  }

  function renderAuthControls(snapshot) {
    const info = snapshot || (typeof Storage.getCloudSnapshot === "function" ? Storage.getCloudSnapshot() : null);
    if (!info) return;

    const btnGoogle = document.getElementById("btnAuthGoogle");
    const btnGoogleLabel = document.getElementById("btnAuthGoogleLabel");
    const userChip = document.getElementById("authUserChip");
    const avatarEl = document.getElementById("authUserAvatar");
    const initialEl = document.getElementById("authUserInitial");
    const nameEl = document.getElementById("authUserName");
    const btnSignOut = document.getElementById("btnAuthSignOut");
    const syncWrap = document.getElementById("syncStatusWrap");
    const trigAvatar = document.getElementById("utilitiesTriggerAvatar");
    const trigInitial = document.getElementById("utilitiesTriggerInitial");
    const trigIcon = document.getElementById("utilitiesTriggerIcon");
    const trigLabel = document.getElementById("utilitiesTriggerLabel");

    if (syncWrap) {
      syncWrap.classList.toggle("is-retryable", info.syncStatus === "error" || Boolean(info.hasConflictPending));
    }

    if (info.user) {
      if (btnGoogle) btnGoogle.classList.add("hidden");
      if (userChip) {
        userChip.classList.remove("hidden");
        const fullLabel = info.user.displayName && info.user.email
          ? info.user.displayName + " (" + info.user.email + ")"
          : (info.user.displayName || info.user.email || "Conta Google");
        userChip.title = "Conectado como " + fullLabel;
      }

      const rawName = (info.user.displayName || "").trim();
      const firstName = rawName
        ? rawName.split(/\s+/)[0]
        : (info.user.email ? info.user.email.split("@")[0] : "Conta");
      const initial = (firstName.charAt(0) || "G").toUpperCase();

      if (nameEl) nameEl.textContent = firstName;
      if (initialEl) initialEl.textContent = initial;
      if (trigLabel) trigLabel.textContent = firstName;
      if (trigInitial) trigInitial.textContent = initial;

      if (avatarEl && initialEl) {
        const isOfflineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        if (info.user.photoURL && !isOfflineNow) {
          if (avatarEl.getAttribute("src") !== info.user.photoURL) {
            avatarEl.src = info.user.photoURL;
          }
          avatarEl.classList.remove("hidden");
          initialEl.classList.add("hidden");
          if (trigAvatar && trigInitial && trigIcon) {
            if (trigAvatar.getAttribute("src") !== info.user.photoURL) {
              trigAvatar.src = info.user.photoURL;
            }
            trigAvatar.classList.remove("hidden");
            trigInitial.classList.add("hidden");
            trigIcon.classList.add("hidden");
          }
        } else {
          avatarEl.removeAttribute("src");
          avatarEl.classList.add("hidden");
          initialEl.classList.remove("hidden");
          if (trigAvatar && trigInitial && trigIcon) {
            trigAvatar.removeAttribute("src");
            trigAvatar.classList.add("hidden");
            trigInitial.classList.remove("hidden");
            trigIcon.classList.add("hidden");
          }
        }
      }

      if (btnSignOut) {
        btnSignOut.disabled = Boolean(info.authBusy);
        btnSignOut.textContent = info.authBusy ? "Saindo..." : "Sair";
      }
    } else {
      if (userChip) userChip.classList.add("hidden");
      if (btnGoogle) {
        btnGoogle.classList.remove("hidden");
        btnGoogle.disabled = Boolean(info.authBusy);
      }
      if (btnGoogleLabel) {
        btnGoogleLabel.textContent = info.authBusy ? "Entrando..." : "Entrar com Google";
      }
      if (trigAvatar) {
        trigAvatar.removeAttribute("src");
        trigAvatar.classList.add("hidden");
      }
      if (trigInitial) trigInitial.classList.add("hidden");
      if (trigIcon) trigIcon.classList.remove("hidden");
      if (trigLabel) trigLabel.textContent = "Mais";
    }

    renderBackupHeaderMeta(info);
  }

  function renderTopbar(renderCtx) {
    const select = document.getElementById("globalSemesterSelect");
    const switcherWrap = document.getElementById("semesterSwitcherWrap");
    if (!ST.state.semesters.length) {
      switcherWrap.classList.add("hidden");
    } else {
      switcherWrap.classList.remove("hidden");
      select.innerHTML = ST.state.semesters.map(sem =>
        '<option value="' + U.escapeHtml(sem.id) + '"' + (sem.id === ST.state.activeSemesterId ? ' selected' : '') + '>' +
          U.escapeHtml(sem.name) + ' (' + sem.subjects.length + ')' +
        '</option>'
      ).join("");
    }

    // Update sidebar, mobile bottom nav & mobile sheet active states
    document.querySelectorAll(".nav-tab[data-tab], .mobile-nav-item[data-tab], .mobile-sheet-item[data-tab]").forEach(btn => {
      const isAct = isNavButtonActive(btn);
      btn.classList.toggle("active", isAct);
      if (btn.getAttribute("role") === "tab") {
        btn.setAttribute("aria-selected", isAct ? "true" : "false");
      } else {
        if (isAct) btn.setAttribute("aria-current", "page");
        else btn.removeAttribute("aria-current");
      }
    });

    const activeSem = (renderCtx && renderCtx.activeSem !== undefined) ? renderCtx.activeSem : Storage.getActiveSemester();
    const summary = (renderCtx && renderCtx.summary) ? renderCtx.summary : Calc.calculateSemesterSummary(activeSem);

    const badgeSem = document.getElementById("badgeSemesters");
    if (badgeSem) badgeSem.textContent = String(summary.subjectCount);

    const badgeConf = document.getElementById("badgeConflicts");
    if (badgeConf) {
      if (summary.conflictCount > 0) {
        badgeConf.textContent = String(summary.conflictCount);
        badgeConf.classList.remove("hidden");
      } else {
        badgeConf.classList.add("hidden");
      }
    }

    const badgeAbs = document.getElementById("badgeAbsences");
    if (badgeAbs) {
      const absAlerts = summary.absenceDangerCount + summary.absenceWarningCount;
      if (absAlerts > 0) {
        badgeAbs.textContent = String(absAlerts);
        badgeAbs.classList.remove("hidden");
      } else {
        badgeAbs.classList.add("hidden");
      }
    }

    const badgeEvents = document.getElementById("badgeEvents");
    if (badgeEvents) {
      const evSummary = (renderCtx && renderCtx.eventsSummary) ? renderCtx.eventsSummary : Calc.getSemesterEventsSummary(activeSem);
      if (evSummary.urgentCount > 0) {
        badgeEvents.textContent = String(evSummary.urgentCount);
        badgeEvents.classList.add("alert");
        badgeEvents.classList.remove("hidden");
      } else if (evSummary.pendingCount > 0) {
        badgeEvents.textContent = String(evSummary.pendingCount);
        badgeEvents.classList.remove("alert");
        badgeEvents.classList.remove("hidden");
      } else {
        badgeEvents.classList.add("hidden");
      }
    }

    const badgeTransport = document.getElementById("badgeTransport");
    if (badgeTransport) {
      const lowCount = Calc.getTransportLowBalanceCount(ST.state.transport);
      if (lowCount > 0) {
        badgeTransport.textContent = String(lowCount);
        badgeTransport.classList.remove("hidden");
      } else {
        badgeTransport.classList.add("hidden");
      }
    }

    const badgeProgress = document.getElementById("badgeProgress");
    if (badgeProgress) {
      const cpReport = (renderCtx && renderCtx.courseProgress)
        ? renderCtx.courseProgress
        : Calc.calculateCourseProgress(
            ST.state.semesters,
            activeSem ? activeSem.id : ST.state.activeSemesterId,
            App.SubjectCatalog && Array.isArray(App.SubjectCatalog.items) ? App.SubjectCatalog.items : [],
            ST.state.courseProgress,
            summary,
            ST.state.certificates
          );
      badgeProgress.textContent = Math.round(cpReport.hours.overallPercent) + "%";
    }

    const badgePlanner = document.getElementById("badgePlanner");
    if (badgePlanner) {
      const planner = ST.state.enrollmentPlanner;
      const draftItems = planner && Array.isArray(planner.items) ? planner.items : [];
      if (draftItems.length > 0) {
        const analysis = (renderCtx && renderCtx.plannerAnalysis)
          ? renderCtx.plannerAnalysis
          : (typeof Calc.analyzeEnrollmentPlanner === "function"
            ? Calc.analyzeEnrollmentPlanner(planner, ST.state.transport)
            : { conflictCount: 0 });
        badgePlanner.textContent = String(draftItems.length);
        badgePlanner.classList.toggle("alert", Boolean(analysis && analysis.conflictCount > 0));
        badgePlanner.classList.remove("hidden");
      } else {
        badgePlanner.textContent = "0";
        badgePlanner.classList.remove("alert");
        badgePlanner.classList.add("hidden");
      }
    }

    updateNewsBadge(true);

    syncMirroredNavBadges();
    renderBackupHeaderMeta();
  }

  function updateNewsBadge(skipMirrorSync) {
    const badgeNews = document.getElementById("badgeNews");
    if (badgeNews && App.TabNews && typeof App.TabNews.getUnreadCount === "function") {
      const unread = App.TabNews.getUnreadCount();
      if (unread > 0) {
        badgeNews.textContent = unread > 99 ? "99+" : String(unread);
        badgeNews.classList.remove("hidden");
      } else {
        badgeNews.classList.add("hidden");
      }
    }
    if (!skipMirrorSync) {
      syncMirroredNavBadges();
    }
  }

  function renderActiveTab(renderCtx) {
    const root = document.getElementById("appRoot");
    const tab = ST.state.activeTab;
    if (tab === "calendar") {
      root.innerHTML = App.TabCalendar.render(renderCtx);
      App.TabCalendar.bindEvents();
    } else if (tab === "absences") {
      root.innerHTML = App.TabAbsences.render(renderCtx);
      App.TabAbsences.bindEvents();
    } else if (tab === "grades") {
      root.innerHTML = App.TabGrades.render(renderCtx);
      App.TabGrades.bindEvents();
    } else if (tab === "events") {
      root.innerHTML = App.TabEvents.render(renderCtx);
      App.TabEvents.bindEvents();
    } else if (tab === "transport") {
      root.innerHTML = App.TabTransport.render(renderCtx);
      App.TabTransport.bindEvents();
    } else if (tab === "progress") {
      root.innerHTML = App.TabProgress.render(renderCtx);
      App.TabProgress.bindEvents();
    } else if (tab === "news") {
      root.innerHTML = App.TabNews.render(renderCtx);
      App.TabNews.bindEvents();
    } else {
      root.innerHTML = App.TabSemesters.render(renderCtx);
      App.TabSemesters.bindEvents();
    }
  }

  function renderAll() {
    Storage.ensureValidSelections();
    const activeSem = Storage.getActiveSemester();
    const summary = Calc.calculateSemesterSummary(activeSem);
    const catalogItems = App.SubjectCatalog && Array.isArray(App.SubjectCatalog.items) ? App.SubjectCatalog.items : [];
    const planner = ST.state.enrollmentPlanner;
    const hasPlannerItems = Boolean(planner && Array.isArray(planner.items) && planner.items.length > 0);
    const plannerAnalysis = (hasPlannerItems || ST.state.activeTab === "semesters") && typeof Calc.analyzeEnrollmentPlanner === "function"
      ? Calc.analyzeEnrollmentPlanner(planner, ST.state.transport)
      : null;
    const renderCtx = {
      activeSem,
      summary,
      eventsSummary: Calc.getSemesterEventsSummary(activeSem),
      plannerAnalysis,
      courseProgress: Calc.calculateCourseProgress(
        ST.state.semesters,
        activeSem ? activeSem.id : ST.state.activeSemesterId,
        catalogItems,
        ST.state.courseProgress,
        summary,
        ST.state.certificates
      )
    };
    renderTopbar(renderCtx);
    renderActiveTab(renderCtx);
  }

  // ============================
  // Backup Import (Full Portal + Legacy calculadora-medias.html)
  // ============================
  function handlePortalImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = Storage.parseImportedFile(reader.result);
      if (result.kind === "invalid") {
        U.showToast(result.error, "error");
        return;
      }
      if (result.kind === "legacy") {
        openLegacyConfirmModal(file.name, result.subjects);
        return;
      }
      openPortalImportConfirmModal(file.name, result.semesters, result.transport, result.courseProgress, result.certificates, result.enrollmentPlanner, result.newsPrefs);
    };
    reader.onerror = () => U.showToast("Erro ao ler o arquivo selecionado.", "error");
    reader.readAsText(file, "utf-8");
  }

  function openPortalImportConfirmModal(fileName, importedSemesters, importedTransport, importedCourseProgress, importedCertificates, importedEnrollmentPlanner, importedNewsPrefs) {
    const totalSubjects = importedSemesters.reduce((acc, s) => acc + s.subjects.length, 0);
    const totalEvents = importedSemesters.reduce((acc, s) => acc + (s.events ? s.events.length : 0), 0);
    const hasExisting = ST.state.semesters.length > 0;
    const hasTransport = Boolean(importedTransport);
    const certCount = Array.isArray(importedCertificates) ? importedCertificates.length : 0;
    const certSummaryText = certCount > 0
      ? ' • <strong style="color:var(--text-primary);">' + certCount + ' certificado(s)</strong>'
      : '';
    const transportSummaryText = hasTransport
      ? ' • Transporte: <strong style="color:var(--text-primary);">' + importedTransport.cards.length + ' cartão(ões)</strong> e <strong style="color:var(--text-primary);">' + importedTransport.holidays.length + ' feriado(s)</strong>'
      : ' • Backup da Fase 1 (sua configuração atual de Transporte e Feriados será mantida)';

    const buttons = [{ label: "Cancelar", className: "btn btn-secondary" }];
    if (hasExisting && importedSemesters.length > 0) {
      buttons.push({
        label: "Mesclar semestres",
        className: "btn btn-secondary",
        id: "btnPortalImportMerge",
        onClick: () => {
          const cloned = Storage.cloneSemestersWithFreshIds(importedSemesters);
          ST.state.semesters = ST.state.semesters.concat(cloned);
          ST.state.activeSemesterId = cloned[0].id;
          Storage.ensureValidSelections();
          Storage.saveState();
          renderAll();
          U.showToast(cloned.length + " semestre(s) mesclado(s) com sucesso!", "success");
        }
      });
    }
    if (hasExisting && importedSemesters.length === 0 && hasTransport) {
      buttons.push({
        label: "Importar só transporte",
        className: "btn btn-secondary",
        id: "btnPortalImportTransportOnly",
        onClick: () => {
          ST.state.transport = importedTransport;
          Storage.saveState();
          renderAll();
          U.showToast("Dados de transporte e feriados importados mantendo seus semestres atuais!", "success");
        }
      });
    }
    buttons.push({
      label: hasExisting ? "Substituir tudo" : "Importar",
      className: "btn btn-primary",
      id: "btnPortalImportReplace",
      onClick: () => {
        ST.state.semesters = importedSemesters;
        ST.state.activeSemesterId = importedSemesters.length > 0 ? importedSemesters[0].id : null;
        if (importedTransport) {
          ST.state.transport = importedTransport;
        }
        if (importedCourseProgress) {
          ST.state.courseProgress = importedCourseProgress;
        }
        if (Array.isArray(importedCertificates)) {
          ST.state.certificates = importedCertificates;
          Storage.syncCourseProgressHoursFromCertificates(ST.state.courseProgress, ST.state.certificates);
        } else if (importedCourseProgress) {
          ST.state.certificates = Storage.buildLegacyCertificatesFromCourseProgress(importedCourseProgress);
          Storage.syncCourseProgressHoursFromCertificates(ST.state.courseProgress, ST.state.certificates);
        }
        if (importedEnrollmentPlanner) {
          ST.state.enrollmentPlanner = importedEnrollmentPlanner;
        }
        if (importedNewsPrefs) {
          ST.state.newsPrefs = importedNewsPrefs;
        }
        ST.resetTransientTabState();
        Storage.ensureValidSelections();
        Storage.saveState();
        renderAll();
        U.showToast("Backup restaurado com " + importedSemesters.length + " semestre(s)" + (importedTransport ? " e dados de transporte!" : "!"), "success");
      }
    });

    const replaceHintHtml = hasExisting
      ? (importedSemesters.length > 0
        ? '<div class="warning-box">Escolha <strong>Substituir tudo</strong> para trocar seus dados atuais pelo backup' + (hasTransport ? ' (incluindo cartões e feriados)' : '') + ', ou <strong>Mesclar semestres</strong> para somar apenas os semestres aos atuais.</div>'
        : '<div class="warning-box">Este backup não possui semestres cadastrados. Escolha <strong>Importar só transporte</strong> para manter seus semestres atuais, ou <strong>Substituir tudo</strong> para limpar os semestres atuais e restaurar apenas o backup.</div>')
      : '';

    U.openConfirmModal({
      title: "Importar Backup do Portal",
      bodyHtml:
        '<p style="margin:0;">Arquivo: <strong>' + U.escapeHtml(fileName) + '</strong></p>' +
        '<p style="margin:0;color:var(--text-secondary);">Encontrado(s) <strong style="color:var(--text-primary);">' + importedSemesters.length + ' semestre(s)</strong>, <strong style="color:var(--text-primary);">' + totalSubjects + ' matéria(s)</strong>' + (totalEvents > 0 ? ', <strong style="color:var(--text-primary);">' + totalEvents + ' evento(s)</strong>' : '') + certSummaryText + transportSummaryText + '.</p>' +
        replaceHintHtml,
      buttons
    });
  }

  function openLegacyImportDialog() {
    const localLegacySubjects = Storage.readLegacyLocalStorageSubjects();
    const hasLocal = localLegacySubjects.length > 0;

    const buttons = [{ label: "Cancelar", className: "btn btn-secondary" }];
    if (hasLocal) {
      buttons.push({
        label: "Importar do navegador (" + localLegacySubjects.length + ")",
        className: "btn btn-secondary",
        id: "btnImportLegacyLocal",
        onClick: () => {
          setTimeout(() => openLegacyConfirmModal("Dados salvos da Calculadora antiga", localLegacySubjects), 40);
        }
      });
    }
    buttons.push({
      label: "Selecionar arquivo .json",
      className: "btn btn-primary",
      id: "btnPickLegacyFile",
      onClick: () => {
        const input = document.getElementById("importLegacyFileInput");
        input.value = "";
        input.click();
      }
    });

    U.openConfirmModal({
      title: "Importar da Calculadora Antiga",
      bodyHtml:
        '<p style="margin:0;">Traga suas matérias e notas de um backup JSON exportado pela <code>calculadora-medias.html</code> mantendo provas, pontos extras, trabalhos vinculados e configurações.</p>' +
        (hasLocal
          ? '<div class="info-box">Detectamos <strong>' + localLegacySubjects.length + ' matéria(s)</strong> salvas neste navegador pela calculadora antiga! Você pode importá-las direto ou escolher um arquivo <code>.json</code>.</div>'
          : '<div class="info-box">Selecione o arquivo <code>.json</code> exportado da calculadora antiga. As matérias receberão valores padrão editáveis para carga horária (60h) e limite de faltas (25%).</div>'),
      buttons
    });
  }

  function handleLegacyImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = Storage.parseImportedFile(reader.result);
      if (result.kind === "invalid") {
        U.showToast(result.error, "error");
        return;
      }
      if (result.kind === "portal") {
        openPortalImportConfirmModal(file.name, result.semesters, result.transport, result.courseProgress, result.certificates, result.enrollmentPlanner, result.newsPrefs);
        return;
      }
      openLegacyConfirmModal(file.name, result.subjects);
    };
    reader.onerror = () => U.showToast("Erro ao ler o arquivo selecionado.", "error");
    reader.readAsText(file, "utf-8");
  }

  function openLegacyConfirmModal(sourceLabel, legacySubjects) {
    const totalEntries = legacySubjects.reduce((acc, s) => acc + (s.entries || []).length, 0);
    const activeSem = Storage.getActiveSemester();

    function applyLegacyImport(intoNewSemester) {
      const cloned = Storage.cloneSubjectsWithFreshIds(legacySubjects);
      // Give distinct nice colors
      const existingCount = (!intoNewSemester && activeSem) ? activeSem.subjects.length : 0;
      cloned.forEach((sub, idx) => {
        sub.color = U.SUBJECT_COLORS[(existingCount + idx) % U.SUBJECT_COLORS.length].hex;
      });

      if (intoNewSemester || !activeSem) {
        const year = new Date().getFullYear();
        const half = new Date().getMonth() < 6 ? 1 : 2;
        const semName = "Importado (" + year + "." + half + ")";
        const newSem = {
          id: U.generateId("sem"),
          name: semName,
          startDate: "",
          endDate: "",
          subjects: cloned,
          events: []
        };
        ST.state.semesters.push(newSem);
        ST.state.activeSemesterId = newSem.id;
      } else {
        activeSem.subjects = activeSem.subjects.concat(cloned);
      }

      ST.state.selectedGradeSubjectId = cloned[0].id;
      Storage.ensureValidSelections();
      Storage.saveState();
      renderAll();
      U.showToast(cloned.length + " matéria(s) importada(s) da calculadora antiga!", "success");
    }

    const buttons = [{ label: "Cancelar", className: "btn btn-secondary" }];
    if (activeSem) {
      buttons.push({
        label: 'Criar novo semestre',
        className: "btn btn-secondary",
        id: "btnLegacyNewSem",
        onClick: () => applyLegacyImport(true)
      });
      buttons.push({
        label: 'Adicionar em "' + activeSem.name + '"',
        className: "btn btn-primary",
        id: "btnLegacyActiveSem",
        onClick: () => applyLegacyImport(false)
      });
    } else {
      buttons.push({
        label: "Importar em novo semestre",
        className: "btn btn-primary",
        id: "btnLegacyNewSem",
        onClick: () => applyLegacyImport(true)
      });
    }

    U.openConfirmModal({
      title: "Confirmar Importação Legada",
      bodyHtml:
        '<p style="margin:0;">Origem: <strong>' + U.escapeHtml(sourceLabel) + '</strong></p>' +
        '<p style="margin:0;color:var(--text-secondary);">Encontrado(s) <strong style="color:var(--text-primary);">' + legacySubjects.length + ' matéria(s)</strong> e <strong style="color:var(--text-primary);">' + totalEntries + ' lançamento(s) de notas</strong>.</p>' +
        '<div class="info-box">Todas as provas, pesos, pontos extras e trabalhos vinculados serão preservados. Depois você poderá completar os horários semanais e carga horária de cada matéria.</div>',
      buttons
    });
  }

  // ============================
  // Demo Semester
  // ============================
  function loadDemoSemester() {
    const today = U.getTodayIso();
    const fisSubId = U.generateId("sub");
    const calcSubId = U.generateId("sub");
    const labSubId = U.generateId("sub");
    const algSubId = U.generateId("sub");
    const fisP1 = U.generateId("ent");
    const calcP1 = U.generateId("ent");
    const algP1 = U.generateId("ent");

    const demoSem = {
      id: U.generateId("sem"),
      name: "2026.2",
      startDate: U.addDaysIso(today, -45),
      endDate: U.addDaysIso(today, 65),
      subjects: [
        {
          id: fisSubId,
          name: "Física I",
          code: "FIS101",
          professor: "Prof. Ricardo",
          room: "Bloco B - 204",
          color: "#6366f1",
          workloadHours: 60,
          maxAbsencePercent: 25,
          defaultClassMinutes: 120,
          totalEvaluations: 3,
          minAverage: 5.0,
          capAtTen: true,
          schedules: [
            { id: U.generateId("sch"), day: 1, start: "08:00", end: "10:00" },
            { id: U.generateId("sch"), day: 3, start: "08:00", end: "10:00" }
          ],
          absences: [
            { id: U.generateId("abs"), date: today, durationMinutes: 120, scheduleLabel: "Segunda (08:00–10:00)", note: "" }
          ],
          entries: [
            { id: fisP1, type: "exam", title: "P1", value: 8.8, weight: 1 }
          ]
        },
        {
          id: calcSubId,
          name: "Cálculo I",
          code: "MAT102",
          professor: "Profa. Helena",
          room: "Bloco A - 108",
          color: "#10b981",
          workloadHours: 60,
          maxAbsencePercent: 25,
          defaultClassMinutes: 100,
          totalEvaluations: 3,
          minAverage: 5.0,
          capAtTen: true,
          schedules: [
            { id: U.generateId("sch"), day: 2, start: "10:00", end: "11:40" },
            { id: U.generateId("sch"), day: 4, start: "10:00", end: "11:40" }
          ],
          absences: [],
          entries: [
            { id: calcP1, type: "exam", title: "P1", value: 6.0, weight: 1 },
            { id: U.generateId("ent"), type: "work", workMode: "attach_exam", targetExamId: calcP1, title: "Lista P1", value: 1.0, weight: 1 },
            { id: U.generateId("ent"), type: "exam", title: "P2", value: 8.5, weight: 1 },
            { id: U.generateId("ent"), type: "extra_avg", title: "Ponto extra monitoria", value: 0.5 }
          ]
        },
        {
          id: labSubId,
          name: "Laboratório de Física",
          code: "FIS105",
          professor: "Prof. Marcos",
          room: "Lab. 03",
          color: "#f59e0b",
          workloadHours: 30,
          maxAbsencePercent: 25,
          defaultClassMinutes: 100,
          totalEvaluations: 3,
          minAverage: 5.0,
          capAtTen: true,
          schedules: [
            { id: U.generateId("sch"), day: 5, start: "14:00", end: "15:40" }
          ],
          absences: [
            { id: U.generateId("abs"), date: today, durationMinutes: 100, scheduleLabel: "Sexta (14:00–15:40)", note: "Consulta" },
            { id: U.generateId("abs"), date: today, durationMinutes: 100, scheduleLabel: "Sexta (14:00–15:40)", note: "" },
            { id: U.generateId("abs"), date: today, durationMinutes: 100, scheduleLabel: "Sexta (14:00–15:40)", note: "" }
          ],
          entries: [
            { id: U.generateId("ent"), type: "exam", title: "Relatório 1", value: 8.0, weight: 1 },
            { id: U.generateId("ent"), type: "work", workMode: "common", targetExamId: "", title: "Seminário", value: 9.0, weight: 1 }
          ]
        },
        {
          id: algSubId,
          name: "Algoritmos",
          code: "CMP110",
          professor: "Prof. André",
          room: "Lab. Info 2",
          color: "#0ea5e9",
          workloadHours: 45,
          maxAbsencePercent: 25,
          defaultClassMinutes: 100,
          totalEvaluations: 2,
          minAverage: 5.0,
          capAtTen: true,
          schedules: [
            { id: U.generateId("sch"), day: 1, start: "10:15", end: "11:55" },
            { id: U.generateId("sch"), day: 3, start: "10:15", end: "11:55" }
          ],
          absences: [],
          entries: [
            { id: algP1, type: "exam", title: "P1", value: 7.5, weight: 1 }
          ]
        }
      ],
      events: [
        {
          id: U.generateId("evt"),
          title: "Entrega Relatório 2 — Óptica",
          type: "assignment",
          subjectId: labSubId,
          date: U.addDaysIso(today, 1),
          time: "23:59",
          note: "Enviar PDF no AVA com gráficos de erro experimental.",
          completed: false
        },
        {
          id: U.generateId("evt"),
          title: "P2 Física I",
          type: "exam",
          subjectId: fisSubId,
          date: U.addDaysIso(today, 4),
          time: "08:00",
          note: "Leis de Newton, Trabalho e Energia. Pode levar formulário.",
          completed: false
        },
        {
          id: U.generateId("evt"),
          title: "Apresentação Projeto Final",
          type: "presentation",
          subjectId: algSubId,
          date: U.addDaysIso(today, 12),
          time: "10:15",
          note: "Demonstração ao vivo no Lab. Info 2.",
          completed: false
        },
        {
          id: U.generateId("evt"),
          title: "P1 Cálculo I",
          type: "exam",
          subjectId: calcSubId,
          date: U.addDaysIso(today, -15),
          time: "10:00",
          note: "Limites e Derivadas.",
          completed: true
        }
      ]
    };

    ST.state.semesters.push(demoSem);
    ST.state.activeSemesterId = demoSem.id;
    ST.state.selectedGradeSubjectId = demoSem.subjects[0].id;
    Storage.saveState();
    renderAll();
    U.showToast("Semestre demonstrativo 2026.2 carregado!", "success");
  }

  // ============================
  // Boot
  // ============================
  function registerWebManifestIfHttp() {
    if (window.location && (window.location.protocol === "http:" || window.location.protocol === "https:")) {
      if (!document.querySelector('link[rel="manifest"]')) {
        const link = document.createElement("link");
        link.rel = "manifest";
        link.href = "./manifest.json";
        document.head.appendChild(link);
      }
    }
  }

  let swUpdateReloading = false;
  let swUserRequestedUpdate = false;

  function showServiceWorkerUpdateToast(waitingWorker) {
    if (!waitingWorker) return;
    const container = document.getElementById("toastContainer");
    if (!container) return;
    if (document.getElementById("swUpdateToast")) return;

    const el = document.createElement("div");
    el.id = "swUpdateToast";
    el.className = "toast info toast-actionable";
    el.setAttribute("role", "status");
    el.innerHTML =
      '<div style="display:flex;align-items:center;gap:9px;min-width:0;">' +
        '<span style="width:8px;height:8px;border-radius:50%;background:#818cf8;flex-shrink:0;"></span>' +
        '<span>Nova versão do portal disponível</span>' +
      '</div>' +
      '<div class="toast-action-group">' +
        '<button type="button" class="toast-action-btn" id="btnApplySwUpdate">Atualizar</button>' +
        '<button type="button" class="toast-dismiss-btn" id="btnDismissSwUpdate" aria-label="Fechar aviso">×</button>' +
      '</div>';

    container.appendChild(el);

    const btnApply = el.querySelector("#btnApplySwUpdate");
    const btnDismiss = el.querySelector("#btnDismissSwUpdate");

    if (btnApply) {
      btnApply.addEventListener("click", () => {
        swUserRequestedUpdate = true;
        btnApply.disabled = true;
        btnApply.textContent = "Atualizando...";
        if (waitingWorker.state === "activated" || waitingWorker.state === "redundant") {
          if (!swUpdateReloading) {
            swUpdateReloading = true;
            window.location.reload();
          }
          return;
        }
        try {
          waitingWorker.postMessage({ type: "SKIP_WAITING" });
        } catch (err) {
          if (!swUpdateReloading) {
            swUpdateReloading = true;
            window.location.reload();
          }
        }
      });
    }

    if (btnDismiss) {
      btnDismiss.addEventListener("click", () => {
        el.remove();
      });
    }
  }

  function registerServiceWorker() {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    if (!window.location) return;
    const isSecureOrigin =
      window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (!isSecureOrigin) return;

    const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (swUpdateReloading) return;
      const existingToast = document.getElementById("swUpdateToast");
      if (existingToast) existingToast.remove();
      if (swUserRequestedUpdate) {
        swUpdateReloading = true;
        window.location.reload();
        return;
      }
      if (hadControllerAtBoot) {
        U.showToast("Portal atualizado para a versão mais recente.", "info");
      }
    });

    const doRegister = () => {
      navigator.serviceWorker
        .register("./sw.js", { scope: "./", updateViaCache: "none" })
        .then((registration) => {
          if (registration.waiting && navigator.serviceWorker.controller) {
            showServiceWorkerUpdateToast(registration.waiting);
          }

          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                showServiceWorkerUpdateToast(installing);
              }
            });
          });

          window.addEventListener("online", () => {
            registration.update().catch(() => {});
          });
        })
        .catch(() => {
          // Falha silenciosa (ex.: navegação privada restrita) — o app segue funcionando normalmente
        });
    };

    if (document.readyState === "complete") {
      doRegister();
    } else {
      window.addEventListener("load", doRegister, { once: true });
    }
  }

  function init() {
    registerWebManifestIfHttp();
    registerServiceWorker();
    Storage.loadState();
    ST.state.activeTab = "semesters";
    ST.uiState.semestersSubTab = "current";
    restoreSidebarPreference();

    // Desktop collapsible sidebar toggle
    const btnToggleSidebar = document.getElementById("btnToggleSidebar");
    if (btnToggleSidebar) {
      btnToggleSidebar.addEventListener("click", () => {
        applySidebarCollapsed(!document.body.classList.contains("sidebar-collapsed"), true);
      });
    }

    // Compact utilities & account menu popover
    const btnUtilitiesMenu = document.getElementById("btnUtilitiesMenu");
    const utilitiesMenuWrap = document.getElementById("utilitiesMenuWrap");
    if (btnUtilitiesMenu) {
      btnUtilitiesMenu.addEventListener("click", (e) => {
        e.stopPropagation();
        closeMobileNavSheet();
        toggleUtilitiesMenu();
      });
    }
    document.addEventListener("click", (e) => {
      if (utilitiesMenuWrap && !utilitiesMenuWrap.contains(e.target)) {
        closeUtilitiesMenu();
      }
    });

    // Mobile quick navigation sheet
    const btnMobileNavMore = document.getElementById("btnMobileNavMore");
    const mobileNavSheetBackdrop = document.getElementById("mobileNavSheetBackdrop");
    const btnCloseMobileNavSheet = document.getElementById("btnCloseMobileNavSheet");
    if (btnMobileNavMore) {
      btnMobileNavMore.addEventListener("click", () => {
        const isOpen = mobileNavSheetBackdrop && mobileNavSheetBackdrop.classList.contains("open");
        if (isOpen) closeMobileNavSheet();
        else openMobileNavSheet();
      });
    }
    if (btnCloseMobileNavSheet) {
      btnCloseMobileNavSheet.addEventListener("click", closeMobileNavSheet);
    }
    if (mobileNavSheetBackdrop) {
      mobileNavSheetBackdrop.addEventListener("click", (e) => {
        if (e.target === mobileNavSheetBackdrop) closeMobileNavSheet();
      });
    }

    // Global navigation buttons (desktop sidebar, mobile bottom nav & mobile sheet)
    document.querySelectorAll(".nav-tab[data-tab], .mobile-nav-item[data-tab], .mobile-sheet-item[data-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        const subTab = btn.getAttribute("data-subtab");
        setActiveTab(tab, subTab ? { subTab } : undefined);
      });
    });

    // Global semester quick select
    document.getElementById("globalSemesterSelect").addEventListener("change", (e) => {
      const nextId = e.target.value;
      if (nextId && nextId !== ST.state.activeSemesterId) {
        ST.state.activeSemesterId = nextId;
        ST.clearNewEntryDraft();
        Storage.ensureValidSelections();
        Storage.saveLocalUiPreferences();
        renderAll();
      }
    });

    // Backup buttons (inside compact utilities menu)
    document.getElementById("btnExportPortal").addEventListener("click", () => {
      closeUtilitiesMenu();
      Storage.exportPortalJson();
    });

    // Firebase Auth & Sync header controls
    const btnAuthGoogle = document.getElementById("btnAuthGoogle");
    if (btnAuthGoogle) {
      btnAuthGoogle.addEventListener("click", () => {
        // Dispara signInWithPopup sincronamente antes de fechar o popover (evita bloqueio de popup no Safari iOS)
        Storage.signInWithGoogle();
        closeUtilitiesMenu();
      });
    }
    const btnAuthSignOut = document.getElementById("btnAuthSignOut");
    if (btnAuthSignOut) {
      btnAuthSignOut.addEventListener("click", () => {
        closeUtilitiesMenu();
        Storage.signOutGoogle();
      });
    }
    const avatarEl = document.getElementById("authUserAvatar");
    const initialEl = document.getElementById("authUserInitial");
    if (avatarEl && initialEl) {
      avatarEl.addEventListener("error", () => {
        avatarEl.classList.add("hidden");
        initialEl.classList.remove("hidden");
      });
    }
    const trigAvatarEl = document.getElementById("utilitiesTriggerAvatar");
    const trigInitialEl = document.getElementById("utilitiesTriggerInitial");
    if (trigAvatarEl && trigInitialEl) {
      trigAvatarEl.addEventListener("error", () => {
        trigAvatarEl.classList.add("hidden");
        trigInitialEl.classList.remove("hidden");
      });
    }
    const syncWrap = document.getElementById("syncStatusWrap");
    if (syncWrap) {
      syncWrap.addEventListener("click", () => {
        const snap = Storage.getCloudSnapshot();
        if (snap && snap.hasConflictPending && typeof Storage.reopenCloudConflictModal === "function") {
          Storage.reopenCloudConflictModal();
        } else if (snap && snap.syncStatus === "error" && snap.user) {
          Storage.pushStateToCloud({ force: true, silent: false });
        }
      });
    }

    document.getElementById("btnImportPortal").addEventListener("click", () => {
      closeUtilitiesMenu();
      const input = document.getElementById("importPortalFileInput");
      input.value = "";
      input.click();
    });
    document.getElementById("importPortalFileInput").addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) handlePortalImportFile(e.target.files[0]);
    });

    document.getElementById("btnImportLegacy").addEventListener("click", () => {
      closeUtilitiesMenu();
      openLegacyImportDialog();
    });
    document.getElementById("importLegacyFileInput").addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) handleLegacyImportFile(e.target.files[0]);
    });

    // Modal close behaviors
    U.bindCloseModalButtons(document);
    document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
      let pointerDownTarget = null;
      backdrop.addEventListener("mousedown", (e) => {
        pointerDownTarget = e.target;
      });
      backdrop.addEventListener("click", (e) => {
        const startedInside = pointerDownTarget && pointerDownTarget !== backdrop;
        pointerDownTarget = null;
        if (e.target === backdrop && !startedInside) {
          U.closeModal(backdrop.id, "dismiss");
        }
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (e.defaultPrevented) return;
        // Fecha sempre a camada visual mais acima primeiro:
        // 1. Dropdown de autocomplete dentro de modal aberto
        const catalogDropdown = document.getElementById("subjectCatalogDropdown");
        if (catalogDropdown && !catalogDropdown.classList.contains("hidden")) {
          if (App.TabSemesters && typeof App.TabSemesters.closeCatalogDropdown === "function") {
            App.TabSemesters.closeCatalogDropdown();
          } else {
            catalogDropdown.classList.add("hidden");
          }
          e.preventDefault();
          return;
        }
        // 2. Modal mais acima na pilha (z-index: 100)
        if (U.closeTopModal()) {
          e.preventDefault();
          return;
        }
        // 3. Menu rápido mobile (z-index: 95)
        const sheet = document.getElementById("mobileNavSheetBackdrop");
        if (sheet && sheet.classList.contains("open")) {
          closeMobileNavSheet();
          e.preventDefault();
          return;
        }
        // 4. Popover "Mais" do cabeçalho (z-index: 80)
        const utilPop = document.getElementById("utilitiesMenuPopover");
        if (utilPop && !utilPop.classList.contains("hidden")) {
          const focusWasInside = utilPop.contains(document.activeElement);
          closeUtilitiesMenu();
          if (focusWasInside && U.canAutoFocusModalField()) {
            const trigger = document.getElementById("btnUtilitiesMenu");
            if (trigger) trigger.focus();
          }
          e.preventDefault();
        }
      }
    });

    // Static modal form listeners per module
    App.TabSemesters.initStaticModalListeners();
    App.TabAbsences.initStaticModalListeners();
    App.TabGrades.initStaticModalListeners();
    App.TabEvents.initStaticModalListeners();
    App.TabTransport.initStaticModalListeners();
    if (App.TabProgress && typeof App.TabProgress.initStaticModalListeners === "function") {
      App.TabProgress.initStaticModalListeners();
    }

    renderAll();

    // Carrega o feed estático em segundo plano para alimentar o badge de não lidas sem bloquear o boot
    if (App.TabNews && typeof App.TabNews.loadFeed === "function") {
      App.TabNews.loadFeed({ force: false });
    }

    // Centraliza autenticação Google e sincronização com Firestore no storage.js
    Storage.onSyncStateChange(renderAuthControls);
    Storage.initFirebaseSync();
  }

  App.setActiveTab = setActiveTab;
  App.openEnrollmentPlanner = openEnrollmentPlanner;
  App.renderAll = renderAll;
  App.renderTopbar = renderTopbar;
  App.updateNewsBadge = updateNewsBadge;
  App.renderActiveTab = renderActiveTab;
  App.openLegacyImportDialog = openLegacyImportDialog;
  App.loadDemoSemester = loadDemoSemester;

  init();
})();
