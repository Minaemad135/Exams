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
  { id: 'lvl-3', name: 'الثالث الابتدائي' },
  { id: 'lvl-4', name: 'الرابع الابتدائي' },
  { id: 'lvl-youth', name: 'شباب' },
  { id: 'lvl-grad', name: 'خريجين' },
]

export const SEED_EVALUATORS: Evaluator[] = [
  {
    id: 'eval-1',
    username: 'sara',
    fullName: 'Sara Al-Harbi',
    status: 'active',
    passwordHash: EVAL_PASSWORD_HASH,
    createdAt: CREATED,
  },
  {
    id: 'eval-2',
    username: 'omar',
    fullName: 'Omar Nasser',
    status: 'active',
    passwordHash: EVAL_PASSWORD_HASH,
    createdAt: CREATED,
  },
  {
    id: 'eval-3',
    username: 'layla',
    fullName: 'Layla Ahmed',
    status: 'active',
    passwordHash: EVAL_PASSWORD_HASH,
    createdAt: CREATED,
  },
]

export const SEED_STUDENTS: Student[] = [
  {
    id: 'stu-1',
    studentId: 'S1001',
    username: 'ahmed',
    fullName: 'أحمد محمد',
    levelId: 'lvl-3',
    status: 'active',
    createdAt: CREATED,
  },
  {
    id: 'stu-2',
    studentId: 'S1002',
    username: 'mona',
    fullName: 'منى عبدالله',
    levelId: 'lvl-4',
    status: 'active',
    createdAt: CREATED,
  },
  {
    id: 'stu-3',
    studentId: 'S1003',
    username: 'khalid',
    fullName: 'خالد سعيد',
    levelId: 'lvl-youth',
    status: 'active',
    createdAt: CREATED,
  },
  {
    id: 'stu-4',
    studentId: 'S1004',
    username: 'fatima',
    fullName: 'فاطمة الزهراء',
    levelId: 'lvl-3',
    status: 'active',
    createdAt: CREATED,
  },
  {
    id: 'stu-5',
    studentId: 'S1005',
    username: 'yousef',
    fullName: 'يوسف إبراهيم',
    levelId: 'lvl-3',
    status: 'active',
    createdAt: CREATED,
  },
  {
    id: 'stu-6',
    studentId: 'S1006',
    username: 'noura',
    fullName: 'نورة سالم',
    levelId: 'lvl-4',
    status: 'active',
    createdAt: CREATED,
  },
  {
    id: 'stu-7',
    studentId: 'S1007',
    username: 'ali',
    fullName: 'علي حسن',
    levelId: 'lvl-4',
    status: 'inactive',
    createdAt: CREATED,
  },
  {
    id: 'stu-8',
    studentId: 'S1008',
    username: 'mariam',
    fullName: 'مريم يوسف',
    levelId: 'lvl-youth',
    status: 'active',
    createdAt: CREATED,
  },
  {
    id: 'stu-9',
    studentId: 'S1009',
    username: 'hassan',
    fullName: 'حسن أحمد',
    levelId: 'lvl-grad',
    status: 'active',
    createdAt: CREATED,
  },
  {
    id: 'stu-10',
    studentId: 'S1010',
    username: 'salma',
    fullName: 'سلمى خالد',
    levelId: 'lvl-grad',
    status: 'inactive',
    createdAt: CREATED,
  },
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
  },
  {
    evaluatorId: 'eval-3',
    mode: 'assigned',
    levelIds: [],
    studentIds: ['stu-8', 'stu-9'],
  },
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
    id: 'fld-1',
    name: 'الالتزام',
    defaultMaxScore: 7,
    description: 'الالتزام بالحضور والتعليمات',
    createdAt: CREATED,
  },
  {
    id: 'fld-2',
    name: 'الجودة',
    defaultMaxScore: 3,
    description: 'جودة الأداء والمخرجات',
    createdAt: CREATED,
  },
  {
    id: 'fld-3',
    name: 'الإبداع',
    defaultMaxScore: 4,
    description: 'الأصالة والأفكار المبتكرة',
    createdAt: CREATED,
  },
  {
    id: 'fld-4',
    name: 'الدقة',
    defaultMaxScore: 4,
    description: 'دقة العمل وتفاصيله',
    createdAt: CREATED,
  },
  {
    id: 'fld-5',
    name: 'العرض',
    defaultMaxScore: 2,
    description: 'وضوح العرض والتقديم',
    createdAt: CREATED,
  },
  {
    id: 'fld-6',
    name: 'المشاركة',
    defaultMaxScore: 5,
    description: 'المشاركة الفعالة في الأنشطة',
    createdAt: CREATED,
  },
]

