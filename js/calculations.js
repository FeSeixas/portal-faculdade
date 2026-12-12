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

  function parseSemesterNameOrder(name) {
    if (typeof name !== "string") return null;
    const m = name.match(/(\d{4})\s*[.\-/]\s*(\d+)/);
    if (!m) return null;
    const year = parseInt(m[1], 10);
    const term = parseInt(m[2], 10);
    if (!Number.isFinite(year) || !Number.isFinite(term)) return null;
    return year * 100 + term;
  }

  function calculateCREvolution(semesters, activeSemesterId, activeSummaryGradesById) {
    const list = Array.isArray(semesters) ? semesters : [];
    const indexed = list.map((sem, idx) => ({
      sem,
      idx,
      hasStart: Boolean(sem && typeof sem.startDate === "string" && U.isValidIsoDate(sem.startDate)),
      startDate: (sem && typeof sem.startDate === "string") ? sem.startDate.trim() : "",
      nameOrder: parseSemesterNameOrder(sem ? sem.name : "")
    }));

    indexed.sort((a, b) => {
      if (a.hasStart && b.hasStart && a.startDate !== b.startDate) {
        return a.startDate.localeCompare(b.startDate);
      }
      if (a.nameOrder !== null && b.nameOrder !== null && a.nameOrder !== b.nameOrder) {
        return a.nameOrder - b.nameOrder;
      }
      return a.idx - b.idx;
    });

    let runningWeightedSum = 0;
    let runningTotalWorkload = 0;
    let gradedSemestersCount = 0;

    const points = indexed.map(entry => {
      const sem = entry.sem;
      const cache = (sem && sem.id === activeSemesterId && activeSummaryGradesById) ? activeSummaryGradesById : null;
      const semCr = calculateSemesterCR(sem, cache);
      if (semCr.totalWorkload > 0) {
        runningWeightedSum += semCr.weightedSum;
        runningTotalWorkload += semCr.totalWorkload;
        gradedSemestersCount++;
      }
      const cumulativeCR = runningTotalWorkload > 0 ? (runningWeightedSum / runningTotalWorkload) : null;
      return {
        semesterId: sem ? sem.id : "",
        semesterName: sem ? sem.name : "",
        isActive: Boolean(sem && sem.id === activeSemesterId),
        periodCR: semCr.cr,
        cumulativeCR,
        periodWorkload: semCr.totalWorkload,
        cumulativeWorkload: runningTotalWorkload,
        includedCount: semCr.includedCount,
        totalCount: semCr.totalCount
      };
    });

    return {
      points,
      latestCumulativeCR: runningTotalWorkload > 0 ? (runningWeightedSum / runningTotalWorkload) : null,
      totalWeightedSum: runningWeightedSum,
      totalWorkload: runningTotalWorkload,
      gradedSemestersCount,
      totalSemestersCount: points.length
    };
  }

  function simulateCRGoal(currentWeightedSum, currentTotalWorkload, targetCR, nextWorkloadHours) {
    const target = U.parseDecimal(targetCR);
    const nextH = U.parseDecimal(nextWorkloadHours);
    if (!Number.isFinite(target) || target < 0 || target > 10) {
      return { valid: false, error: "Informe um CR desejado entre 0,00 e 10,00." };
    }
    if (!Number.isFinite(nextH) || nextH <= 0 || nextH > 5000) {
      return { valid: false, error: "Informe uma carga horária prevista maior que 0h (até 5000h)." };
    }

    const curW = Math.max(0, Number(currentWeightedSum) || 0);
    const curH = Math.max(0, Number(currentTotalWorkload) || 0);
    const currentCR = curH > 0 ? (curW / curH) : null;
    const totalH = curH + nextH;
    const neededAvg = (target * totalH - curW) / nextH;
    const maxReachableCR = (curW + 10 * nextH) / totalH;
    const minPossibleCR = curW / totalH;

    let status = "achievable";
    if (neededAvg <= EPSILON) {
      status = "guaranteed";
    } else if (neededAvg > 10 + EPSILON) {
      status = "impossible";
    } else if (currentCR !== null && currentCR + EPSILON >= target) {
      status = "maintain";
    } else if (neededAvg > 8.5 + EPSILON) {
      status = "challenging";
    }

    return {
      valid: true,
      currentCR,
      currentWorkload: curH,
      currentWeightedSum: curW,
      targetCR: target,
      nextWorkload: nextH,
      totalWorkloadAfter: totalH,
      neededAvg,
      maxReachableCR,
      minPossibleCR,
      status
    };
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

  // ============================
  // Course Progress & Curriculum Prerequisites Engine
  // ============================
  function normalizeCurriculumText(str) {
    if (window.PortalApp && window.PortalApp.SubjectCatalog && typeof window.PortalApp.SubjectCatalog.normalizeText === "function") {
      return window.PortalApp.SubjectCatalog.normalizeText(str);
    }
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeCurriculumCode(str) {
    return normalizeCurriculumText(str).replace(/\s+/g, "");
  }

  function getCurriculumCategoryRank(category) {
    if (category === "Obrigatória") return 0;
    if (category === "Optativa") return 1;
    return 2;
  }

  function getCurriculumTypeKey(category) {
    if (category === "Obrigatória") return "mandatory";
    if (category === "Extensão") return "extension";
    return "elective";
  }

  function parseCatalogPrerequisites(rawPrereqs, catalogByNormCode, mandatoryHoursByPeriod) {
    const segments = [];
    if (Array.isArray(rawPrereqs)) {
      rawPrereqs.forEach(entry => {
        if (typeof entry === "string") {
          entry.split(/[,;+\n]+/).forEach(p => {
            const trimmed = p.trim();
            if (trimmed) segments.push(trimmed);
          });
        } else if (entry && typeof entry === "object") {
          if (entry.code) {
            segments.push(String(entry.code) + (entry.corequisite || entry.isCoreq ? " (co-requisito)" : ""));
          } else if (Number.isFinite(Number(entry.minHours))) {
            segments.push(String(entry.minHours) + "h");
          } else if (Number.isFinite(Number(entry.minPeriod))) {
            segments.push("Cursando no mínimo " + entry.minPeriod + "º período");
          }
        }
      });
    } else if (typeof rawPrereqs === "string" && rawPrereqs.trim()) {
      rawPrereqs.split(/[,;+\n]+/).forEach(p => {
        const trimmed = p.trim();
        if (trimmed) segments.push(trimmed);
      });
    }

    const parsed = [];
    const seenCourseKeys = new Set();

    segments.forEach(seg => {
      const isCoreq = /co[-\s]?requisit/i.test(seg);
      const codeMatches = seg.match(/\b[A-Za-z]{2,4}\d{3,4}\b/g);

      if (codeMatches && codeMatches.length > 0) {
        codeMatches.forEach(rawCode => {
          const cleanCode = rawCode.toUpperCase();
          const norm = normalizeCurriculumCode(cleanCode);
          const dedupKey = norm + (isCoreq ? ":co" : ":pre");
          if (seenCourseKeys.has(dedupKey)) return;
          seenCourseKeys.add(dedupKey);
          parsed.push({
            kind: "course",
            code: cleanCode,
            normCode: norm,
            isCoreq,
            targetItem: catalogByNormCode[norm] || null,
            raw: seg
          });
        });
        return;
      }

      const periodMatch = seg.match(/(\d+)\s*[ºo°]?\s*per[ií]odo/i);
      if (periodMatch) {
        const minPeriod = parseInt(periodMatch[1], 10);
        let requiredHours = 0;
        Object.keys(mandatoryHoursByPeriod).forEach(pKey => {
          const pNum = Number(pKey);
          if (Number.isFinite(pNum) && pNum < minPeriod) {
            requiredHours += mandatoryHoursByPeriod[pKey];
          }
        });
        parsed.push({
          kind: "min_period",
          minPeriod,
          requiredHours,
          raw: seg
        });
        return;
      }

      const hoursMatch = seg.match(/(\d+)\s*(?:h\b|horas?\b)/i);
      if (hoursMatch) {
        const requiredHours = parseInt(hoursMatch[1], 10);
        if (Number.isFinite(requiredHours) && requiredHours > 0) {
          parsed.push({
            kind: "min_hours",
            requiredHours,
            raw: seg
          });
          return;
        }
      }

      const pctMatch = seg.match(/(\d+)\s*%/);
      if (pctMatch) {
        const requiredPercent = parseInt(pctMatch[1], 10);
        if (Number.isFinite(requiredPercent) && requiredPercent > 0) {
          parsed.push({
            kind: "min_percent",
            requiredPercent,
            raw: seg
          });
          return;
        }
      }

      parsed.push({
        kind: "text",
        raw: seg
      });
    });

    return parsed;
  }

  function calculateCourseProgress(semesters, activeSemesterId, catalogItems, courseProgressState, activeSemesterSummary, certificates) {
    const items = Array.isArray(catalogItems) ? catalogItems : [];
    const semList = Array.isArray(semesters) ? semesters : [];
    const cp = courseProgressState && typeof courseProgressState === "object" ? courseProgressState : {};
    const hasCertificatesList = Array.isArray(certificates);

    const catalogByNormCode = {};
    const catalogByNormName = {};
    const mandatoryHoursByPeriod = {};
    let mandatoryTargetHours = 0;

    items.forEach(item => {
      if (!item || !item.code) return;
      const nCode = normalizeCurriculumCode(item.code);
      const nName = normalizeCurriculumText(item.name);
      catalogByNormCode[nCode] = item;
      if (!catalogByNormName[nName]) catalogByNormName[nName] = [];
      catalogByNormName[nName].push(item);

      if (item.category === "Obrigatória") {
        const wl = Number(item.workloadHours) || 0;
        mandatoryTargetHours += wl;
        if (item.period != null) {
          const p = Number(item.period);
          mandatoryHoursByPeriod[p] = (mandatoryHoursByPeriod[p] || 0) + wl;
        }
      }
    });

    Object.keys(catalogByNormName).forEach(nName => {
      catalogByNormName[nName].sort((a, b) => {
        const rankDiff = getCurriculumCategoryRank(a.category) - getCurriculumCategoryRank(b.category);
        if (rankDiff !== 0) return rankDiff;
        const pA = a.period != null ? a.period : 99;
        const pB = b.period != null ? b.period : 99;
        return pA - pB;
      });
    });

    // Cross-reference all subjects across all semesters (reusing activeSemesterSummary when available)
    const matchesByCode = {};
    const todayIso = U.getTodayIso();

    semList.forEach(sem => {
      if (!sem || !Array.isArray(sem.subjects)) return;
      const isActiveSem = sem.id === activeSemesterId;
      const semPeriod = calculateSemesterPeriod(sem, todayIso);

      sem.subjects.forEach(sub => {
        if (!sub) return;
        const subNormCode = normalizeCurriculumCode(sub.code);
        const subNormName = normalizeCurriculumText(sub.name);

        let matchedItem = null;
        if (subNormCode && catalogByNormCode[subNormCode]) {
          matchedItem = catalogByNormCode[subNormCode];
        } else if (subNormName && catalogByNormName[subNormName] && catalogByNormName[subNormName].length > 0) {
          matchedItem = catalogByNormName[subNormName][0];
        }

        if (!matchedItem) return;

        const grades = (isActiveSem && activeSemesterSummary && activeSemesterSummary.gradesById && activeSemesterSummary.gradesById[sub.id])
          ? activeSemesterSummary.gradesById[sub.id]
          : calculateGrades(sub);
        const absences = (isActiveSem && activeSemesterSummary && activeSemesterSummary.absencesById && activeSemesterSummary.absencesById[sub.id])
          ? activeSemesterSummary.absencesById[sub.id]
          : calculateAbsences(sub);

        const isGradeApproved = Boolean(grades.hasGradedItems && grades.status === "approved");
        const isAbsenceFailed = Boolean(absences.isFailed);
        const isApproved = isGradeApproved && !isAbsenceFailed;
        const isSemesterEnded = Boolean(
          semPeriod.status === "ended" ||
          (typeof sem.endDate === "string" && U.isValidIsoDate(sem.endDate) && U.diffDaysIso(todayIso, sem.endDate) < 0)
        );

        let isInProgress = false;
        if (!isApproved && !isSemesterEnded) {
          if (isActiveSem) {
            isInProgress = true;
          } else if (semPeriod.status === "active") {
            isInProgress = true;
          } else if (!semPeriod.hasDates && (!grades.hasGradedItems || grades.remainingCount > 0) && !isAbsenceFailed) {
            isInProgress = true;
          }
        }

        if (!matchesByCode[matchedItem.code]) matchesByCode[matchedItem.code] = [];
        matchesByCode[matchedItem.code].push({
          semesterId: sem.id,
          semesterName: sem.name,
          isActiveSem,
          isSemesterEnded,
          endDate: sem.endDate || "",
          subjectId: sub.id,
          subjectName: sub.name,
          subjectCode: sub.code || "",
          workloadHours: Number(sub.workloadHours) || matchedItem.workloadHours,
          grades,
          absences,
          isGradeApproved,
          isAbsenceFailed,
          isApproved,
          isInProgress
        });
      });
    });

    const manualCompletedSet = new Set(
      (Array.isArray(cp.manualCompletedCodes) ? cp.manualCompletedCodes : [])
        .map(c => normalizeCurriculumCode(c))
        .filter(Boolean)
    );

    // Pass 1: Determine approved & in-progress codes and completed hours
    const approvedCodes = new Set();
    const inProgressCodes = new Set();
    const pass1ByCode = {};

    let mandatoryCompletedHours = 0;
    let mandatoryInProgressHours = 0;
    let electiveCompletedHours = 0;
    let electiveInProgressHours = 0;
    let extensionCatalogCompletedHours = 0;
    let extensionCatalogInProgressHours = 0;
    let manualCompletedCount = 0;

    items.forEach(item => {
      const records = matchesByCode[item.code] || [];
      const approvedRecords = records.filter(r => r.isApproved);
      let approvedRecord = null;
      if (approvedRecords.length > 0) {
        approvedRecord = approvedRecords.slice().sort((a, b) => (b.grades.finalAverage || 0) - (a.grades.finalAverage || 0))[0];
      }

      const inProgressRecord = !approvedRecord
        ? (records.find(r => r.isInProgress && r.isActiveSem) || records.find(r => r.isInProgress) || null)
        : null;

      const failedRecords = records.filter(r => !r.isApproved && !r.isInProgress);
      const failedRecord = (!approvedRecord && !inProgressRecord && failedRecords.length > 0)
        ? failedRecords[failedRecords.length - 1]
        : null;

      const isManualCompleted = manualCompletedSet.has(normalizeCurriculumCode(item.code));
      if (isManualCompleted) manualCompletedCount++;

      const isApproved = Boolean(approvedRecord || isManualCompleted);
      const isInProgress = Boolean(!isApproved && inProgressRecord);

      if (isApproved) {
        approvedCodes.add(item.code);
        const wl = Number(item.workloadHours) || 0;
        if (item.category === "Obrigatória") mandatoryCompletedHours += wl;
        else if (item.category === "Extensão") extensionCatalogCompletedHours += wl;
        else electiveCompletedHours += wl;
      } else if (isInProgress) {
        inProgressCodes.add(item.code);
        const wl = Number(item.workloadHours) || 0;
        if (item.category === "Obrigatória") mandatoryInProgressHours += wl;
        else if (item.category === "Extensão") extensionCatalogInProgressHours += wl;
        else electiveInProgressHours += wl;
      }

      pass1ByCode[item.code] = {
        records,
        approvedRecord,
        inProgressRecord,
        failedRecord,
        isManualCompleted,
        isApproved,
        isInProgress
      };
    });

    const electiveTargetHours = Number.isFinite(Number(cp.electiveTargetHours)) && Number(cp.electiveTargetHours) >= 0
      ? Number(cp.electiveTargetHours)
      : 150;
    const complementaryTargetHours = Number.isFinite(Number(cp.complementaryTargetHours)) && Number(cp.complementaryTargetHours) >= 0
      ? Number(cp.complementaryTargetHours)
      : 200;
    const extensionTargetHours = Number.isFinite(Number(cp.extensionTargetHours)) && Number(cp.extensionTargetHours) >= 0
      ? Number(cp.extensionTargetHours)
      : 390;

    let complementaryHours = Number.isFinite(Number(cp.complementaryHours)) && Number(cp.complementaryHours) >= 0
      ? Number(cp.complementaryHours)
      : 0;
    let extensionExtraHours = Number.isFinite(Number(cp.extensionExtraHours)) && Number(cp.extensionExtraHours) >= 0
      ? Number(cp.extensionExtraHours)
      : 0;
    let complementaryCertCount = 0;
    let extensionCertCount = 0;

    if (hasCertificatesList) {
      let compSum = 0;
      let extSum = 0;
      certificates.forEach(cert => {
        if (!cert || typeof cert !== "object") return;
        const h = Number(cert.hours) || 0;
        if (h <= 0) return;
        if (cert.category === "extensao") {
          extSum += h;
          extensionCertCount++;
        } else {
          compSum += h;
          complementaryCertCount++;
        }
      });
      complementaryHours = Math.round(compSum * 10) / 10;
      extensionExtraHours = Math.round(extSum * 10) / 10;
    }

    const extensionCompletedTotal = extensionCatalogCompletedHours + extensionExtraHours;

    const effectiveMandatoryHours = Math.min(mandatoryCompletedHours, mandatoryTargetHours);
    const effectiveElectiveHours = Math.min(electiveCompletedHours, electiveTargetHours);
    const effectiveExtensionHours = Math.min(extensionCompletedTotal, extensionTargetHours);
    const effectiveComplementaryHours = Math.min(complementaryHours, complementaryTargetHours);

    const totalTargetHours = mandatoryTargetHours + electiveTargetHours + extensionTargetHours + complementaryTargetHours;
    const totalEffectiveCompletedHours = effectiveMandatoryHours + effectiveElectiveHours + effectiveExtensionHours + effectiveComplementaryHours;
    const rawTotalCompletedHours = mandatoryCompletedHours + electiveCompletedHours + extensionCompletedTotal + complementaryHours;
    const totalInProgressHours = mandatoryInProgressHours + electiveInProgressHours + extensionCatalogInProgressHours;
    const overallPercent = totalTargetHours > 0
      ? Math.min(100, (totalEffectiveCompletedHours / totalTargetHours) * 100)
      : 0;

    const mandatoryPercent = mandatoryTargetHours > 0
      ? Math.min(100, (mandatoryCompletedHours / mandatoryTargetHours) * 100)
      : 100;
    const electivePercent = electiveTargetHours > 0
      ? Math.min(100, (electiveCompletedHours / electiveTargetHours) * 100)
      : 100;
    const extensionPercent = extensionTargetHours > 0
      ? Math.min(100, (extensionCompletedTotal / extensionTargetHours) * 100)
      : 100;
    const complementaryPercent = complementaryTargetHours > 0
      ? Math.min(100, (complementaryHours / complementaryTargetHours) * 100)
      : 100;

    const extraActivitiesTargetHours = complementaryTargetHours + extensionTargetHours;
    const extraActivitiesCompletedHours = effectiveComplementaryHours + effectiveExtensionHours;
    const extraActivitiesRawCompletedHours = complementaryHours + extensionCompletedTotal;
    const extraActivitiesPercent = extraActivitiesTargetHours > 0
      ? Math.min(100, (extraActivitiesCompletedHours / extraActivitiesTargetHours) * 100)
      : 100;

    // Pass 2: Evaluate prerequisites and assign final status
    const counts = {
      total: 0,
      approved: 0,
      in_progress: 0,
      available: 0,
      blocked: 0
    };
    const mandatoryCounts = { total: 0, approved: 0, in_progress: 0, available: 0, blocked: 0 };
    const electiveCounts = { total: 0, approved: 0, in_progress: 0, available: 0, blocked: 0 };
    const extensionCounts = { total: 0, approved: 0, in_progress: 0, available: 0, blocked: 0 };

    const enrichedItems = items.map(item => {
      const p1 = pass1ByCode[item.code];
      const parsedPrereqs = parseCatalogPrerequisites(item.prerequisites, catalogByNormCode, mandatoryHoursByPeriod);

      const evaluatedPrereqs = parsedPrereqs.map(req => {
        if (req.kind === "course") {
          const met = req.isCoreq
            ? (approvedCodes.has(req.code) || inProgressCodes.has(req.code))
            : approvedCodes.has(req.code);
          const targetName = req.targetItem ? req.targetItem.name : "";
          return {
            kind: "course",
            code: req.code,
            name: targetName,
            isCoreq: req.isCoreq,
            met,
            label: req.code + (targetName ? " — " + targetName : "") + (req.isCoreq ? " (co-requisito)" : ""),
            shortLabel: req.code + (req.isCoreq ? " (co-req.)" : "")
          };
        }
        if (req.kind === "min_period") {
          const met = totalEffectiveCompletedHours + EPSILON >= req.requiredHours;
          const remaining = Math.max(0, Math.round(req.requiredHours - totalEffectiveCompletedHours));
          return {
            kind: "min_period",
            minPeriod: req.minPeriod,
            requiredHours: req.requiredHours,
            met,
            label: "Mínimo " + req.minPeriod + "º período (" + Math.round(totalEffectiveCompletedHours) + "h / " + req.requiredHours + "h)",
            shortLabel: "Mín. " + req.minPeriod + "º período (faltam " + remaining + "h)"
          };
        }
        if (req.kind === "min_hours") {
          const met = totalEffectiveCompletedHours + EPSILON >= req.requiredHours;
          const remaining = Math.max(0, Math.round(req.requiredHours - totalEffectiveCompletedHours));
          return {
            kind: "min_hours",
            requiredHours: req.requiredHours,
            met,
            label: "Mínimo " + req.requiredHours + "h concluídas (" + Math.round(totalEffectiveCompletedHours) + "h / " + req.requiredHours + "h)",
            shortLabel: "Mín. " + req.requiredHours + "h (faltam " + remaining + "h)"
          };
        }
        if (req.kind === "min_percent") {
          const met = overallPercent + EPSILON >= req.requiredPercent;
          return {
            kind: "min_percent",
            requiredPercent: req.requiredPercent,
            met,
            label: "Mínimo " + req.requiredPercent + "% integralizado (atual: " + Math.round(overallPercent) + "%)",
            shortLabel: "Mín. " + req.requiredPercent + "% do curso"
          };
        }
        return {
          kind: "text",
          met: true,
          label: req.raw,
          shortLabel: req.raw
        };
      });

      const missingPrereqs = evaluatedPrereqs.filter(p => !p.met);

      let status = "available";
      if (p1.isApproved) status = "approved";
      else if (p1.isInProgress) status = "in_progress";
      else if (missingPrereqs.length > 0) status = "blocked";
      else status = "available";

      const typeKey = getCurriculumTypeKey(item.category);
      counts.total++;
      counts[status]++;
      if (typeKey === "mandatory") {
        mandatoryCounts.total++;
        mandatoryCounts[status]++;
      } else if (typeKey === "extension") {
        extensionCounts.total++;
        extensionCounts[status]++;
      } else {
        electiveCounts.total++;
        electiveCounts[status]++;
      }

      return {
        item,
        code: item.code,
        name: item.name,
        workloadHours: item.workloadHours,
        category: item.category,
        typeKey,
        period: item.period,
        status,
        isApproved: p1.isApproved,
        isManualCompleted: p1.isManualCompleted,
        approvedRecord: p1.approvedRecord,
        inProgressRecord: p1.inProgressRecord,
        failedRecord: p1.failedRecord,
        records: p1.records,
        prerequisites: evaluatedPrereqs,
        missingPrereqs
      };
    });

    // Group by period (1..10) + Optativas + Extensão
    const periodMap = {};
    const electiveItems = [];
    const extensionItems = [];

    enrichedItems.forEach(entry => {
      if (entry.typeKey === "mandatory" && entry.period != null) {
        if (!periodMap[entry.period]) periodMap[entry.period] = [];
        periodMap[entry.period].push(entry);
      } else if (entry.typeKey === "extension") {
        extensionItems.push(entry);
      } else {
        electiveItems.push(entry);
      }
    });

    function buildGroupSummary(key, title, subtitle, typeKey, period, groupItems) {
      let totalHours = 0;
      let completedHours = 0;
      let approved = 0;
      let inProgress = 0;
      let available = 0;
      let blocked = 0;
      groupItems.forEach(entry => {
        totalHours += Number(entry.workloadHours) || 0;
        if (entry.status === "approved") {
          completedHours += Number(entry.workloadHours) || 0;
          approved++;
        } else if (entry.status === "in_progress") {
          inProgress++;
        } else if (entry.status === "available") {
          available++;
        } else {
          blocked++;
        }
      });
      return {
        key,
        title,
        subtitle,
        typeKey,
        period,
        items: groupItems,
        totalCount: groupItems.length,
        totalHours,
        completedHours,
        approvedCount: approved,
        inProgressCount: inProgress,
        availableCount: available,
        blockedCount: blocked
      };
    }

    const periodNumbers = Object.keys(periodMap).map(Number).sort((a, b) => a - b);
    const groups = periodNumbers.map(p =>
      buildGroupSummary(
        "period_" + p,
        p + "º Período",
        "Disciplinas obrigatórias recomendadas",
        "mandatory",
        p,
        periodMap[p]
      )
    );

    if (electiveItems.length > 0) {
      groups.push(
        buildGroupSummary(
          "electives",
          "Optativas",
          "Meta de " + electiveTargetHours + "h em disciplinas optativas",
          "elective",
          null,
          electiveItems
        )
      );
    }

    if (extensionItems.length > 0) {
      groups.push(
        buildGroupSummary(
          "extensions",
          "Atividades de Extensão (AEIZ)",
          "Meta de " + extensionTargetHours + "h em extensão curricular",
          "extension",
          null,
          extensionItems
        )
      );
    }

    return {
      items: enrichedItems,
      groups,
      counts,
      mandatoryCounts,
      electiveCounts,
      extensionCounts,
      manualCompletedCount,
      hours: {
        totalTarget: totalTargetHours,
        totalEffectiveCompleted: totalEffectiveCompletedHours,
        rawTotalCompleted: rawTotalCompletedHours,
        totalInProgress: totalInProgressHours,
        overallPercent,
        mandatoryCompleted: mandatoryCompletedHours,
        mandatoryInProgress: mandatoryInProgressHours,
        mandatoryTarget: mandatoryTargetHours,
        mandatoryPercent,
        electiveCompleted: electiveCompletedHours,
        electiveInProgress: electiveInProgressHours,
        electiveTarget: electiveTargetHours,
        electivePercent,
        extensionCatalogCompleted: extensionCatalogCompletedHours,
        extensionCatalogInProgress: extensionCatalogInProgressHours,
        extensionExtra: extensionExtraHours,
        extensionCertCount,
        extensionCompletedTotal,
        extensionTarget: extensionTargetHours,
        extensionPercent,
        complementaryCompleted: complementaryHours,
        complementaryCertCount,
        complementaryTarget: complementaryTargetHours,
        complementaryPercent,
        extraActivitiesCompleted: extraActivitiesCompletedHours,
        extraActivitiesRawCompleted: extraActivitiesRawCompletedHours,
        extraActivitiesTarget: extraActivitiesTargetHours,
        extraActivitiesPercent
      }
    };
  }

  // ============================
  // Enrollment Planner Analysis (Conflicts, Routine & Transport Estimate)
  // ============================
  function analyzeEnrollmentPlanner(planner, transport) {
    const items = (planner && Array.isArray(planner.items)) ? planner.items : [];
    const scheduleInfo = detectScheduleConflicts(items);
    const conflicts = scheduleInfo.conflicts || [];
    const conflictSubjectIds = new Set();
    const conflictsBySubjectId = {};

    conflicts.forEach(c => {
      if (c.a && c.a.subjectId) {
        conflictSubjectIds.add(c.a.subjectId);
        if (!conflictsBySubjectId[c.a.subjectId]) conflictsBySubjectId[c.a.subjectId] = [];
        conflictsBySubjectId[c.a.subjectId].push({
          day: c.day,
          selfStart: c.a.start,
          selfEnd: c.a.end,
          otherName: c.b ? c.b.subjectName : "",
          otherStart: c.b ? c.b.start : "",
          otherEnd: c.b ? c.b.end : ""
        });
      }
      if (c.b && c.b.subjectId && c.b.subjectId !== (c.a && c.a.subjectId)) {
        conflictSubjectIds.add(c.b.subjectId);
        if (!conflictsBySubjectId[c.b.subjectId]) conflictsBySubjectId[c.b.subjectId] = [];
        conflictsBySubjectId[c.b.subjectId].push({
          day: c.day,
          selfStart: c.b.start,
          selfEnd: c.b.end,
          otherName: c.a ? c.a.subjectName : "",
          otherStart: c.a ? c.a.start : "",
          otherEnd: c.a ? c.a.end : ""
        });
      }
    });

    let totalWorkloadHours = 0;
    let totalWeeklyMinutes = 0;
    const daySet = new Set();

    items.forEach(item => {
      if (!item) return;
      totalWorkloadHours += Number(item.workloadHours) || 0;
      (item.schedules || []).forEach(sch => {
        const d = parseInt(sch.day, 10);
        const sMin = U.timeToMinutes(sch.start);
        const eMin = U.timeToMinutes(sch.end);
        if (Number.isFinite(d) && d >= 1 && d <= 6 && Number.isFinite(sMin) && Number.isFinite(eMin) && eMin > sMin) {
          daySet.add(d);
          totalWeeklyMinutes += (eMin - sMin);
        }
      });
    });

    const classWeekdays = Array.from(daySet).sort((a, b) => a - b);
    const daysPerWeek = classWeekdays.length;
    const weekdayLabels = classWeekdays.map(d => U.getDayShort(d));

    const dailyTransport = getTransportDailySummary(transport);
    const dailyCost = dailyTransport.totalDailyCost;
    const hasFare = dailyCost > EPSILON;
    const weeklyCost = hasFare ? U.roundCurrency(daysPerWeek * dailyCost) : 0;
    const monthlyCost = hasFare ? U.roundCurrency(daysPerWeek * 4 * dailyCost) : 0;
    const monthlyAllowance = transport && Number.isFinite(Number(transport.monthlyAllowance))
      ? U.roundCurrency(Number(transport.monthlyAllowance))
      : 0;

    return {
      subjectCount: items.length,
      totalWorkloadHours: Math.round(totalWorkloadHours * 10) / 10,
      totalWeeklyMinutes,
      scheduleInfo,
      conflicts,
      conflictCount: conflicts.length,
      conflictBlockIds: scheduleInfo.conflictBlockIds,
      conflictSubjectIds,
      conflictsBySubjectId,
      classWeekdays,
      daysPerWeek,
      weekdayLabels,
      transport: {
        hasFare,
        dailyCost,
        weeklyCost,
        monthlyCost,
        monthlyAllowance,
        activeCardsCount: dailyTransport.activeCardsCount,
        activeLegsCount: dailyTransport.activeLegsCount
      }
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
    calculateCREvolution,
    simulateCRGoal,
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
    calculateTransportOverview,
    parseCatalogPrerequisites,
    calculateCourseProgress,
    analyzeEnrollmentPlanner
  };
})();
