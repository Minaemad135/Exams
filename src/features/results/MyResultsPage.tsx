import { useAuthStore } from '@/store/authStore'
import { ResultsExplorer } from './ResultsExplorer'

export function MyResultsPage() {
  const user = useAuthStore((s) => s.user)
  if (!user) return null
  return <ResultsExplorer mode="evaluator" evaluatorId={user.id} />
}
