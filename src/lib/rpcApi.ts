import type {
  AccountStatus,
  AccessMode,
  EvaluationField,
  EvaluationPeriod,
  EvaluationRecord,
  Evaluator,
  EvaluatorAssignment,
  LevelPublication,
  SessionUser,
  Student,
  StudentLevel,
  Task,
} from '@/types'
import type {
  EvaluatorInput,
  FieldInput,
  PeriodInput,
  ScoreInput,
  StudentInput,
  TaskInput,
} from '@/store/dataStore'
import {
  callRpc,
  type RpcFailure,
  type RpcResult,
  type RpcResultWithData,
} from '@/lib/rpc'

export type ApiEvaluator = Omit<Evaluator, 'passwordHash'>

export interface LoadedData {
  levels: StudentLevel[]
  students: Student[]
  evaluators: ApiEvaluator[]
  assignments: EvaluatorAssignment[]
  evaluations: EvaluationRecord[]
  fields: EvaluationField[]
  tasks: Task[]
  periods: EvaluationPeriod[]
  publications: LevelPublication[]
}

export type SetupStatusResponse =
  | { ok: true; adminInitialized: boolean }
  | RpcFailure

export type LoginResponse =
  | { ok: true; token: string; user: SessionUser }
  | RpcFailure

export type MeResponse = { ok: true; user: SessionUser } | RpcFailure

export type AddEvaluatorInput = EvaluatorInput & { password: string }

