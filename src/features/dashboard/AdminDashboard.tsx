import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  ListChecks,
  Send,
  Shuffle,
  Target,
  TrendingUp,
  UserCog,
  Users,
} from 'lucide-react'
import { useDataStore } from '@/store/dataStore'
import {
  averagePercent,
  buildResultRows,
  buildStudentResults,
  performanceByEvaluator,
  performanceByLevel,
  rankPerformers,
  scoreDistribution,
  summarizeCompletion,
  summarizeTaskCompletion,
  taskAverages,
} from '@/lib/analytics'
import { PageHeader } from '@/components/ui/PageHeader'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import {
  BarList,
  DistributionBars,
  DonutChart,
  StatCard,
} from '@/components/analytics/Charts'

export function AdminDashboard() {
  const { t, i18n } = useTranslation()
  const students = useDataStore((s) => s.students)
  const evaluators = useDataStore((s) => s.evaluators)
  const levels = useDataStore((s) => s.levels)
  const tasks = useDataStore((s) => s.tasks)
  const periods = useDataStore((s) => s.periods)
  const evaluations = useDataStore((s) => s.evaluations)

  const activePeriod = periods.find((p) => p.status === 'active')
  const activeStudents = students.filter((student) => student.status === 'active')

  const studentResults = activePeriod
    ? buildStudentResults(students, evaluations, tasks, activePeriod.id).filter(
        (result) => result.student.status === 'active',
      )
    : []
  const completion = summarizeCompletion(studentResults)

  const periodRecords = activePeriod
    ? evaluations.filter((record) => record.periodId === activePeriod.id)
    : []

  const resultRows = buildResultRows({
    records: periodRecords,
    students,
    evaluators,
    levels,
    periods,
    tasks,
  })
  const allRows = buildResultRows({
    records: evaluations,
    students,
    evaluators,
    levels,
    periods,
    tasks,
  })

  const average = averagePercent(resultRows)
  const levelPerformance = performanceByLevel(resultRows)
  const evaluatorPerformance = performanceByEvaluator(resultRows)
  const taskPerformance = taskAverages(resultRows)
  const distribution = scoreDistribution(resultRows)
  const taskCompletion = summarizeTaskCompletion(resultRows)
  const performers = rankPerformers(resultRows)
  const recent = allRows.slice(0, 6)

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString(i18n.language, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })

  const statusLabel = (completed: boolean) =>
    t(completed ? 'evaluation.completed' : 'evaluation.notCompleted')

  const quickLinks = [
    { to: '/admin/students', labelKey: 'nav.students', icon: Users },
    { to: '/admin/evaluators', labelKey: 'nav.evaluators', icon: UserCog },
    { to: '/admin/tasks', labelKey: 'nav.tasks', icon: ClipboardList },
    { to: '/admin/fields', labelKey: 'nav.evaluationFields', icon: ListChecks },
    { to: '/admin/assignments', labelKey: 'nav.assignments', icon: Shuffle },
    {
      to: '/admin/periods',
      labelKey: 'nav.evaluationPeriods',
      icon: CalendarRange,
    },
    { to: '/admin/results', labelKey: 'nav.globalResults', icon: BarChart3 },
    { to: '/admin/publish', labelKey: 'nav.publishResults', icon: Send },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dashboard.adminTitle')}
        description={t('dashboard.adminBody')}
        badge={
          activePeriod ? (
            <Badge tone="primary">{activePeriod.name}</Badge>
          ) : (
            <Badge tone="warning">{t('dashboard.noActivePeriod')}</Badge>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label={t('dashboard.totalStudents')}
          value={students.length}
          hint={t('dashboard.activeStudentsHint', {
            count: activeStudents.length,
          })}
          icon={Users}
        />
        <StatCard
          label={t('dashboard.totalEvaluators')}
          value={evaluators.length}
          hint={t('dashboard.activeEvaluatorsHint', {
            count: evaluators.filter((e) => e.status === 'active').length,
          })}
          icon={UserCog}
          tone="secondary"
        />
        <StatCard
          label={t('dashboard.totalTasks')}
          value={tasks.length}
          hint={t('dashboard.activeTasksHint', {
            count: tasks.filter((task) => task.status === 'active').length,
          })}
          icon={ClipboardList}
          tone="neutral"
        />
        <StatCard
          label={t('dashboard.totalPeriods')}
          value={periods.length}
          icon={CalendarRange}
          tone="warning"
        />
        <StatCard
          label={t('dashboard.completedStudents')}
          value={completion.completed}
          hint={t('dashboard.notCompletedHint', {
            count: completion.notCompleted,
          })}
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label={t('dashboard.completion')}
          value={`${completion.percent}%`}
          hint={t('dashboard.outOfTotal', { count: completion.total })}
          icon={Target}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.overallCompletion')}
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
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-muted/40 p-3">
                <p className="text-xs text-text-muted">
                  {t('dashboard.completedStudents')}
                </p>
                <p className="text-lg font-semibold text-success">
                  {completion.completed}
                </p>
              </div>
              <div className="rounded-xl bg-muted/40 p-3">
                <p className="text-xs text-text-muted">
                  {t('dashboard.notCompletedStudents')}
                </p>
                <p className="text-lg font-semibold text-text">
                  {completion.notCompleted}
                </p>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.analytics')}
            </h2>
          </CardHeader>
          <CardBody className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-text-muted">
                {t('dashboard.averageScore')}
              </span>
              <span className="text-lg font-semibold text-text">
                {average === null ? '—' : `${average}%`}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-text-muted">
                {t('dashboard.taskCompletion')}
              </span>
              <span className="text-lg font-semibold text-text">
                {taskCompletion.percent}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-text-muted">
                {t('dashboard.tasksEvaluated')}
              </span>
              <span className="text-lg font-semibold text-text">
                {taskCompletion.completed} / {taskCompletion.total}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-text-muted">
                {t('dashboard.studentsEvaluated')}
              </span>
              <span className="text-lg font-semibold text-text">
                {new Set(
                  resultRows
                    .filter((row) => row.progress.filledFields > 0)
                    .map((row) => row.student.id),
                ).size}
              </span>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.currentPeriod')}
            </h2>
          </CardHeader>
          <CardBody className="space-y-3">
            {activePeriod ? (
              <>
                <p className="text-base font-semibold text-text">
                  {activePeriod.name}
                </p>
                <p className="text-sm text-text-muted">
                  {activePeriod.startDate ?? '—'} →{' '}
                  {activePeriod.endDate ?? '—'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="success">{t('common.active')}</Badge>
                  <Badge tone="neutral">
                    {t('tasks.count', {
                      count: tasks.filter(
                        (task) =>
                          task.periodId === activePeriod.id &&
                          task.status === 'active',
                      ).length,
                    })}
                  </Badge>
                </div>
                <Link
                  to="/admin/periods"
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  {t('dashboard.managePeriods')}
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </>
            ) : (
              <p className="text-sm text-text-muted">
                {t('dashboard.noActivePeriod')}
              </p>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.performanceByLevel')}
            </h2>
          </CardHeader>
          <CardBody>
            <BarList
              items={levelPerformance.map((group) => ({
                key: group.key,
                label: group.label,
                value: group.average,
                caption: t('dashboard.groupCaption', {
                  count: group.count,
                  completed: group.completed,
                }),
              }))}
              max={100}
              suffix="%"
              emptyLabel={t('dashboard.noData')}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.performanceByEvaluator')}
            </h2>
          </CardHeader>
          <CardBody>
            <BarList
              items={evaluatorPerformance.map((group) => ({
                key: group.key,
                label: group.label,
                value: group.average,
                caption: t('dashboard.groupCaption', {
                  count: group.count,
                  completed: group.completed,
                }),
              }))}
              max={100}
              suffix="%"
              emptyLabel={t('dashboard.noData')}
            />
          </CardBody>
        </Card>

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

      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="min-w-0">
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.recentActivity')}
            </h2>
            <Link
              to="/admin/results"
              className="text-xs font-medium text-primary hover:underline"
            >
              {t('dashboard.viewAll')}
            </Link>
          </CardHeader>
          <CardBody className="p-0">
            {recent.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={Activity} title={t('dashboard.noActivity')} />
              </div>
            ) : (
              <div className="scrollbar-thin overflow-x-auto">
                <table className="w-full min-w-[620px] text-sm">
                  <thead className="bg-muted/40 text-text-muted">
                    <tr>
                      <th className="px-5 py-3 text-start font-medium">
                        {t('results.student')}
                      </th>
                      <th className="px-5 py-3 text-start font-medium">
                        {t('results.evaluator')}
                      </th>
                      <th className="px-5 py-3 text-start font-medium">
                        {t('results.score')}
                      </th>
                      <th className="px-5 py-3 text-start font-medium">
                        {t('results.status')}
                      </th>
                      <th className="px-5 py-3 text-start font-medium">
                        {t('dashboard.date')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((row) => (
                      <tr
                        key={row.record.id}
                        className="border-t border-border"
                      >
                        <td className="px-5 py-3 font-medium text-text">
                          {row.student.fullName}
                        </td>
                        <td className="px-5 py-3 text-text-muted">
                          {row.evaluator.fullName}
                        </td>
                        <td className="px-5 py-3 text-text-muted">
                          {row.progress.score} / {row.progress.maxScore}
                        </td>
                        <td className="px-5 py-3">
                          <Badge
                            tone={row.progress.completed ? 'success' : 'neutral'}
                          >
                            {statusLabel(row.progress.completed)}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-text-muted">
                          {formatDate(row.record.updatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <h2 className="text-sm font-semibold text-text">
              {t('dashboard.quickAccess')}
            </h2>
          </CardHeader>
          <CardBody className="grid gap-2">
            {quickLinks.map(({ to, labelKey, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="group flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm text-text transition-colors hover:border-primary/40 hover:bg-bg-subtle/60"
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary" />
                  {t(labelKey)}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-text-muted transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
              </Link>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