export const SEED_TASKS: Task[] = [
  {
    id: 'task-1',
    name: 'المشاركة الصفية',
    description: 'تقييم مشاركة الطالب داخل الصف',
    type: 'common',
    levelIds: [],
    periodId: 'per-1',
    status: 'active',
    fields: [
      { fieldId: 'fld-1', maxScore: 5 },
      { fieldId: 'fld-6', maxScore: 5 },
    ],
    createdAt: CREATED,
  },
  {
    id: 'task-2',
    name: 'المشروع النهائي',
    description: 'مشروع ختامي يقيس الإبداع والدقة والعرض',
    type: 'level',
    levelIds: ['lvl-3', 'lvl-4'],
    periodId: 'per-1',
    status: 'active',
    fields: [
      { fieldId: 'fld-3', maxScore: 4 },
      { fieldId: 'fld-4', maxScore: 4 },
      { fieldId: 'fld-5', maxScore: 2 },
    ],
    createdAt: CREATED,
  },
  {
    id: 'task-3',
    name: 'التقييم الشهري',
    description: 'تقييم شهري قصير',
    type: 'common',
    levelIds: [],
    periodId: 'per-1',
    status: 'inactive',
    fields: [
      { fieldId: 'fld-1', maxScore: 7 },
      { fieldId: 'fld-2', maxScore: 3 },
    ],
    createdAt: CREATED,
  },
]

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
    id: 'evr-2',
    evaluatorId: 'eval-1',
    studentId: 'stu-4',
    periodId: 'per-1',
    levelId: 'lvl-3',
    submitted: true,
    updatedAt: '2026-02-11T10:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 5, 'fld-6': 4 },
      'task-2': { 'fld-3': 4, 'fld-4': 3, 'fld-5': 2 },
    },
  },
  {
    id: 'evr-3',
    evaluatorId: 'eval-1',
    studentId: 'stu-5',
    periodId: 'per-1',
    levelId: 'lvl-3',
    submitted: false,
    updatedAt: '2026-02-12T10:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 3, 'fld-6': 4 },
      'task-2': { 'fld-3': 2, 'fld-4': null, 'fld-5': null },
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
  {
    id: 'evr-7',
    evaluatorId: 'eval-2',
    studentId: 'stu-3',
    periodId: 'per-1',
    levelId: 'lvl-youth',
    submitted: true,
    updatedAt: '2026-02-15T09:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 4, 'fld-6': 4 },
    },
  },
  {
    id: 'evr-8',
    evaluatorId: 'eval-2',
    studentId: 'stu-6',
    periodId: 'per-1',
    levelId: 'lvl-4',
    submitted: false,
    updatedAt: '2026-02-15T13:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 4, 'fld-6': 3 },
      'task-2': { 'fld-3': 2, 'fld-4': 2, 'fld-5': null },
    },
  },
  {
    id: 'evr-9',
    evaluatorId: 'eval-2',
    studentId: 'stu-8',
    periodId: 'per-1',
    levelId: 'lvl-youth',
    submitted: true,
    updatedAt: '2026-02-16T09:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 5, 'fld-6': 5 },
    },
  },
  {
    id: 'evr-10',
    evaluatorId: 'eval-2',
    studentId: 'stu-9',
    periodId: 'per-1',
    levelId: 'lvl-grad',
    submitted: true,
    updatedAt: '2026-02-16T15:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 3, 'fld-6': 5 },
    },
  },
  {
    id: 'evr-11',
    evaluatorId: 'eval-3',
    studentId: 'stu-8',
    periodId: 'per-1',
    levelId: 'lvl-youth',
    submitted: true,
    updatedAt: '2026-02-17T10:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 4, 'fld-6': 5 },
    },
  },
  {
    id: 'evr-12',
    evaluatorId: 'eval-3',
    studentId: 'stu-9',
    periodId: 'per-1',
    levelId: 'lvl-grad',
    submitted: true,
    updatedAt: '2026-02-17T12:00:00.000Z',
    scores: {
      'task-1': { 'fld-1': 4, 'fld-6': 4 },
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
