(function () {
  window.AcademIQ = window.AcademIQ || {};

  function buildStandardDataset() {
    return {
      datasetName: "standard",
      programme: {
        id: "prog-bsc-cds",
        title: "BSc Computing & Data Science",
        institution: "Institution-agnostic synthetic profile"
      },
      periods: [
        { id: "per-s1-2026", label: "Semester 1 2026", range: "Feb – Jun 2026", status: "active" },
        { id: "per-fy-2026", label: "Full Year 2026", range: "Feb – Nov 2026", status: "active" },
        { id: "per-s1-2025", label: "Semester 1 2025", range: "Feb – Jun 2025", status: "archived" }
      ],
      availability: {
        weeklyTargetHours: 18.0,
        plannedHours: 15.5,
        shortfallHours: 2.5,
        shortfallSummary: "2.5h of estimated remaining work could not fit inside seven-day availability without moving locked lab practicals or violating official deadlines."
      },
      reminderHonesty: {
        inAppActive: true,
        nativeClosedAppStatus: "Unverified (TG02 open)",
        detail: "In-app due/overdue alerts active. Closed-app Windows scheduled notifications require TG02 native verification."
      },
      sources: {
        "src-cs301-r1": {
          id: "src-cs301-r1", title: "CS301 Course Outline & Assessment Schedule", moduleIds:["mod-cs301-2026"],
          kind: "Course Outline (PDF)", revision: "Rev 1 (synthetic prior record)",
          issuer: "Synthetic Department of Computer Science", hashNote: "Synthetic prior revision; no real file",
          anchors: {"anc-cs301-a2-prior": {label:"p. 6 · PDF 8",printedPage:"p. 6",pdfIndex:"Page 8 of 14",section:"3.2 Assignment 2",excerpt:"Assignment 2 (Weight: 20%): Due 12 Dec 2026. No submission time stated."}}
        },
        "src-cs301-r2": {
          id: "src-cs301-r2",
          title: "CS301 Course Outline & Assessment Schedule",
          kind: "Course Outline (PDF)",
          revision: "Rev 2 (2026-12-08)",
          issuer: "Synthetic Department of Computer Science",
          hashNote: "Opaque synthetic blob ref · local-only custody",
          anchors: {
            "anc-cs301-a2": {
              label: "p. 6 · PDF 8",
              printedPage: "p. 6",
              pdfIndex: "Page 8 of 14",
              section: "3.2 Graph & Dynamic Programming Assignment",
              excerpt: "Assignment 2 (Weight: 20%) — Due 14 Dec 2026 at 17:00 SAST via portal upload. Covers Shortest Paths and Dynamic Programming (Topics 4–5)."
            },
            "anc-cs301-exam": {
              label: "p. 11 · PDF 13",
              printedPage: "p. 11",
              pdfIndex: "Page 13 of 14",
              section: "5. Final Examination Timetable",
              excerpt: "Written Examination (Weight: 50% — Note: Table 1 summary lists 45%) — Scheduled 18 Jan 2027, 09:00 SAST. Covers Topics 1–6 including Randomized Algorithms."
            },
            "anc-cs301-t4": {
              label: "p. 4 · PDF 6",
              printedPage: "p. 4",
              pdfIndex: "Page 6 of 14",
              section: "2.4 Weekly Syllabus",
              excerpt: "Topic 4: Shortest Paths & Relaxation — Dijkstra, Bellman-Ford, negative-weight cycle detection."
            }
          }
        },
        "src-shared-guide": {
          id: "src-shared-guide",
          title: "Quantitative Methods & Technical Writing Reference",
          kind: "Shared Reference Text (PDF)",
          revision: "Ed. 3 (2026)",
          issuer: "Synthetic Academic Press (Open Synthetic Fixture)",
          hashNote: "Shared blob associated separately to ST204 & EN210",
          anchors: {
            "anc-st204-ch3": {
              label: "p. 42 · PDF 49",
              printedPage: "p. 42",
              pdfIndex: "Page 49 of 210",
              section: "Chapter 3: Interval Estimation",
              excerpt: "Objective 3.2: Construct and interpret 95% confidence intervals under unknown variance using t-distributions."
            },
            "anc-en210-ch7": {
              label: "p. 118 · PDF 125",
              printedPage: "p. 118",
              pdfIndex: "Page 125 of 210",
              section: "Chapter 7: Empirical Reporting",
              excerpt: "Report uncertainty bounds and sample assumptions explicitly alongside visual tables."
            }
          }
        },
        "src-st204-manual": {
          id: "src-st204-manual",
          title: "Manual Entry — Lecturer Announcement (ST204)",
          kind: "Manual Reference",
          revision: "Entered 2026-12-07",
          issuer: "Student manual entry",
          hashNote: "No file blob attached",
          anchors: {
            "anc-st204-proj": {
              label: "Manual · Lab Briefing",
              printedPage: "N/A",
              pdfIndex: "Manual reference",
              section: "In-class lab announcement",
              excerpt: "Project 1 dataset clean-up briefing due 12 Dec 2026 (date-only; no submission time stated in announcement)."
            }
          }
        },
        "src-ma208-syllabus": {
          id: "src-ma208-syllabus",
          title: "MA208 Full-Year Syllabus",
          kind: "Syllabus (PDF)",
          revision: "Rev 1 (2026-02-01)",
          issuer: "Synthetic Mathematics Faculty",
          hashNote: "Opaque synthetic blob ref",
          anchors: {
            "anc-ma208-p2": {
              label: "p. 2 · PDF 2",
              printedPage: "p. 2",
              pdfIndex: "Page 2 of 8",
              section: "Portfolio Deadlines",
              excerpt: "Eigenvalues & SVD Portfolio — Due 21 Dec 2026 (date-only). Exam date: To be confirmed in Term 3 bulletin."
            }
          }
        }
      },
      modules: [
        {
          id: "mod-cs301-2026",
          code: "CS301",
          title: "Algorithms & Complexity",
          periodId: "per-s1-2026",
          periodLabel: "Semester 1 2026",
          colorVar: "var(--mod-cs301)",
          archived: false,
          hasTextbook: true,
          unknownDenominator: false,
          structureMode: "Topics & Objectives"
        },
        {
          id: "mod-st204-2026",
          code: "ST204",
          title: "Applied Statistical Inference",
          periodId: "per-s1-2026",
          periodLabel: "Semester 1 2026",
          colorVar: "var(--mod-st204)",
          archived: false,
          hasTextbook: true,
          unknownDenominator: false,
          structureMode: "Chapters & Objectives"
        },
        {
          id: "mod-en210-2026",
          code: "EN210",
          title: "Technical Communication",
          periodId: "per-s1-2026",
          periodLabel: "Semester 1 2026",
          colorVar: "var(--mod-en210)",
          archived: false,
          hasTextbook: true,
          unknownDenominator: false,
          structureMode: "Units & Objectives"
        },
        {
          id: "mod-ph112-2026",
          code: "PH112",
          title: "Ethics of Information Systems",
          periodId: "per-s1-2026",
          periodLabel: "Semester 1 2026",
          colorVar: "var(--mod-ph112)",
          archived: false,
          hasTextbook: false,
          unknownDenominator: true,
          structureMode: "Direct Objectives (No Textbook)"
        },
        {
          id: "mod-ma208-2026",
          code: "MA208",
          title: "Linear Algebra & Applications",
          periodId: "per-fy-2026",
          periodLabel: "Full Year 2026",
          colorVar: "var(--mod-ma208)",
          archived: false,
          hasTextbook: true,
          unknownDenominator: false,
          structureMode: "Chapters & Objectives"
        },
        {
          id: "mod-ma208-2025",
          code: "MA208",
          title: "Linear Algebra & Applications (2025 Archived)",
          periodId: "per-s1-2025",
          periodLabel: "Semester 1 2025 (Archived)",
          colorVar: "var(--mod-ma208)",
          archived: true,
          hasTextbook: true,
          unknownDenominator: false,
          structureMode: "Archived History"
        }
      ],
      assessments: [
        {
          id: "asg-st204-p1",
          moduleId: "mod-st204-2026",
          title: "Project 1: Interval Estimation Report",
          kind: "Project",
          weight: "25%",
          officialDue: "2026-12-12",
          duePrecision: "Date-only (no time stated)",
          personalTarget: "2026-12-11 18:00 SAST",
          submissionStatus: "Pending",
          statusVariant: "overdue",
          daysNote: "Due in 3 days",
          sourceId: "src-st204-manual",
          anchorId: "anc-st204-proj",
          origin: "Manual entry"
        },
        {
          id: "asg-cs301-a2",
          moduleId: "mod-cs301-2026",
          title: "Assignment 2: Graph & DP Algorithms",
          kind: "Assignment",
          weight: "20%",
          officialDue: "2026-12-12",
          duePrecision: "Date-only (no time stated)",
          personalTarget: "2026-12-13 16:00 SAST",
          submissionStatus: "Pending",
          statusVariant: "review",
          daysNote: "Due in 3 days",
          sourceId: "src-cs301-r1",
          anchorId: "anc-cs301-a2-prior",
          origin: "Course Outline Rev 1"
        },
        {
          id: "asg-en210-brief",
          moduleId: "mod-en210-2026",
          title: "Technical Memo: Method Critique",
          kind: "Brief",
          weight: "15%",
          officialDue: "2026-12-16 12:00 SAST",
          duePrecision: "Zoned SAST",
          personalTarget: "2026-12-15 15:00 SAST",
          submissionStatus: "Submitted",
          statusVariant: "confirmed",
          daysNote: "Submitted 2026-12-08",
          sourceId: null,
          anchorId: null,
          origin: "Manual confirmed fixture record (no deadline source linked)"
        },
        {
          id: "asg-ph112-case",
          moduleId: "mod-ph112-2026",
          title: "Case Analysis: Algorithmic Accountability",
          kind: "Essay",
          weight: "Unknown",
          officialDue: "Unknown",
          duePrecision: "Follow-up reminder only",
          personalTarget: "2026-12-19 (Personal)",
          submissionStatus: "Pending",
          statusVariant: "unknown",
          daysNote: "Date awaiting outline",
          sourceId: null,
          anchorId: null,
          origin: "Manual-only"
        },
        {
          id: "asg-ma208-port",
          moduleId: "mod-ma208-2026",
          title: "Eigenvalues & SVD Portfolio",
          kind: "Portfolio",
          weight: "30%",
          officialDue: "2026-12-21",
          duePrecision: "Date-only (no time stated)",
          personalTarget: "2026-12-19 17:00 SAST",
          submissionStatus: "Pending",
          statusVariant: "locked",
          daysNote: "Due in 12 days",
          sourceId: "src-ma208-syllabus",
          anchorId: "anc-ma208-p2",
          origin: "Syllabus Rev 1"
        },
        {
          id: "asg-ma208-2025-old",
          moduleId: "mod-ma208-2025",
          title: "2025 Final Portfolio (Archived Record)",
          kind: "Portfolio",
          weight: "40%",
          officialDue: "2025-05-28",
          duePrecision: "Date-only",
          personalTarget: "2025-05-26",
          submissionStatus: "Completed",
          statusVariant: "confirmed",
          daysNote: "Archived 2025",
          sourceId: null,
          anchorId: null,
          origin: "Historical record"
        }
      ],
      reviewHistory: [],
      extractions: [
        {
          id: "ext-1",
          moduleId: "mod-cs301-2026",
          field: "Assignment 2 Due Date",
          extractedValue: "2026-12-14 17:00 SAST",
          status: "Needs Review",
          variant: "review",
          sourceId: "src-cs301-r2",
          anchorId: "anc-cs301-a2"
        },
        {
          id: "ext-2",
          moduleId: "mod-cs301-2026",
          field: "Final Exam Weighting",
          extractedValue: "50% (Body text) vs 45% (Summary table)",
          status: "Conflict",
          variant: "review",
          sourceId: "src-cs301-r2",
          anchorId: "anc-cs301-exam"
        },
        {
          id: "ext-3",
          moduleId: "mod-st204-2026",
          field: "Objective 3.2 Anchor",
          extractedValue: "t-distribution confidence intervals",
          status: "Needs Review",
          variant: "review",
          sourceId: "src-shared-guide",
          anchorId: "anc-st204-ch3"
        },
        {
          id: "ext-4",
          moduleId: "mod-ma208-2026",
          field: "Term 3 Exam Date",
          extractedValue: "Unknown (states 'To be confirmed')",
          status: "Unknown",
          variant: "unknown",
          sourceId: "src-ma208-syllabus",
          anchorId: "anc-ma208-p2"
        }
      ],
      tasks: [
        { id: "tsk-1", moduleId: "mod-st204-2026", assessmentId: "asg-st204-p1", title: "Verify residual plots & CI bounds", estHours: 2.0, actualHours: 0.5, priority: "High", state: "Upcoming" },
        { id: "tsk-2", moduleId: "mod-cs301-2026", assessmentId: "asg-cs301-a2", title: "Implement Bellman-Ford cycle test cases", estHours: 2.5, actualHours: 1.0, priority: "High", state: "Upcoming" },
        { id: "tsk-3", moduleId: "mod-ph112-2026", assessmentId: "asg-ph112-case", title: "Draft accountability criteria outline", estHours: 1.5, actualHours: 0.0, priority: "Medium", state: "Unscheduled" },
        { id: "tsk-4", moduleId: "mod-ma208-2026", assessmentId: "asg-ma208-port", title: "Work through SVD decomposition proofs", estHours: 2.5, actualHours: 1.5, priority: "Medium", state: "Upcoming" },
        { id: "tsk-5", moduleId: "mod-cs301-2026", assessmentId: null, title: "Read Topic 6 Randomized Quicksort notes", estHours: 1.0, actualHours: 0.0, priority: "Low", state: "Unscheduled" }
      ],
      schedule: [
        { dayIndex: 0, date: "2026-12-09", dayName: "Wed", dateLabel: "9 Dec", isToday: true, capacityHours: 3.0, unavailableNote: "08:00–13:00 Lectures (Unavailable)" },
        { dayIndex: 1, date: "2026-12-10", dayName: "Thu", dateLabel: "10 Dec", isToday: false, capacityHours: 3.5, unavailableNote: "12:00–16:00 Part-time shift" },
        { dayIndex: 2, date: "2026-12-11", dayName: "Fri", dateLabel: "11 Dec", isToday: false, capacityHours: 3.0, unavailableNote: "09:00–12:00 Unavailable" },
        { dayIndex: 3, date: "2026-12-12", dayName: "Sat", dateLabel: "12 Dec", isToday: false, capacityHours: 2.5, unavailableNote: "13:00–17:00 Unavailable" },
        { dayIndex: 4, date: "2026-12-13", dayName: "Sun", dateLabel: "13 Dec", isToday: false, capacityHours: 2.5, unavailableNote: "08:00–11:00 Seminar" },
        { dayIndex: 5, date: "2026-12-14", dayName: "Mon", dateLabel: "14 Dec", isToday: false, capacityHours: 2.5, unavailableNote: "Evening off (Protected)" },
        { dayIndex: 6, date: "2026-12-15", dayName: "Tue", dateLabel: "15 Dec", isToday: false, capacityHours: 1.0, unavailableNote: "Rest & light review" }
      ],
      sessions: [
        { id: "ses-1", dayIndex: 0, time: "14:00–15:30", durationHours: 1.5, moduleId: "mod-st204-2026", assessmentId: "asg-st204-p1", title: "ST204 Project 1: CI Bounds & Plots", locked: false, completed: false, missed: false, replanTag: null },
        { id: "ses-2", dayIndex: 0, time: "16:00–17:30", durationHours: 1.5, moduleId: "mod-cs301-2026", assessmentId: "asg-cs301-a2", title: "CS301 Bellman-Ford Implementation", locked: false, completed: false, missed: false, replanTag: null },
        { id: "ses-3", dayIndex: 1, time: "09:00–11:00", durationHours: 2.0, moduleId: "mod-cs301-2026", assessmentId: null, title: "CS301 Campus Lab Practical (Locked)", locked: true, completed: false, missed: false, replanTag: null },
        { id: "ses-4", dayIndex: 1, time: "17:00–18:30", durationHours: 1.5, moduleId: "mod-ma208-2026", assessmentId: "asg-ma208-port", title: "MA208 SVD Proof Exercises", locked: false, completed: true, missed: false, replanTag: null },
        { id: "ses-5", dayIndex: 2, time: "14:00–16:00", durationHours: 2.0, moduleId: "mod-st204-2026", assessmentId: "asg-st204-p1", title: "ST204 Project 1 Final Write-up", locked: false, completed: false, missed: false, replanTag: null },
        { id: "ses-6", dayIndex: 3, time: "09:30–11:30", durationHours: 2.0, moduleId: "mod-cs301-2026", assessmentId: "asg-cs301-a2", title: "CS301 DP Problem Set", locked: false, completed: false, missed: false, replanTag: null },
        { id: "ses-7", dayIndex: 4, time: "14:00–16:00", durationHours: 2.0, moduleId: "mod-cs301-2026", assessmentId: "asg-cs301-a2", title: "CS301 Assignment 2 Verification", locked: false, completed: false, missed: false, replanTag: null },
        { id: "ses-8", dayIndex: 5, time: "10:00–12:00", durationHours: 2.0, moduleId: "mod-ma208-2026", assessmentId: "asg-ma208-port", title: "MA208 Portfolio Draft", locked: false, completed: false, missed: false, replanTag: null },
        { id: "ses-9", dayIndex: 6, time: "10:00–11:00", durationHours: 1.0, moduleId: "mod-ph112-2026", assessmentId: "asg-ph112-case", title: "PH112 Ethics Reading Notes", locked: false, completed: false, missed: false, replanTag: null }
      ],
      changeSets: [
        {
          id: "cs-2026-04",
          title: "CS301 Course Outline Rev 2 + Exam Release",
          moduleId: "mod-cs301-2026",
          sourceId: "src-cs301-r2",
          receivedAt: "2026-12-08 18:10 SAST",
          status: "Pending Review",
          summary: "Uploaded Rev 2 contains 1 revised deadline, 1 newly released exam, 1 weighting conflict, and 1 added curriculum topic.",
          impacts: [
            "Moves Assignment 2 official due from 12 Dec to 14 Dec 17:00 SAST (personal target stays intact unless adjusted).",
            "Illustrates a proposed reminder-intent change for CS301 Assignment 2; native delivery and duplicate prevention are unverified.",
            "Locked Lab Practical on Thu 09:00 and completed sessions remain untouched."
          ],
          items: [
            {
              id: "ci-1",
              target: "Assignment 2 Official Due Date",
              kind: "Modified",
              priorValue: "2026-12-12 (Date-only · Outline Rev 1)",
              proposedValue: "2026-12-14 17:00 SAST (Outline Rev 2)",
              anchorId: "anc-cs301-a2",
              conflictNote: null,
              decision: "accept"
            },
            {
              id: "ci-2",
              target: "Final Examination Weighting",
              kind: "Conflict",
              priorValue: "Unscheduled / Unknown",
              proposedValue: "18 Jan 2027 09:00 SAST · Weight: 50% (body) vs 45% (summary table)",
              anchorId: "anc-cs301-exam",
              conflictNote: "Internal document mismatch between Section 5 (50%) and Table 1 (45%). Keep the prior record or reject the proposal. This preview does not resolve either weighting.",
              decision: "keep_manual"
            },
            {
              id: "ci-3",
              target: "Topic 6: Randomized Algorithms",
              kind: "Addition",
              priorValue: "Not in Rev 1 syllabus",
              proposedValue: "Add Topic 6 with 2 objectives (Las Vegas vs Monte Carlo, Randomized Quicksort)",
              anchorId: "anc-cs301-exam",
              conflictNote: null,
              decision: "accept"
            }
          ]
        },
        {
          id: "cs-2026-05",
          title: "ST204 Manual Target Update",
          moduleId: "mod-st204-2026",
          sourceId: "src-st204-manual",
          receivedAt: "2026-12-07 14:20 SAST",
          status: "Pending Review",
          summary: "Personal target reminder adjustment from lecturer lab announcement.",
          impacts: [
            "Keeps Official Due Date at 2026-12-12 (Date-only).",
            "Aligns personal target to 2026-12-11 18:00 SAST."
          ],
          items: [
            {
              id: "ci-4",
              target: "Project 1 Personal Target",
              kind: "Modified",
              priorValue: "2026-12-12 (Same as official date)",
              proposedValue: "2026-12-11 18:00 SAST (24h buffer)",
              anchorId: "anc-st204-proj",
              conflictNote: null,
              decision: "accept"
            }
          ]
        }
      ],
      changeHistory: [
        {
          id: "ch-1",
          appliedAt: "2026-12-05 11:14 SAST",
          title: "EN210 Technical Memo Date Confirmed",
          outcome: "Accepted 1 change · Official due set to 2026-12-16 12:00 SAST"
        }
      ],
      curriculum: {
        "mod-cs301-2026": [
          {
            id: "cur-cs-t4",
            kind: "Topic",
            title: "Topic 4: Shortest Paths & Relaxation",
            parentId: null,
            sourceId: "src-cs301-r2",
            anchorId: "anc-cs301-t4",
            keywords: ["Dijkstra", "Bellman-Ford", "Negative Cycles"],
            coverage: null
          },
          {
            id: "cur-cs-o41",
            kind: "Objective",
            title: "Prove correctness of greedy relaxation for non-negative edge weights",
            parentId: "cur-cs-t4",
            sourceId: "src-cs301-r2",
            anchorId: "anc-cs301-t4",
            keywords: ["Invariant", "Priority Queue"],
            coverage: "Covered"
          },
          {
            id: "cur-cs-o42",
            kind: "Objective",
            title: "Detect negative-weight cycles via Bellman-Ford V-th pass",
            parentId: "cur-cs-t4",
            sourceId: "src-cs301-r2",
            anchorId: "anc-cs301-a2",
            keywords: ["Dynamic Programming", "Cycle Detection"],
            coverage: "In Progress"
          },
          {
            id: "cur-cs-t5",
            kind: "Topic",
            title: "Topic 5: Dynamic Programming",
            parentId: null,
            sourceId: "src-cs301-r2",
            anchorId: "anc-cs301-a2",
            keywords: ["Optimal Substructure", "Memoization"],
            coverage: null
          },
          {
            id: "cur-cs-o51",
            kind: "Objective",
            title: "Formulate bottom-up recurrence transitions and space bounds",
            parentId: "cur-cs-t5",
            sourceId: "src-cs301-r2",
            anchorId: "anc-cs301-a2",
            keywords: ["Recurrence", "DAG"],
            coverage: "Not Started"
          }
        ],
        "mod-st204-2026": [
          {
            id: "cur-st-c3",
            kind: "Chapter",
            title: "Chapter 3: Interval Estimation",
            parentId: null,
            sourceId: "src-shared-guide",
            anchorId: "anc-st204-ch3",
            keywords: ["t-Distribution", "Confidence Bounds"],
            coverage: null
          },
          {
            id: "cur-st-o31",
            kind: "Objective",
            title: "Construct 95% confidence intervals under unknown variance",
            parentId: "cur-st-c3",
            sourceId: "src-shared-guide",
            anchorId: "anc-st204-ch3",
            keywords: ["Standard Error", "Degrees of Freedom"],
            coverage: "Covered"
          },
          {
            id: "cur-st-o32",
            kind: "Objective",
            title: "Evaluate sample size sensitivity for bounded margin of error",
            parentId: "cur-st-c3",
            sourceId: "src-shared-guide",
            anchorId: "anc-st204-ch3",
            keywords: ["Margin of Error", "Power"],
            coverage: "In Progress"
          }
        ],
        "mod-en210-2026": [
          {
            id: "cur-en-u7",
            kind: "Unit",
            title: "Unit 7: Empirical Uncertainty Reporting",
            parentId: null,
            sourceId: "src-shared-guide",
            anchorId: "anc-en210-ch7",
            keywords: ["Assumptions", "Precision"],
            coverage: null
          },
          {
            id: "cur-en-o71",
            kind: "Objective",
            title: "Document statistical assumptions clearly alongside technical tables",
            parentId: "cur-en-u7",
            sourceId: "src-shared-guide",
            anchorId: "anc-en210-ch7",
            keywords: ["Evidence", "Clarity"],
            coverage: "Covered"
          }
        ],
        "mod-ph112-2026": [
          {
            id: "cur-ph-o1",
            kind: "Objective",
            title: "Contrast procedural fairness and outcome parity in automated screening",
            parentId: null,
            sourceId: null,
            anchorId: null,
            keywords: ["Fairness", "Transparency"],
            coverage: "In Progress"
          },
          {
            id: "cur-ph-o2",
            kind: "Objective",
            title: "Identify accountability gaps in multi-vendor data pipelines",
            parentId: null,
            sourceId: null,
            anchorId: null,
            keywords: ["Custody", "Auditability"],
            coverage: "Not Started"
          }
        ],
        "mod-ma208-2026": [
          {
            id: "cur-ma-c4",
            kind: "Chapter",
            title: "Chapter 4: Singular Value Decomposition",
            parentId: null,
            sourceId: "src-ma208-syllabus",
            anchorId: "anc-ma208-p2",
            keywords: ["Eigenvalues", "Orthogonality", "Low-Rank"],
            coverage: null
          },
          {
            id: "cur-ma-o41",
            kind: "Objective",
            title: "Derive thin SVD and Eckart-Young best rank-k approximation",
            parentId: "cur-ma-c4",
            sourceId: "src-ma208-syllabus",
            anchorId: "anc-ma208-p2",
            keywords: ["Frobenius Norm", "Spectral"],
            coverage: "Covered"
          }
        ]
      }
    };
  }

  function buildStressDataset() {
    var base = buildStandardDataset();
    base.datasetName = "stress";
    base.programme.title = "BSc Computational Engineering & Quantitative Systems (Extended Multi-Period Honours Track)";
    var reducedCaps = [2, 2, 2, 1.5, 1.5, 2, 1];
    base.schedule.forEach(function(day,i){day.capacityHours = reducedCaps[i];});
    base.tasks[2].estHours = 5.5;
    base.tasks[4].estHours = 4.0;
    base.modules[0].title = "Algorithms, Asymptotic Complexity, Randomized Approximation & Distributed Graph Theory";
    base.modules[3].title = "Ethics of Autonomous Information Infrastructures & Public Data Governance (Zero-Document Manual Setup)";
    base.assessments[0].title = "Project 1: Long-Unbroken-Identifier-Stress_Test_2026_Multi_Revision_Interval_Estimation_Report_v4_FINAL";
    base.assessments[3].officialDue = "Unknown (awaiting departmental senate schedule)";
    base.assessments[3].personalTarget = "Unset";
    base.tasks[2].title = "Unbroken_token_stress_check_verify_wrapping_without_horizontal_overflow_across_narrow_viewports_2026";
    return base;
  }

  // Synthetic calendar allocations, not a production scheduler.
  function syncAvailability(data) {
    var round = function(n){return Math.round(n*10)/10;};
    var a = data.availability;
    a.weeklyTargetHours = round(data.schedule.reduce(function(n,day){return n+day.capacityHours;},0));
    a.plannedHours = round(data.sessions.filter(function(s){return !s.missed;}).reduce(function(n,s){return n+s.durationHours;},0));
    a.shortfallHours = round(data.tasks.filter(function(t){return t.state==="Unscheduled"&&data.modules.some(function(m){return m.id===t.moduleId&&!m.archived;});}).reduce(function(n,t){return n+Math.max(0,t.estHours-t.actualHours);},0));
    a.overallocatedHours = round(Math.max(0,a.plannedHours-a.weeklyTargetHours));
    a.shortfallSummary = a.shortfallHours.toFixed(1)+"h of remaining work has no assigned study block. Daily hour caps alone do not establish a feasible time slot.";
    return a;
  }

  window.AcademIQ.syncAvailability = syncAvailability;
  window.AcademIQ.createDataset = function (mode) {
    var data = mode === "stress" ? buildStressDataset() : buildStandardDataset();
    data.extractions.forEach(function(e){e.evidenceState=e.status;});
    // Explicit synthetic task links. Sharing an assessment does not identify a task.
    var links={"ses-1":"tsk-1","ses-2":"tsk-2","ses-4":"tsk-4","ses-5":"tsk-1","ses-6":"tsk-2","ses-7":"tsk-2","ses-8":"tsk-4"};
    data.sessions.forEach(function(s){s.taskId=links[s.id]||null;});
    data.nextManualId=1;
    syncAvailability(data);
    return data;
  };
})();
