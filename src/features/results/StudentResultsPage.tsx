import { useAuthStore } from '@/store/authStore'
import { StudentPublishedView } from '@/features/student/StudentPublishedView'

export function StudentResultsPage() {
  const user = useAuthStore((s) => s.user)

  if (!user) return null

  return <StudentPublishedView studentId={user.id} variant="results" />
}
