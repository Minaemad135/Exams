import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileBarChart,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useDataStore } from '@/store/dataStore'
import { getAccessibleStudents } from '@/lib/permissions'
import {
  averagePercent,
  buildResultRows,
  buildStudentResults,
  rankPerformers,
  scoreDistribution,
  summarizeCompletion,
  summarizeTaskCompletion,
  taskAverages,
} from '@/lib/analytics'
import { PageHeader } from '@/components/ui/PageHeader'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import {
  BarList,
  DistributionBars,
  DonutChart,
  StatCard,
} from '@/components/analytics/Charts'

export function EvaluatorDashboard() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const students = useDataStore((s) => s.students)
  const evaluators = useDataStore((s) => s.evaluators)
  const levels = useDataStore((s) => s.levels)
  const tasks = useDataStore((s) => s.tasks)
  const periods = useDataStore((s) => s.periods)
  const assignments = useDataStore((s) => s.assignments)
  const evaluations = useDataStore((s) => s.evaluations)

  const activePeriod = periods.find((p) => p.isActive) ?? periods[0]

  const accessible = user
    ? getAccessibleStudents(user.id, students, assignments)
    : []

  const ownRecords = user
    ? evaluations.filter((record) => record.evaluatorId === user.id)
    : []

  const results = activePeriod
    ? buildStudentResults(accessible, ownRecords, tasks, activePeriod.id)
    : []

  const completion = summarizeCompletion(results)
  const average = averagePercent(results)
  const taskCompletion = summarizeTaskCompletion(results)

  const periodRecords = activePeriod
    ? ownRecords.filter((record) => record.periodId === activePeriod.id)
    : []

  const currentEvaluator = user
    ? evaluators.find((evaluator) => evaluator.id === user.id)
    : undefined

  const resultRows = buildResultRows({
    records: periodRecords,
    students,
    evaluators: currentEvaluator ? [currentEvaluator] : [],
    levels,
    periods,
    tasks,
  })

  const allRows = buildResultRows({
    records: ownRecords,
    students,
    evaluators: currentEvaluator ? [currentEvaluator] : [],
    levels,
    periods,
    tasks,
  })

  const taskPerformance = taskAverages(resultRows)
  const distribution = scoreDistribution(resultRows)
  const performers = rankPerformers(resultRows)

  const unfinished = results
    .filter(
      (result) =>
        !result.progress.completed && result.progress.totalTasks > 0,
    )
    .sort((a, b) => b.progress.percent - a.progress.percent)
    .slice(0, 5)

  const recent = allRows.slice(0, 5)

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString(i18n.language, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })

  const statusLabel = (completed: boolean) =>
    t(completed ? 'evaluation.completed' : 'evaluation.notCompleted')

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dashboard.evaluatorTitle')}
        description={t('dashboard.evaluatorBody')}
        badge={
          activePeriod ? (
            <Badge tone="primary">{activePeriod.name}</Badge>
          ) : (
            <Badge tone="warning">{t('dashboard.noActivePeriod')}</Badge>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('dashboard.assignedStudents')}
          value={accessible.length}
          icon={Users}
        />
        <StatCard
          label={t('dashboard.completedStudents')}
          value={completion.completed}
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label={t('dashboard.notCompletedStudents')}
          value={completion.notCompleted}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label={t('dashboard.averageScore')}
          value={average === null ? '—' : `${average}%`}
          hint={t('dashboard.averageScoreHint')}
          icon={Target}
          tone="secondary"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.evaluationProgress')}
            </h2>
          </CardHeader>
          <CardBody>
            <DonutChart
              percent={completion.percent}
              label={t('dashboard.completedStudents')}
              caption={t('dashboard.completionCaption', {
                completed: completion.completed,
                total: completion.total,
              })}
            />
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-text-muted">
                  {t('dashboard.studentsEvaluated')}
                </span>
                <span className="font-medium text-text">
                  {results.filter((result) => result.progress.filledFields > 0).length}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-text-muted">
                  {t('dashboard.taskCompletion')}
                </span>
                <span className="font-medium text-text">
                  {taskCompletion.percent}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-secondary"
                  style={{ width: `${taskCompletion.percent}%` }}
                />
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.unfinished')}
            </h2>
            <Link
              to="/evaluator/evaluation"
              className="text-xs font-medium text-primary hover:underline"
            >
              {t('dashboard.viewAll')}
            </Link>
          </CardHeader>
          <CardBody className="space-y-2">
            {unfinished.length === 0 ? (
              <p className="text-sm text-text-muted">
                {t('dashboard.allCaughtUp')}
              </p>
            ) : (
              unfinished.map((result) => (
                <div
                  key={result.student.id}
                  className="rounded-xl bg-muted/30 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm text-text">
                      {result.student.fullName}
                    </span>
                    <Link
                      to={`/evaluator/evaluation?student=${result.student.id}`}
                      className="shrink-0 text-xs font-medium text-primary hover:underline"
                    >
                      {t('evaluation.evaluate')}
                    </Link>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${result.progress.percent}%` }}
                      />
                    </div>
                    <span className="text-xs text-text-muted">
                      {result.progress.percent}%
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.recentlyEvaluated')}
            </h2>
            <Link
              to="/evaluator/results"
              className="text-xs font-medium text-primary hover:underline"
            >
              {t('dashboard.viewAll')}
            </Link>
          </CardHeader>
          <CardBody className="space-y-2">
            {recent.length === 0 ? (
              <p className="text-sm text-text-muted">
                {t('dashboard.noActivity')}
              </p>
            ) : (
              recent.map((row) => (
                <div
                  key={row.record.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-muted/30 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm text-text">
                      {row.student.fullName}
                    </p>
                    <p className="text-xs text-text-muted">
                      {formatDate(row.record.updatedAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-medium text-text">
                      {row.progress.score} / {row.progress.maxScore}
                    </span>
                    <Badge
                      tone={row.progress.completed ? 'success' : 'neutral'}
                    >
                      {statusLabel(row.progress.completed)}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.avgScorePerTask')}
            </h2>
          </CardHeader>
          <CardBody>
            <BarList
              items={taskPerformance.map((task) => ({
                key: task.taskId,
                label: task.name,
                value: task.average,
                caption: t('dashboard.evaluationsCount', {
                  count: task.count,
                }),
              }))}
              max={10}
              emptyLabel={t('dashboard.noData')}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.scoreDistribution')}
            </h2>
          </CardHeader>
          <CardBody>
            {resultRows.length === 0 ? (
              <p className="text-sm text-text-muted">
                {t('dashboard.noData')}
              </p>
            ) : (
              <DistributionBars buckets={distribution} />
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-text">
              <TrendingUp className="h-4 w-4 text-success" />
              {t('dashboard.highestPerforming')}
            </h2>
          </CardHeader>
          <CardBody className="space-y-2">
            {performers.slice(0, 5).map((performer, index) => (
              <div
                key={performer.student.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-muted/30 px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success/15 text-xs font-semibold text-success">
                    {index + 1}
                  </span>
                  <span className="text-sm text-text">
                    {performer.student.fullName}
                  </span>
                </div>
                <span className="text-sm font-semibold text-text">
                  {Math.round(performer.percent)}%
                </span>
              </div>
            ))}
            {performers.length === 0 && (
              <p className="text-sm text-text-muted">
                {t('dashboard.noData')}
              </p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-text">
              <Activity className="h-4 w-4 text-warning" />
              {t('dashboard.lowestPerforming')}
            </h2>
          </CardHeader>
          <CardBody className="space-y-2">
            {[...performers]
              .reverse()
              .slice(0, 5)
              .map((performer, index) => (
                <div
                  key={performer.student.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-muted/30 px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-warning/15 text-xs font-semibold text-warning">
                      {index + 1}
                    </span>
                    <span className="text-sm text-text">
                      {performer.student.fullName}
                    </span>
                  </div>
                  <span className="text-sm font-semibold text-text">
                    {Math.round(performer.percent)}%
                  </span>
                </div>
              ))}
            {performers.length === 0 && (
              <p className="text-sm text-text-muted">
                {t('dashboard.noData')}
              </p>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          to="/evaluator/students"
          className="group rounded-2xl border border-border bg-surface p-4 shadow-card transition-colors hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Users className="h-4 w-4" />
            </span>
            <ArrowRight className="h-4 w-4 text-text-muted rtl:rotate-180" />
          </div>
          <p className="mt-3 text-sm font-semibold text-text">
            {t('nav.students')}
          </p>
        </Link>
        <Link
          to="/evaluator/evaluation"
          className="group rounded-2xl border border-border bg-surface p-4 shadow-card transition-colors hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ClipboardCheck className="h-4 w-4" />
            </span>
            <ArrowRight className="h-4 w-4 text-text-muted rtl:rotate-180" />
          </div>
          <p className="mt-3 text-sm font-semibold text-text">
            {t('nav.evaluation')}
          </p>
        </Link>
        <Link
          to="/evaluator/results"
          className="group rounded-2xl border border-border bg-surface p-4 shadow-card transition-colors hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileBarChart className="h-4 w-4" />
            </span>
            <ArrowRight className="h-4 w-4 text-text-muted rtl:rotate-180" />
          </div>
          <p className="mt-3 text-sm font-semibold text-text">
            {t('nav.myResults')}
          </p>
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg-subtle/60 px-3 py-2 text-xs text-text-muted">
        <span>{t('dashboard.ownDataOnly')}</span>
        <Link
          to="/evaluator/evaluation"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          {t('evaluation.evaluate')}
          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
        </Link>
      </div>
    </div>
  )
}
