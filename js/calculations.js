(function () {
  "use strict";

  window.PortalApp = window.PortalApp || {};
  const U = window.PortalApp.Utils;
  const EPSILON = U.EPSILON;

  // ============================
  // Grades Calculation (with Prova Optativa & Smart Simulator)
  // ============================
  function calculateGrades(subject, simNextWeight) {
    const entries = subject.entries || [];
    const exams = entries.filter(e => e.type === "exam");
    const extraAvgEntries = entries.filter(e => e.type === "extra_avg");
    const attachedWorks = entries.filter(e => e.type === "work" && e.workMode === "attach_exam");
    const commonWorks = entries.filter(e => e.type === "work" && e.workMode === "common");
    const optativaEntry = entries.find(e => e.type === "optativa") || null;

    const attachedByExam = {};
    let totalAttachedBonus = 0;
    attachedWorks.forEach(w => {
      if (!attachedByExam[w.targetExamId]) attachedByExam[w.targetExamId] = [];
      attachedByExam[w.targetExamId].push(w);
      totalAttachedBonus += w.value;
    });

    let baseWeightedSum = 0;
    let totalWeight = 0;
    const examDetails = {};
    let lowestExam = null;

    exams.forEach(ex => {
      const linked = attachedByExam[ex.id] || [];
      const bonus = linked.reduce((acc, item) => acc + item.value, 0);
      const effective = ex.value + bonus;
      const weight = ex.weight > 0 ? ex.weight : 1;
      baseWeightedSum += effective * weight;
      totalWeight += weight;

      const det = {
        id: ex.id,
        title: ex.title,
        base: ex.value,
        bonus,
        effective,
        weight,
        linked,
        replacedByOptativa: false,
        optativaValue: null
      };
      examDetails[ex.id] = det;

      // Lowest effective exam; tie-breaker: highest weight (maximizes student benefit)
      if (
        !lowestExam ||
        effective < lowestExam.effective - EPSILON ||
        (Math.abs(effective - lowestExam.effective) <= EPSILON && weight > lowestExam.weight)
      ) {
        lowestExam = det;
      }
    });

    commonWorks.forEach(w => {
      const weight = w.weight > 0 ? w.weight : 1;
      baseWeightedSum += w.value * weight;
      totalWeight += weight;
    });

    // Apply Prova Optativa substitution (never increases divisor or launchedCount)
    let weightedSum = baseWeightedSum;
    let optativaApplied = false;
    let optativaUnused = false;
    let replacedExamId = null;

    if (optativaEntry) {
      if (lowestExam && optativaEntry.value > lowestExam.effective + EPSILON) {
        optativaApplied = true;
        replacedExamId = lowestExam.id;
        weightedSum = baseWeightedSum - (lowestExam.effective * lowestExam.weight) + (optativaEntry.value * lowestExam.weight);
        examDetails[lowestExam.id].replacedByOptativa = true;
        examDetails[lowestExam.id].optativaValue = optativaEntry.value;
      } else {
        optativaUnused = true;
      }
    }

    const plannedEvaluations = Math.max(1, Math.round(subject.totalEvaluations || 2));
    const launchedCount = exams.length + commonWorks.length;
    const remainingCount = Math.max(0, plannedEvaluations - launchedCount);
    const effectiveDivisor = totalWeight + remainingCount;

    const hasGradedItems = launchedCount > 0;
    const launchedAverage = totalWeight > 0 ? (weightedSum / totalWeight) : 0;
    const partialAverage = hasGradedItems ? (weightedSum / effectiveDivisor) : 0;
    const totalExtraAvg = extraAvgEntries.reduce((acc, item) => acc + item.value, 0);
    const hasAnyEntry = entries.length > 0;

    const rawFinal = hasGradedItems ? (partialAverage + totalExtraAvg) : 0;
    const isCapped = Boolean(hasGradedItems && subject.capAtTen && rawFinal > 10 + EPSILON);
    const finalAverage = hasGradedItems ? (subject.capAtTen ? Math.min(10, rawFinal) : rawFinal) : 0;

    const minAvg = subject.minAverage;
    let status = "neutral";
    let missing = 0;
    let surplus = 0;

    if (hasGradedItems) {
      if (finalAverage + EPSILON >= minAvg) {
        status = "approved";
        surplus = Math.max(0, finalAverage - minAvg);
      } else {
        missing = Math.max(0, minAvg - finalAverage);
        status = missing <= 1.0 + EPSILON ? "close" : "below";
      }
    }

    const pointsNeededTotal = Math.max(0, (minAvg - totalExtraAvg) * effectiveDivisor - weightedSum);

    // Extra / Next Exam Simulator
    const wNext = Number.isFinite(simNextWeight) && simNextWeight > 0 ? simNextWeight : 1;
    const simEvalCount = remainingCount >= 1 ? remainingCount : 1;
    const simTotalDivisor = totalWeight + simEvalCount * wNext;
    const neededTotalForSim = (minAvg - totalExtraAvg) * simTotalDivisor - weightedSum;
    const neededNext = neededTotalForSim / (simEvalCount * wNext);

    // Optativa Simulator (substituting the lowest effective exam, keeping its weight & current divisor)
    let optativaSim = null;
    if (lowestExam) {
      const sumWithoutLowest = baseWeightedSum - (lowestExam.effective * lowestExam.weight);
      const neededOptativa = ((minAvg - totalExtraAvg) * effectiveDivisor - sumWithoutLowest) / lowestExam.weight;
      const rawMaxWith10 = (sumWithoutLowest + 10 * lowestExam.weight) / effectiveDivisor + totalExtraAvg;
      const maxFinalWith10 = subject.capAtTen ? Math.min(10, rawMaxWith10) : rawMaxWith10;
      const baseFinalRaw = (baseWeightedSum / effectiveDivisor) + totalExtraAvg;
      const baseFinal = subject.capAtTen ? Math.min(10, baseFinalRaw) : baseFinalRaw;

      optativaSim = {
        targetExamId: lowestExam.id,
        targetExamTitle: lowestExam.title,
        targetExamEffective: lowestExam.effective,
        targetExamWeight: lowestExam.weight,
        needed: neededOptativa,
        canReachMin: neededOptativa <= 10 + EPSILON,
        alreadyApprovedBase: baseFinal + EPSILON >= minAvg,
        maxFinalWith10
      };
    }

    const shouldDefaultToOptativa = Boolean(
      lowestExam &&
      status !== "approved" &&
      remainingCount === 0 &&
      !optativaEntry
    );

    return {
      hasAnyEntry,
      hasGradedItems,
      examCount: exams.length,
      commonWorkCount: commonWorks.length,
      attachedWorkCount: attachedWorks.length,
      extraAvgCount: extraAvgEntries.length,
      hasOptativa: Boolean(optativaEntry),
      optativaEntry,
      optativaApplied,
      optativaUnused,
      replacedExamId,
      lowestExam,
      plannedEvaluations,
      launchedCount,
      remainingCount,
      totalWeight,
      effectiveDivisor,
      baseWeightedSum,
      weightedSum,
      launchedAverage,
      partialAverage,
      totalExtraAvg,
      totalAttachedBonus,
      rawFinal,
      finalAverage,
      isCapped,
      minAvg,
      status,
      missing,
      surplus,
      pointsNeededTotal,
      examDetails,
      simWeight: wNext,
      simEvalCount,
      neededTotalForSim,
      neededNext,
      optativaSim,
      shouldDefaultToOptativa
    };
  }

  // ============================
  // Absences Calculation (Real Minutes -> Classes)
  // ============================
  function calculateAbsences(subject) {
    const workloadHours = Math.max(1, Number(subject.workloadHours) || 60);
    const maxAbsencePercent = Number.isFinite(Number(subject.maxAbsencePercent))
      ? Math.max(0, Math.min(100, Number(subject.maxAbsencePercent)))
      : 25;

    const totalWorkloadMinutes = Math.round(workloadHours * 60);
    const maxAllowedMinutes = Math.floor(totalWorkloadMinutes * (maxAbsencePercent / 100) + EPSILON);

    const schedules = (subject.schedules || []).map(sch => {
      const startMin = U.timeToMinutes(sch.start);
      const endMin = U.timeToMinutes(sch.end);
      const dur = Number.isFinite(startMin) && Number.isFinite(endMin) ? (endMin - startMin) : 0;
      return Object.assign({}, sch, { startMin, endMin, durationMinutes: dur });
    }).filter(s => s.durationMinutes > 0);

    const durationFreq = {};
    schedules.forEach(s => {
      durationFreq[s.durationMinutes] = (durationFreq[s.durationMinutes] || 0) + 1;
    });
    const uniqueDurations = Object.keys(durationFreq).map(Number).sort((a, b) => a - b);

    // Reference class duration: most frequent schedule block duration, or defaultClassMinutes fallback (100 min = 1h40)
    let refClassMinutes = Number(subject.defaultClassMinutes) > 0 ? Math.round(Number(subject.defaultClassMinutes)) : 100;
    let durationSource = "default";
    if (schedules.length > 0) {
      let bestDur = schedules[0].durationMinutes;
      let bestCount = durationFreq[bestDur] || 0;
      uniqueDurations.forEach(d => {
        if ((durationFreq[d] || 0) > bestCount) {
          bestDur = d;
          bestCount = durationFreq[d];
        }
      });
      refClassMinutes = bestDur;
      durationSource = "schedule";
    }

    const absences = subject.absences || [];
    const usedMinutes = absences.reduce((acc, a) => acc + (Math.round(Number(a.durationMinutes)) || 0), 0);
    const remainingMinutes = maxAllowedMinutes - usedMinutes;

    const maxClasses = refClassMinutes > 0 ? Math.floor(maxAllowedMinutes / refClassMinutes) : 0;
    const remainingClasses = remainingMinutes < 0
      ? -1
      : (refClassMinutes > 0 ? Math.floor(remainingMinutes / refClassMinutes) : 0);

    const percentUsed = maxAllowedMinutes > 0
      ? (usedMinutes / maxAllowedMinutes) * 100
      : (usedMinutes > 0 ? 100 : 0);

    const perDurationBreakdown = uniqueDurations.map(d => ({
      durationMinutes: d,
      maxClasses: Math.floor(maxAllowedMinutes / d),
      remainingClasses: remainingMinutes < 0 ? 0 : Math.floor(remainingMinutes / d)
    }));

    const minScheduleMinutes = uniqueDurations.length > 0 ? uniqueDurations[0] : refClassMinutes;
    const canStillMissShorterClass = minScheduleMinutes > 0 && remainingMinutes >= minScheduleMinutes;
    const isFailed = usedMinutes > maxAllowedMinutes + EPSILON;
    let status = "safe";
    let statusLabel = "Seguro";

    if (isFailed) {
      status = "danger";
      statusLabel = "Reprovado por falta";
    } else if (remainingClasses <= 0) {
      if (canStillMissShorterClass) {
        status = "warning";
        statusLabel = "Atenção";
      } else {
        status = "danger";
        statusLabel = "No limite (0 faltas)";
      }
    } else if (remainingClasses === 1 && usedMinutes > 0) {
      status = "danger";
      statusLabel = "Última falta!";
    } else if (percentUsed > 60 + EPSILON) {
      status = "warning";
      statusLabel = "Atenção";
    } else {
      status = "safe";
      statusLabel = "Seguro";
    }

    return {
      workloadHours,
      maxAbsencePercent,
      totalWorkloadMinutes,
      maxAllowedMinutes,
      refClassMinutes,
      durationSource,
      hasMixedDurations: uniqueDurations.length > 1,
      perDurationBreakdown,
      schedules,
      absenceCount: absences.length,
      usedMinutes,
      remainingMinutes,
      maxClasses,
      remainingClasses,
      percentUsed,
      isFailed,
      status,
      statusLabel
    };
  }

  // ============================
  // Schedule Conflict Detection & Timetable Layout
  // ============================
  function detectScheduleConflicts(subjects) {
    const blocksByDay = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    const conflicts = [];
    const conflictBlockIds = new Set();

    (subjects || []).forEach(sub => {
      (sub.schedules || []).forEach(sch => {
        const startMin = U.timeToMinutes(sch.start);
        const endMin = U.timeToMinutes(sch.end);
        if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) return;
        if (!blocksByDay[sch.day]) return;
        blocksByDay[sch.day].push({
          blockId: sch.id,
          subjectId: sub.id,
          subjectName: sub.name,
          subjectCode: sub.code || "",
          professor: sub.professor || "",
          room: sub.room || "",
          color: sub.color || "#6366f1",
          day: sch.day,
          start: sch.start,
          end: sch.end,
          startMin,
          endMin,
          durationMinutes: endMin - startMin,
          hasConflict: false,
          colIndex: 0,
          colTotal: 1
        });
      });
    });

    Object.keys(blocksByDay).forEach(dayKey => {
      const list = blocksByDay[dayKey];
      list.sort((a, b) => (a.startMin - b.startMin) || (a.endMin - b.endMin));

      // Pairwise overlap detection
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (a.startMin < b.endMin && b.startMin < a.endMin) {
            a.hasConflict = true;
            b.hasConflict = true;
            conflictBlockIds.add(a.blockId);
            conflictBlockIds.add(b.blockId);
            conflicts.push({
              day: Number(dayKey),
              a,
              b,
              overlapStart: Math.max(a.startMin, b.startMin),
              overlapEnd: Math.min(a.endMin, b.endMin)
            });
          }
        }
      }

      // Assign side-by-side layout columns for overlapping clusters
      let cluster = [];
      let clusterEnd = -1;

      function flushCluster() {
        if (!cluster.length) return;
        const colEnds = [];
        cluster.forEach(item => {
          let placedCol = -1;
          for (let c = 0; c < colEnds.length; c++) {
            if (colEnds[c] <= item.startMin) {
              placedCol = c;
              colEnds[c] = item.endMin;
              break;
            }
          }
          if (placedCol === -1) {
            placedCol = colEnds.length;
            colEnds.push(item.endMin);
          }
          item.colIndex = placedCol;
        });
        const totalCols = Math.max(1, colEnds.length);
        cluster.forEach(item => { item.colTotal = totalCols; });
        cluster = [];
        clusterEnd = -1;
      }

      list.forEach(item => {
        if (!cluster.length || item.startMin < clusterEnd) {
          cluster.push(item);
          clusterEnd = Math.max(clusterEnd, item.endMin);
        } else {
          flushCluster();
          cluster.push(item);
          clusterEnd = item.endMin;
        }
      });
      flushCluster();
    });

    return {
      blocksByDay,
      conflicts,
      conflictBlockIds
    };
  }

  function calculateSemesterSummary(semester) {
    const subjects = semester ? (semester.subjects || []) : [];
    let totalWorkloadHours = 0;
    let approvedCount = 0;
    let belowAvgCount = 0;
    let noGradeCount = 0;
    let absenceSafeCount = 0;
    let absenceWarningCount = 0;
    let absenceDangerCount = 0;
    let totalAbsencesLogged = 0;
    const gradesById = {};
    const absencesById = {};

    subjects.forEach(sub => {
      totalWorkloadHours += Number(sub.workloadHours) || 0;
      const g = calculateGrades(sub);
      gradesById[sub.id] = g;
      if (g.status === "approved") approvedCount++;
      else if (g.status === "below" || g.status === "close") belowAvgCount++;
      else noGradeCount++;

      const a = calculateAbsences(sub);
      absencesById[sub.id] = a;
      totalAbsencesLogged += a.absenceCount;
      if (a.status === "danger") absenceDangerCount++;
      else if (a.status === "warning") absenceWarningCount++;
      else absenceSafeCount++;
    });

    const scheduleInfo = detectScheduleConflicts(subjects);

    return {
      subjectCount: subjects.length,
      totalWorkloadHours,
      approvedCount,
      belowAvgCount,
      noGradeCount,
      absenceSafeCount,
      absenceWarningCount,
      absenceDangerCount,
      totalAbsencesLogged,
      conflictCount: scheduleInfo.conflicts.length,
      scheduleInfo,
      gradesById,
      absencesById
    };
  }

  // ============================
  // Semester Period Progress (Dates & Countdown)
  // ============================
  function calculateSemesterPeriod(semester, todayIso) {
    const today = todayIso || U.getTodayIso();
    const startDate = semester && typeof semester.startDate === "string" ? semester.startDate.trim() : "";
    const endDate = semester && typeof semester.endDate === "string" ? semester.endDate.trim() : "";

    if (!U.isValidIsoDate(startDate) || !U.isValidIsoDate(endDate)) {
      return { hasDates: false, status: "unset", startDate: "", endDate: "" };
    }

    const spanDays = U.diffDaysIso(startDate, endDate);
    if (!Number.isFinite(spanDays) || spanDays < 0) {
      return { hasDates: false, status: "unset", startDate: "", endDate: "" };
    }

    const totalDays = spanDays + 1;
    const diffStartToToday = U.diffDaysIso(startDate, today);
    const diffTodayToEnd = U.diffDaysIso(today, endDate);

    if (diffStartToToday < 0) {
      const daysUntilStart = -diffStartToToday;
      return {
        hasDates: true,
        status: "upcoming",
        startDate,
        endDate,
        totalDays,
        elapsedDays: 0,
        daysRemaining: totalDays,
        daysUntilStart,
        daysSinceEnd: 0,
        percent: 0,
        headline: daysUntilStart === 1 ? "Começa em 1 dia" : "Começa em " + daysUntilStart + " dias"
      };
    }

    if (diffTodayToEnd < 0) {
      const daysSinceEnd = -diffTodayToEnd;
      return {
        hasDates: true,
        status: "ended",
        startDate,
        endDate,
        totalDays,
        elapsedDays: totalDays,
        daysRemaining: 0,
        daysUntilStart: 0,
        daysSinceEnd,
        percent: 100,
        headline: "Período encerrado"
      };
    }

    const elapsedDays = diffStartToToday + 1;
    const daysRemaining = diffTodayToEnd;
    const percent = Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100));
    const headline = daysRemaining === 0
      ? "Último dia do período!"
      : (daysRemaining === 1
        ? "Falta 1 dia para o fim do período"
        : "Faltam " + daysRemaining + " dias para o fim do período");

    return {
      hasDates: true,
      status: "active",
      startDate,
      endDate,
      totalDays,
      elapsedDays,
      daysRemaining,
      daysUntilStart: 0,
      daysSinceEnd: 0,
      percent,
      headline
    };
  }

  // ============================
  // CR (Coeficiente de Rendimento) Calculation
  // ============================
  function calculateCR(subjectWrappers, gradesCacheById) {
    let weightedSum = 0;
    let totalWorkload = 0;
    let includedCount = 0;
    const items = [];

    (subjectWrappers || []).forEach(wrap => {
      const sub = wrap.subject;
      if (!sub) return;
      const g = (gradesCacheById && gradesCacheById[sub.id]) || calculateGrades(sub);
      const workloadHours = Math.max(0, Number(sub.workloadHours) || 0);
      const included = Boolean(g.hasGradedItems && workloadHours > 0);
      const contribution = included ? (g.finalAverage * workloadHours) : 0;

      if (included) {
        weightedSum += contribution;
        totalWorkload += workloadHours;
        includedCount++;
      }

      items.push({
        semesterId: wrap.semesterId || "",
        semesterName: wrap.semesterName || "",
        subjectId: sub.id,
        name: sub.name,
        code: sub.code || "",
        color: sub.color || "#6366f1",
        workloadHours,
        finalAverage: g.hasGradedItems ? g.finalAverage : null,
        contribution,
        weightPct: 0,
        included,
        status: g.status,
        optativaApplied: g.optativaApplied,
        isCapped: g.isCapped
      });
    });

    items.forEach(item => {
      item.weightPct = item.included && totalWorkload > 0
        ? (item.workloadHours / totalWorkload) * 100
        : 0;
    });

    return {
      cr: totalWorkload > 0 ? (weightedSum / totalWorkload) : null,
      includedCount,
      totalCount: items.length,
      totalWorkload,
      weightedSum,
      items
    };
  }

  function calculateSemesterCR(semester, gradesCacheById) {
    const wrappers = semester
      ? (semester.subjects || []).map(sub => ({
          subject: sub,
          semesterId: semester.id,
          semesterName: semester.name
        }))
      : [];
    const res = calculateCR(wrappers, gradesCacheById);
    res.semesterCount = semester ? 1 : 0;
    return res;
  }

  function calculateCumulativeCR(semesters, gradesCacheById) {
    const wrappers = [];
    const list = Array.isArray(semesters) ? semesters : [];
    list.forEach(sem => {
      (sem.subjects || []).forEach(sub => {
        wrappers.push({
          subject: sub,
          semesterId: sem.id,
          semesterName: sem.name
        });
      });
    });
    const res = calculateCR(wrappers, gradesCacheById);
    res.semesterCount = list.length;
    return res;
  }

  // ============================
  // Events / Deadlines Evaluation & Sorting
  // ============================
  function evaluateEventStatus(event, todayIso) {
    const today = todayIso || U.getTodayIso();
    const daysDiff = U.diffDaysIso(today, event.date);

    if (event.completed) {
      return {
        urgency: "completed",
        badgeText: "Concluído",
        detailText: "",
        daysDiff
      };
    }

    if (!Number.isFinite(daysDiff)) {
      return {
        urgency: "upcoming",
        badgeText: "Agendado",
        detailText: "",
        daysDiff: 0
      };
    }

    if (daysDiff < 0) {
      const late = Math.abs(daysDiff);
      return {
        urgency: "overdue",
        badgeText: "Atrasado",
        detailText: late === 1 ? "1 dia atrás" : late + " dias atrás",
        daysDiff
      };
    }

    if (daysDiff === 0) {
      return {
        urgency: "today",
        badgeText: "Hoje",
        detailText: "Acontece hoje",
        daysDiff
      };
    }

    if (daysDiff === 1) {
      return {
        urgency: "tomorrow",
        badgeText: "Amanhã",
        detailText: "Acontece amanhã",
        daysDiff
      };
    }

    if (daysDiff <= 7) {
      return {
        urgency: "soon",
        badgeText: "Em " + daysDiff + " dias",
        detailText: "Nos próximos 7 dias",
        daysDiff
      };
    }

    return {
      urgency: "upcoming",
      badgeText: "Em " + daysDiff + " dias",
      detailText: "",
      daysDiff
    };
  }

  function sortEventsChronologically(events) {
    return (events || []).slice().sort((a, b) => {
      const dateCmp = String(a.date || "").localeCompare(String(b.date || ""));
      if (dateCmp !== 0) return dateCmp;
      const timeA = a.time || "99:99";
      const timeB = b.time || "99:99";
      const timeCmp = timeA.localeCompare(timeB);
      if (timeCmp !== 0) return timeCmp;
      return String(a.title || "").localeCompare(String(b.title || ""), "pt-BR");
    });
  }

  function getSemesterEventsSummary(semester, todayIso) {
    const today = todayIso || U.getTodayIso();
    const subjects = semester ? (semester.subjects || []) : [];
    const subjectById = {};
    subjects.forEach(s => { subjectById[s.id] = s; });

    const sorted = sortEventsChronologically(semester ? (semester.events || []) : []);
    const enriched = sorted.map(ev => ({
      event: ev,
      subject: ev.subjectId ? (subjectById[ev.subjectId] || null) : null,
      statusInfo: evaluateEventStatus(ev, today)
    }));

    let pendingCount = 0;
    let completedCount = 0;
    let overdueCount = 0;
    let todayCount = 0;
    let tomorrowCount = 0;
    let soonCount = 0;
    let urgentCount = 0;
    const upcomingPending = [];

    enriched.forEach(item => {
      const st = item.statusInfo;
      if (item.event.completed) {
        completedCount++;
      } else {
        pendingCount++;
        upcomingPending.push(item);
        if (st.urgency === "overdue") {
          overdueCount++;
          urgentCount++;
        } else if (st.urgency === "today") {
          todayCount++;
          urgentCount++;
          soonCount++;
        } else if (st.urgency === "tomorrow") {
          tomorrowCount++;
          urgentCount++;
          soonCount++;
        } else if (st.urgency === "soon") {
          soonCount++;
        }
      }
    });

    return {
      totalCount: enriched.length,
      pendingCount,
      completedCount,
      overdueCount,
      todayCount,
      tomorrowCount,
      soonCount,
      urgentCount,
      allEvents: enriched,
      upcomingPending,
      nextPendingSlice: upcomingPending.slice(0, 5)
    };
  }

  // ============================
  // Transport & Holidays Engine (UTC-safe)
  // ============================
  function getSemesterClassWeekdays(semester) {
    const daySet = new Set();
    const subjects = semester && Array.isArray(semester.subjects) ? semester.subjects : [];
    subjects.forEach(sub => {
      (sub.schedules || []).forEach(sch => {
        const d = parseInt(sch.day, 10);
        if (Number.isFinite(d) && d >= 1 && d <= 6) daySet.add(d);
      });
    });
    return Array.from(daySet).sort((a, b) => a - b);
  }

  function buildNoClassHolidayMap(holidays) {
    const map = {};
    (holidays || []).forEach(h => {
      if (!h || !h.noClass || !U.isValidIsoDate(h.date)) return;
      if (!map[h.date]) map[h.date] = [];
      map[h.date].push(h);
    });
    return map;
  }

  function getTransportDailySummary(transport) {
    const cards = transport && Array.isArray(transport.cards) ? transport.cards : [];
    const legs = transport && Array.isArray(transport.legs) ? transport.legs : [];
    const legsByCard = {};
    cards.forEach(c => { legsByCard[c.id] = []; });
    legs.forEach(l => {
      if (!legsByCard[l.cardId]) legsByCard[l.cardId] = [];
      legsByCard[l.cardId].push(l);
    });

    let totalDailyCost = 0;
    let activeCardsCount = 0;
    let activeLegsCount = 0;

    const cardItems = cards.map(card => {
      const cardLegs = legsByCard[card.id] || [];
      const activeCardLegs = cardLegs.filter(l => l.active);
      const rawCardDaily = U.roundCurrency(
        activeCardLegs.reduce((acc, l) => acc + (Number(l.fare) || 0), 0)
      );
      const effectiveDaily = card.active ? rawCardDaily : 0;
      if (card.active) {
        activeCardsCount++;
        activeLegsCount += activeCardLegs.length;
        totalDailyCost = U.roundCurrency(totalDailyCost + effectiveDaily);
      }
      return {
        card,
        legs: cardLegs,
        activeLegs: activeCardLegs,
        rawDailyCost: rawCardDaily,
        dailyCost: effectiveDaily
      };
    });

    return {
      cards: cardItems,
      totalDailyCost,
      activeCardsCount,
      activeLegsCount
    };
  }

  function getTransportLowBalanceCount(transport) {
    const daily = getTransportDailySummary(transport);
    let lowCount = 0;
    daily.cards.forEach(item => {
      if (!item.card.active || item.dailyCost <= EPSILON) return;
      const balance = U.roundCurrency(Number(item.card.balance) || 0);
      const daysCovered = balance >= item.dailyCost - EPSILON
        ? Math.floor((balance + EPSILON) / item.dailyCost)
        : 0;
      if (daysCovered <= 3) lowCount++;
    });
    return lowCount;
  }

  function resolveTransportPeriodRange(mode, opts, activeSemester, todayIso) {
    const today = todayIso || U.getTodayIso();
    const o = opts || {};

    if (mode === "specific_month") {
      const todayParts = U.isValidIsoDate(today) ? today.split("-").map(Number) : null;
      const cur = todayParts ? { year: todayParts[0], month: todayParts[1] } : U.getCurrentYearMonth();
      const y = parseInt(o.monthYear, 10) || cur.year;
      const m = parseInt(o.monthNum, 10) || cur.month;
      const range = U.getMonthRangeIso(y, m);
      if (!range) {
        return { valid: false, mode, label: "Mês específico", startDate: "", endDate: "", warning: "Selecione um mês e ano válidos." };
      }
      const mName = U.MONTH_NAMES[m - 1] || String(m);
      return {
        valid: true,
        mode,
        label: mName + "/" + y,
        startDate: range.startDate,
        endDate: range.endDate,
        warning: ""
      };
    }

    if (mode === "rest_of_semester") {
      if (!activeSemester || !U.isValidIsoDate(activeSemester.startDate) || !U.isValidIsoDate(activeSemester.endDate)) {
        return {
          valid: false,
          mode,
          label: "Restante do semestre",
          startDate: "",
          endDate: "",
          needsSemesterDates: true,
          warning: "Defina as datas de início e fim do semestre ativo para usar este atalho."
        };
      }
      if (U.diffDaysIso(today, activeSemester.endDate) < 0) {
        return {
          valid: true,
          mode,
          label: "Restante de " + activeSemester.name,
          startDate: activeSemester.endDate,
          endDate: activeSemester.endDate,
          emptyReason: "O semestre " + activeSemester.name + " já foi encerrado em " + U.formatDateBr(activeSemester.endDate) + ".",
          forceZero: true,
          warning: ""
        };
      }
      const start = U.diffDaysIso(today, activeSemester.startDate) > 0 ? activeSemester.startDate : today;
      return {
        valid: true,
        mode,
        label: "Restante de " + activeSemester.name,
        startDate: start,
        endDate: activeSemester.endDate,
        warning: ""
      };
    }

    if (mode === "full_semester") {
      if (!activeSemester || !U.isValidIsoDate(activeSemester.startDate) || !U.isValidIsoDate(activeSemester.endDate)) {
        return {
          valid: false,
          mode,
          label: "Semestre completo",
          startDate: "",
          endDate: "",
          needsSemesterDates: true,
          warning: "Defina as datas de início e fim do semestre ativo para calcular o semestre completo."
        };
      }
      return {
        valid: true,
        mode,
        label: "Semestre " + activeSemester.name,
        startDate: activeSemester.startDate,
        endDate: activeSemester.endDate,
        warning: ""
      };
    }

    if (mode === "custom") {
      const startDate = typeof o.customStart === "string" ? o.customStart.trim() : "";
      const endDate = typeof o.customEnd === "string" ? o.customEnd.trim() : "";
      if (!U.isValidIsoDate(startDate) || !U.isValidIsoDate(endDate)) {
        return { valid: false, mode, label: "Personalizado", startDate, endDate, warning: "Informe datas de início e fim válidas." };
      }
      const diff = U.diffDaysIso(startDate, endDate);
      if (diff < 0) {
        return { valid: false, mode, label: "Personalizado", startDate, endDate, warning: "A data final deve ser igual ou posterior à data inicial." };
      }
      if (diff > 3660) {
        return { valid: false, mode, label: "Personalizado", startDate, endDate, warning: "O intervalo máximo suportado é de 10 anos." };
      }
      return {
        valid: true,
        mode,
        label: U.formatDateBr(startDate) + " a " + U.formatDateBr(endDate),
        startDate,
        endDate,
        warning: ""
      };
    }

    // Default: "rest_of_month"
    const parts = today.split("-").map(Number);
    const monthRange = U.getMonthRangeIso(parts[0], parts[1]);
    const mName = U.MONTH_NAMES[parts[1] - 1] || "";
    return {
      valid: true,
      mode: "rest_of_month",
      label: "Restante de " + mName + "/" + parts[0],
      startDate: today,
      endDate: monthRange ? monthRange.endDate : today,
      warning: ""
    };
  }

  function calculateTransportPeriod(transport, classWeekdays, startDate, endDate, forceZero) {
    const daily = getTransportDailySummary(transport);
    const weekdaySet = new Set((classWeekdays || []).map(Number).filter(d => d >= 1 && d <= 6));
    const noClassMap = buildNoClassHolidayMap(transport ? transport.holidays : []);

    const classDates = [];
    const discountedHolidays = [];
    const weekdayCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };

    if (!forceZero && U.isValidIsoDate(startDate) && U.isValidIsoDate(endDate) && weekdaySet.size > 0) {
      const span = U.diffDaysIso(startDate, endDate);
      if (Number.isFinite(span) && span >= 0 && span <= 3660) {
        const startParts = startDate.split("-").map(Number);
        const startUtc = Date.UTC(startParts[0], startParts[1] - 1, startParts[2]);

        for (let offset = 0; offset <= span; offset++) {
          const dt = new Date(startUtc + offset * 86400000);
          const weekday = dt.getUTCDay();
          if (!weekdaySet.has(weekday)) continue;

          const y = dt.getUTCFullYear();
          const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
          const d = String(dt.getUTCDate()).padStart(2, "0");
          const iso = y + "-" + m + "-" + d;

          if (noClassMap[iso] && noClassMap[iso].length > 0) {
            discountedHolidays.push({
              date: iso,
              weekday,
              weekdayShort: U.getDayShort(weekday),
              holidays: noClassMap[iso]
            });
          } else {
            classDates.push(iso);
            weekdayCounts[weekday] = (weekdayCounts[weekday] || 0) + 1;
          }
        }
      }
    }

    const classDaysCount = classDates.length;
    const totalPeriodCost = U.roundCurrency(classDaysCount * daily.totalDailyCost);
    const cardBreakdowns = daily.cards.map(item => ({
      card: item.card,
      legs: item.legs,
      activeLegs: item.activeLegs,
      rawDailyCost: item.rawDailyCost,
      dailyCost: item.dailyCost,
      periodCost: U.roundCurrency(classDaysCount * item.dailyCost)
    }));

    return {
      startDate,
      endDate,
      classDaysCount,
      potentialClassDaysCount: classDaysCount + discountedHolidays.length,
      classDates,
      weekdayCounts,
      discountedHolidays,
      totalDailyCost: daily.totalDailyCost,
      totalPeriodCost,
      activeCardsCount: daily.activeCardsCount,
      activeLegsCount: daily.activeLegsCount,
      cardBreakdowns
    };
  }

  function calculateCardAutonomy(card, cardDailyCost, classWeekdays, noClassMap, todayIso, periodCardCost, skipHorizon) {
    const balance = U.roundCurrency(Number(card.balance) || 0);
    const neededToRecharge = U.roundCurrency(Math.max(0, (periodCardCost || 0) - balance));
    const surplusForPeriod = U.roundCurrency(Math.max(0, balance - (periodCardCost || 0)));

    if (!card.active || cardDailyCost <= EPSILON) {
      return {
        cardId: card.id,
        balance,
        dailyCost: cardDailyCost,
        daysCovered: null,
        leftoverAfterFullDays: balance,
        coveredUntilDate: null,
        exceededHorizon: false,
        neededToRecharge: 0,
        surplusForPeriod: balance,
        alertLevel: "inactive",
        isLowBalance: false
      };
    }

    const daysCovered = balance >= cardDailyCost - EPSILON
      ? Math.floor((balance + EPSILON) / cardDailyCost)
      : 0;
    const leftoverAfterFullDays = U.roundCurrency(Math.max(0, balance - daysCovered * cardDailyCost));

    let coveredUntilDate = null;
    let exceededHorizon = false;
    const weekdaySet = new Set((classWeekdays || []).map(Number).filter(d => d >= 1 && d <= 6));

    if (!skipHorizon && daysCovered > 0 && weekdaySet.size > 0 && U.isValidIsoDate(todayIso)) {
      const parts = todayIso.split("-").map(Number);
      const startUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
      const MAX_HORIZON_DAYS = 730;
      let counted = 0;

      for (let offset = 0; offset <= MAX_HORIZON_DAYS; offset++) {
        const dt = new Date(startUtc + offset * 86400000);
        const wd = dt.getUTCDay();
        if (!weekdaySet.has(wd)) continue;
        const iso = dt.getUTCFullYear() + "-" +
          String(dt.getUTCMonth() + 1).padStart(2, "0") + "-" +
          String(dt.getUTCDate()).padStart(2, "0");
        if (noClassMap[iso] && noClassMap[iso].length > 0) continue;

        counted++;
        if (counted === daysCovered) {
          coveredUntilDate = iso;
          break;
        }
      }
      if (counted < daysCovered) {
        exceededHorizon = true;
      }
    }

    let alertLevel = "safe";
    if (daysCovered <= 1) alertLevel = "danger";
    else if (daysCovered <= 3) alertLevel = "warning";

    return {
      cardId: card.id,
      balance,
      dailyCost: cardDailyCost,
      daysCovered,
      leftoverAfterFullDays,
      coveredUntilDate,
      exceededHorizon,
      neededToRecharge,
      surplusForPeriod,
      alertLevel,
      isLowBalance: daysCovered <= 3
    };
  }

  function calculateTransportOverview(transport, activeSemester, options) {
    const opts = options || {};
    const today = opts.todayIso || U.getTodayIso();
    const safeTransport = transport || { monthlyAllowance: 0, cards: [], legs: [], holidays: [] };

    const scheduleWeekdays = getSemesterClassWeekdays(activeSemester);
    const usingManualDays = Boolean(opts.manualDaysEnabled);
    const activeWeekdays = usingManualDays
      ? (opts.manualDays || []).map(Number).filter(d => d >= 1 && d <= 6).sort((a, b) => a - b)
      : scheduleWeekdays;

    const range = resolveTransportPeriodRange(
      opts.periodMode || "rest_of_month",
      opts,
      activeSemester,
      today
    );

    const period = range.valid
      ? calculateTransportPeriod(safeTransport, activeWeekdays, range.startDate, range.endDate, range.forceZero)
      : calculateTransportPeriod(safeTransport, activeWeekdays, "", "", true);

    const noClassMap = buildNoClassHolidayMap(safeTransport.holidays);

    let lowBalanceCount = 0;
    let dangerBalanceCount = 0;
    let totalNeededToRecharge = 0;
    let totalBalance = 0;

    const skipHorizon = Boolean(opts.skipAutonomyHorizon);
    const cardsReport = period.cardBreakdowns.map(item => {
      const autonomy = calculateCardAutonomy(
        item.card,
        item.dailyCost,
        activeWeekdays,
        noClassMap,
        today,
        item.periodCost,
        skipHorizon
      );
      if (item.card.active) {
        totalBalance = U.roundCurrency(totalBalance + autonomy.balance);
        if (item.dailyCost > EPSILON) {
          totalNeededToRecharge = U.roundCurrency(totalNeededToRecharge + autonomy.neededToRecharge);
          if (autonomy.isLowBalance) lowBalanceCount++;
          if (autonomy.alertLevel === "danger") dangerBalanceCount++;
        }
      }
      return Object.assign({}, item, { autonomy });
    });

    const allowance = U.roundCurrency(Number(safeTransport.monthlyAllowance) || 0);
    let monthlyReference = null;
    if (opts.includeMonthlyReference !== false) {
      // Monthly reference for Auxílio Transporte (full selected month if specific_month, else reference month from today)
      const todayParts = U.isValidIsoDate(today) ? today.split("-").map(Number) : null;
      const curYM = todayParts ? { year: todayParts[0], month: todayParts[1] } : U.getCurrentYearMonth();
      const refYear = (opts.periodMode === "specific_month" && opts.monthYear) ? parseInt(opts.monthYear, 10) : curYM.year;
      const refMonth = (opts.periodMode === "specific_month" && opts.monthNum) ? parseInt(opts.monthNum, 10) : curYM.month;
      const fullMonthRange = U.getMonthRangeIso(refYear, refMonth) || { startDate: today, endDate: today };
      const monthlyPeriod = (range.valid && !range.forceZero && range.startDate === fullMonthRange.startDate && range.endDate === fullMonthRange.endDate)
        ? period
        : calculateTransportPeriod(
            safeTransport,
            activeWeekdays,
            fullMonthRange.startDate,
            fullMonthRange.endDate,
            false
          );
      const allowanceDiff = U.roundCurrency(allowance - monthlyPeriod.totalPeriodCost);
      monthlyReference = {
        year: refYear,
        month: refMonth,
        label: (U.MONTH_NAMES[refMonth - 1] || "") + "/" + refYear,
        classDaysCount: monthlyPeriod.classDaysCount,
        estimatedCost: monthlyPeriod.totalPeriodCost,
        allowance,
        diff: allowanceDiff, // >= 0 sobra, < 0 completar do bolso
        outOfPocket: allowanceDiff < 0 ? U.roundCurrency(-allowanceDiff) : 0,
        surplus: allowanceDiff > 0 ? allowanceDiff : 0
      };
    }

    // Rest of current month (reuses `period` directly when already computing rest_of_month with schedule days)
    let restOfMonth = null;
    if (opts.includeRestOfMonth !== false) {
      if ((opts.periodMode || "rest_of_month") === "rest_of_month" && !usingManualDays && range.valid && !range.forceZero) {
        restOfMonth = period;
      } else {
        const restMonthRange = resolveTransportPeriodRange("rest_of_month", {}, activeSemester, today);
        restOfMonth = calculateTransportPeriod(
          safeTransport,
          scheduleWeekdays,
          restMonthRange.startDate,
          restMonthRange.endDate,
          false
        );
      }
    }

    return {
      today,
      scheduleWeekdays,
      usingManualDays,
      activeWeekdays,
      range,
      period,
      cardsReport,
      totalBalance,
      totalDailyCost: period.totalDailyCost,
      totalPeriodCost: period.totalPeriodCost,
      totalNeededToRecharge,
      lowBalanceCount,
      dangerBalanceCount,
      monthlyAllowance: allowance,
      monthlyReference,
      restOfMonth
    };
  }

  window.PortalApp.Calc = {
    calculateGrades,
    calculateAbsences,
    detectScheduleConflicts,
    calculateSemesterSummary,
    calculateSemesterPeriod,
    calculateCR,
    calculateSemesterCR,
    calculateCumulativeCR,
    evaluateEventStatus,
    sortEventsChronologically,
    getSemesterEventsSummary,
    getSemesterClassWeekdays,
    buildNoClassHolidayMap,
    getTransportDailySummary,
    getTransportLowBalanceCount,
    resolveTransportPeriodRange,
    calculateTransportPeriod,
    calculateCardAutonomy,
    calculateTransportOverview
  };
})();
