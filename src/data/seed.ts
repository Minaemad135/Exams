import type {
  AdminAccount,
  Evaluator,
  EvaluatorAssignment,
  EvaluationField,
  EvaluationPeriod,
  EvaluationRecord,
  LevelPublication,
  PublishedStudentResult,
  Student,
  StudentLevel,
  Task,
} from '@/types'
import { getApplicableTasks, getEvaluationProgress } from '@/lib/evaluation'

/**
 * Illustrative demo accounts for the frontend prototype only.
 * Passwords are stored as SHA-256 hashes of the documented demo
 * credentials — this is NOT real security and must be replaced by a
 * backend authentication service later.
 *
 * Demo credentials:
 *   Admin      → admin / admin123
 *   Evaluators → sara / eval123, omar / eval123, layla / eval123
 *   Students   → login with Student ID or username, no password
 */
export const ADMIN_ACCOUNT: AdminAccount & { passwordHash: string } = {
  id: 'admin-1',
  username: 'admin',
  fullName: 'Portal Administrator',
  passwordHash:
    '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9',
}

const EVAL_PASSWORD_HASH =
  '0f26a1586b0de37191353dbbf51e800294d7760cdd237b2bed42c119a5659aa4'

const CREATED = '2026-01-01T00:00:00.000Z'

export const SEED_LEVELS: StudentLevel[] = [
  { id: 'lvl-grad', name: 'شباب و خريجيين' },
]

export const SEED_EVALUATORS: Evaluator[] = [
  {
    id: 'eval-1',
    username: 'marina',
    fullName: 'Marina',
    status: 'active',
    passwordHash: EVAL_PASSWORD_HASH,
    createdAt: CREATED,
  },
  {
    id: 'eval-2',
    username: 'danial',
    fullName: 'Danial',
    status: 'active',
    passwordHash: EVAL_PASSWORD_HASH,
    createdAt: CREATED,
  }
]

export const SEED_STUDENTS: Student[] = [
  {
    id: 'stu-1',
    studentId: 'S1001',
    username: 'marina',
    fullName: 'مارينا',
    levelId: 'lvl-3',
    status: 'active',
    createdAt: CREATED,
  },
  {
    id: 'stu-2',
    studentId: 'S1002',
    username: 'mario',
    fullName: 'ماريو',
    levelId: 'lvl-4',
    status: 'active',
    createdAt: CREATED,
  }
]

export const SEED_ASSIGNMENTS: EvaluatorAssignment[] = [
  {
    evaluatorId: 'eval-1',
    mode: 'assigned',
    levelIds: ['lvl-3'],
    studentIds: ['stu-2'],
  },
  {
    evaluatorId: 'eval-2',
    mode: 'all',
    levelIds: [],
    studentIds: [],
  }
]

export const SEED_PERIODS: EvaluationPeriod[] = [
  {
    id: 'per-1',
    name: 'الفصل الأول',
    startDate: '2026-01-15',
    endDate: '2026-03-15',
    status: 'active',
    published: true,
    createdAt: CREATED,
  },
  {
    id: 'per-2',
    name: 'الفصل الثاني',
    startDate: '2026-03-20',
    endDate: '2026-06-10',
    status: 'closed',
    published: false,
    createdAt: CREATED,
  },
]

export const SEED_FIELDS: EvaluationField[] = [
  {
    id: "fld-1",
    name: "تسميع اللحن",
    defaultMaxScore: 7,
    description: "تسميع اللحن",
    createdAt: CREATED,
  },
  {
    id: "fld-2",
    name: "تسميع غيابي",
    defaultMaxScore: 3,
    description: "تسميع غيابي",
    createdAt: CREATED,
  },
];

