import type { LucideIcon } from 'lucide-react'
import {
  BarChart3,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  Eye,
  FileBarChart,
  GraduationCap,
  Layers,
  LayoutDashboard,
  ListChecks,
  Send,
  Settings,
  Shuffle,
  UserCog,
  Users,
} from 'lucide-react'
import type { Role } from '@/types'

export interface NavItem {
  to: string
  labelKey: string
  icon: LucideIcon
}

export const roleHome: Record<Role, string> = {
  admin: '/admin/dashboard',
  evaluator: '/evaluator/dashboard',
  student: '/student/dashboard',
}

export const navigationByRole: Record<Role, NavItem[]> = {
  admin: [
    { to: '/admin/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
    { to: '/admin/students', labelKey: 'nav.students', icon: Users },
    { to: '/admin/preview', labelKey: 'nav.studentPreview', icon: Eye },
    { to: '/admin/levels', labelKey: 'nav.studentLevels', icon: Layers },
    { to: '/admin/tasks', labelKey: 'nav.tasks', icon: ClipboardList },
    { to: '/admin/fields', labelKey: 'nav.evaluationFields', icon: ListChecks },
    { to: '/admin/evaluators', labelKey: 'nav.evaluators', icon: UserCog },
    { to: '/admin/assignments', labelKey: 'nav.assignments', icon: Shuffle },
    {
      to: '/admin/periods',
      labelKey: 'nav.evaluationPeriods',
      icon: CalendarRange,
    },
    { to: '/admin/results', labelKey: 'nav.globalResults', icon: BarChart3 },
    { to: '/admin/publish', labelKey: 'nav.publishResults', icon: Send },
    { to: '/admin/settings', labelKey: 'nav.settings', icon: Settings },
  ],
  evaluator: [
    {
      to: '/evaluator/dashboard',
      labelKey: 'nav.dashboard',
      icon: LayoutDashboard,
    },
    { to: '/evaluator/students', labelKey: 'nav.students', icon: Users },
    {
      to: '/evaluator/evaluation',
      labelKey: 'nav.evaluation',
      icon: ClipboardCheck,
    },
    {
      to: '/evaluator/results',
      labelKey: 'nav.myResults',
      icon: FileBarChart,
    },
    { to: '/evaluator/settings', labelKey: 'nav.settings', icon: Settings },
  ],
  student: [
    {
      to: '/student/dashboard',
      labelKey: 'nav.dashboard',
      icon: LayoutDashboard,
    },
    { to: '/student/results', labelKey: 'nav.myResults', icon: GraduationCap },
    { to: '/student/settings', labelKey: 'nav.settings', icon: Settings },
  ],
}