export const rpcApi = {
  setupStatus: () => callRpc<SetupStatusResponse>('rpc_setup_status'),

  bootstrapAdmin: (setupToken: string, password: string) =>
    callRpc<RpcResult>('rpc_bootstrap_admin', {
      p_setup_token: setupToken,
      p_password: password,
    }),

  loginStaff: (username: string, password: string) =>
    callRpc<LoginResponse>('rpc_login_staff', {
      p_username: username,
      p_password: password,
    }),

  loginStudent: (identifier: string) =>
    callRpc<LoginResponse>('rpc_login_student', {
      p_identifier: identifier,
    }),

  logout: (token: string) =>
    callRpc<RpcResult>('rpc_logout', { p_token: token }),

  me: (token: string) =>
    callRpc<MeResponse>('rpc_me', { p_token: token }),

  changePassword: (
    token: string,
    currentPassword: string,
    newPassword: string,
  ) =>
    callRpc<RpcResult>('rpc_change_password', {
      p_token: token,
      p_current_password: currentPassword,
      p_new_password: newPassword,
    }),

  impersonateStudent: (token: string, studentId: string) =>
    callRpc<LoginResponse>('rpc_impersonate_student', {
      p_token: token,
      p_student_id: studentId,
    }),

  endImpersonation: (token: string) =>
    callRpc<RpcResult>('rpc_end_impersonation', { p_token: token }),

  loadData: (token: string) =>
    callRpc<LoadedData>('rpc_load_data', { p_token: token }),

  saveScore: (token: string, input: ScoreInput, allowClosed = false) =>
    callRpc<RpcResult>('rpc_save_score', {
      p_token: token,
      p_evaluator_id: input.evaluatorId,
      p_student_id: input.studentId,
      p_period_id: input.periodId,
      p_task_id: input.taskId,
      p_field_id: input.fieldId,
      p_value: input.value,
      p_allow_closed: allowClosed,
    }),

  submitEvaluation: (
    token: string,
    evaluatorId: string,
    studentId: string,
    periodId: string,
    allowClosed = false,
  ) =>
    callRpc<RpcResult>('rpc_submit_evaluation', {
      p_token: token,
      p_evaluator_id: evaluatorId,
      p_student_id: studentId,
      p_period_id: periodId,
      p_allow_closed: allowClosed,
    }),

  addLevel: (token: string, name: string) =>
    callRpc<RpcResultWithData<StudentLevel>>('rpc_add_level', {
      p_token: token,
      p_name: name,
    }),

  updateLevel: (token: string, id: string, name: string) =>
    callRpc<RpcResult>('rpc_update_level', {
      p_token: token,
      p_id: id,
      p_name: name,
    }),

  deleteLevel: (token: string, id: string) =>
    callRpc<RpcResult>('rpc_delete_level', {
      p_token: token,
      p_id: id,
    }),

  addStudent: (token: string, input: StudentInput) =>
    callRpc<RpcResultWithData<Student>>('rpc_add_student', {
      p_token: token,
      p_full_name: input.fullName,
      p_student_id: input.studentId,
      p_username: input.username,
      p_level_id: input.levelId,
      p_status: input.status,
    }),

  updateStudent: (token: string, id: string, input: StudentInput) =>
    callRpc<RpcResult>('rpc_update_student', {
      p_token: token,
      p_id: id,
      p_full_name: input.fullName,
      p_student_id: input.studentId,
      p_username: input.username,
      p_level_id: input.levelId,
      p_status: input.status,
    }),

  setStudentStatus: (token: string, id: string, status: AccountStatus) =>
    callRpc<RpcResult>('rpc_set_student_status', {
      p_token: token,
      p_id: id,
      p_status: status,
    }),

  addEvaluator: (token: string, input: AddEvaluatorInput) =>
    callRpc<RpcResultWithData<ApiEvaluator>>('rpc_add_evaluator', {
      p_token: token,
      p_full_name: input.fullName,
      p_username: input.username,
      p_password: input.password,
      p_status: input.status,
    }),

  updateEvaluator: (token: string, id: string, input: EvaluatorInput) =>
    callRpc<RpcResult>('rpc_update_evaluator', {
      p_token: token,
      p_id: id,
      p_full_name: input.fullName,
      p_username: input.username,
      p_status: input.status,
    }),

  setEvaluatorStatus: (token: string, id: string, status: AccountStatus) =>
    callRpc<RpcResult>('rpc_set_evaluator_status', {
      p_token: token,
      p_id: id,
      p_status: status,
    }),

  deleteEvaluator: (token: string, id: string) =>
    callRpc<RpcResult>('rpc_delete_evaluator', {
      p_token: token,
      p_id: id,
    }),

  resetEvaluatorPassword: (
    token: string,
    id: string,
    password: string,
  ) =>
    callRpc<RpcResult>('rpc_reset_evaluator_password', {
      p_token: token,
      p_id: id,
      p_password: password,
    }),

  setAssignment: (
    token: string,
    evaluatorId: string,
    mode: AccessMode,
    levelIds: string[],
    studentIds: string[],
  ) =>
    callRpc<RpcResultWithData<EvaluatorAssignment>>('rpc_set_assignment', {
      p_token: token,
      p_evaluator_id: evaluatorId,
      p_mode: mode,
      p_level_ids: levelIds,
      p_student_ids: studentIds,
    }),

  addField: (token: string, input: FieldInput) =>
    callRpc<RpcResultWithData<EvaluationField>>('rpc_add_field', {
      p_token: token,
      p_name: input.name,
      p_default_max_score: input.defaultMaxScore,
      p_description: input.description ?? null,
    }),

  updateField: (token: string, id: string, input: FieldInput) =>
    callRpc<RpcResult>('rpc_update_field', {
      p_token: token,
      p_id: id,
      p_name: input.name,
      p_default_max_score: input.defaultMaxScore,
      p_description: input.description ?? null,
    }),

  deleteField: (token: string, id: string) =>
    callRpc<RpcResult>('rpc_delete_field', {
      p_token: token,
      p_id: id,
    }),

  addTask: (token: string, input: TaskInput) =>
    callRpc<RpcResultWithData<Task>>('rpc_add_task', {
      p_token: token,
      p_name: input.name,
      p_description: input.description ?? null,
      p_type: input.type,
      p_level_ids: input.levelIds,
      p_period_id: input.periodId,
      p_status: input.status,
      p_fields: input.fields,
    }),

  updateTask: (token: string, id: string, input: TaskInput) =>
    callRpc<RpcResult>('rpc_update_task', {
      p_token: token,
      p_id: id,
      p_name: input.name,
      p_description: input.description ?? null,
      p_type: input.type,
      p_level_ids: input.levelIds,
      p_period_id: input.periodId,
      p_status: input.status,
      p_fields: input.fields,
    }),

  deleteTask: (token: string, id: string) =>
    callRpc<RpcResult>('rpc_delete_task', {
      p_token: token,
      p_id: id,
    }),

  setTaskStatus: (token: string, id: string, status: AccountStatus) =>
    callRpc<RpcResult>('rpc_set_task_status', {
      p_token: token,
      p_id: id,
      p_status: status,
    }),

  addPeriod: (token: string, input: PeriodInput) =>
    callRpc<RpcResultWithData<EvaluationPeriod>>('rpc_add_period', {
      p_token: token,
      p_name: input.name,
      p_start_date: input.startDate ?? null,
      p_end_date: input.endDate ?? null,
    }),

  updatePeriod: (token: string, id: string, input: PeriodInput) =>
    callRpc<RpcResult>('rpc_update_period', {
      p_token: token,
      p_id: id,
      p_name: input.name,
      p_start_date: input.startDate ?? null,
      p_end_date: input.endDate ?? null,
    }),

  deletePeriod: (token: string, id: string) =>
    callRpc<RpcResult>('rpc_delete_period', {
      p_token: token,
      p_id: id,
    }),

  activatePeriod: (token: string, id: string) =>
    callRpc<RpcResult>('rpc_activate_period', {
      p_token: token,
      p_id: id,
    }),

  closePeriod: (token: string, id: string) =>
    callRpc<RpcResult>('rpc_close_period', {
      p_token: token,
      p_id: id,
    }),

  duplicatePeriod: (token: string, id: string) =>
    callRpc<RpcResultWithData<EvaluationPeriod>>('rpc_duplicate_period', {
      p_token: token,
      p_id: id,
    }),

  publishLevel: (
    token: string,
    periodId: string,
    levelId: string,
    sources: Record<string, string> = {},
  ) =>
    callRpc<RpcResultWithData<LevelPublication>>('rpc_publish_level', {
      p_token: token,
      p_period_id: periodId,
      p_level_id: levelId,
      p_sources: sources,
    }),

  unpublishLevel: (token: string, periodId: string, levelId: string) =>
    callRpc<RpcResult>('rpc_unpublish_level', {
      p_token: token,
      p_period_id: periodId,
      p_level_id: levelId,
    }),
}