export const SEED_TASKS: Task[] = [
  {
    id: "task-1",
    name: "لحن الهوس الرابع",
    description: "لحن الهوس الرابع",
    type: "common",
    levelIds: [],
    periodId: "per-1",
    status: "active",
    fields: [
      { fieldId: "fld-1", maxScore: 7 },
      { fieldId: "fld-2", maxScore: 3 },
    ],
    createdAt: CREATED,
  },
  {
    id: "task-2",
    name: "لحن الهوس التاني",
    description: "لحن الهوس التاني",
    type: "level",
    levelIds: ["lvl-3", "lvl-4"],
    periodId: "per-1",
    status: "active",
    fields: [
      { fieldId: "fld-1", maxScore: 7 },
      { fieldId: "fld-2", maxScore: 3 },
    ],
    createdAt: CREATED,
  },
  {
    id: "task-3",
    name: "لحن تي شوري",
    description: "لحن تي شوري",
    type: "common",
    levelIds: [],
    periodId: "per-1",
    status: "inactive",
    fields: [
      { fieldId: "fld-1", maxScore: 7 },
      { fieldId: "fld-2", maxScore: 3 },
    ],
    createdAt: CREATED,
  },
];

export const SEED_EVALUATIONS: EvaluationRecord[] = [
  {
    id: 'evr-1',
    evaluatorId: 'eval-1',
    studentId: 'stu-1',
    periodId: 'per-1',
    levelId: 'lvl-3',
    submitted: true,
    updatedAt: '2026-02-10T10:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 4, 'fld-6': 5 },
      'task-2': { 'fld-3': 3, 'fld-4': 4, 'fld-5': 2 },
    },
  },
  {
    id: 'evr-4',
    evaluatorId: 'eval-1',
    studentId: 'stu-2',
    periodId: 'per-1',
    levelId: 'lvl-4',
    submitted: true,
    updatedAt: '2026-02-13T10:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 4, 'fld-6': 5 },
      'task-2': { 'fld-3': 3, 'fld-4': 4, 'fld-5': 1 },
    },
  },
  {
    id: 'evr-5',
    evaluatorId: 'eval-2',
    studentId: 'stu-1',
    periodId: 'per-1',
    levelId: 'lvl-3',
    submitted: true,
    updatedAt: '2026-02-14T09:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 5, 'fld-6': 5 },
      'task-2': { 'fld-3': 4, 'fld-4': 4, 'fld-5': 2 },
    },
  },
  {
    id: 'evr-6',
    evaluatorId: 'eval-2',
    studentId: 'stu-2',
    periodId: 'per-1',
    levelId: 'lvl-4',
    submitted: true,
    updatedAt: '2026-02-14T11:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 3, 'fld-6': 4 },
      'task-2': { 'fld-3': 2, 'fld-4': 3, 'fld-5': 2 },
    },
  },
]

function buildSeedPublication(
  periodId: string,
  levelId: string,
): LevelPublication {
  const students = SEED_STUDENTS.filter(
    (student) => student.levelId === levelId && student.status === 'active',
  )

  const entries: PublishedStudentResult[] = students.map((student) => {
    const candidates = SEED_EVALUATIONS.filter(
      (record) =>
        record.studentId === student.id && record.periodId === periodId,
    )

    let bestProgress = getEvaluationProgress(
      undefined,
      getApplicableTasks(SEED_TASKS, student.levelId, periodId),
    )
    let bestRank = -1

    for (const candidate of candidates) {
      const progress = getEvaluationProgress(
        candidate,
        getApplicableTasks(SEED_TASKS, candidate.levelId, periodId),
      )
      const rank = (progress.completed ? 100000 : 0) + progress.score
      if (rank > bestRank) {
        bestRank = rank
        bestProgress = progress
      }
    }

    return {
      studentId: student.id,
      levelId,
      overallScore: bestProgress.score,
      maxScore: bestProgress.maxScore,
      completed: bestProgress.completed,
      tasks: bestProgress.tasks.map(({ task, progress }) => ({
        taskId: task.id,
        name: task.name,
        score: progress.score,
        maxScore: progress.maxScore,
        completed: progress.complete,
      })),
    }
  })

  return {
    id: `pub-${periodId}-${levelId}`,
    periodId,
    levelId,
    publishedAt: '2026-03-01T10:00:00.000Z',
    publishedBy: ADMIN_ACCOUNT.id,
    entries,
  }
}

export const SEED_PUBLICATIONS: LevelPublication[] = [
  buildSeedPublication('per-1', 'lvl-3'),
]
