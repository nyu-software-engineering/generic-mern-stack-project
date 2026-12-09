import { 
  Page, 
  LoadingState,
  ErrorState, 
  StatCard,
  StatCardBar,
  CompoundBar,
  StatusBarChart,
} from '../../components'
import { useApi } from '../../hooks/useApi'
import { api } from '../../api'
import './Statistics.css'


/**
 * Statistics screen.
 * Owner: Ryan · Issues: #77
 * Wireframe: ux-design/prototype/statistics.png
 *
 * Load with api.getStatistics(); use StatCard in a .stat-grid.
 */

async function loadStatistics() {
  const statistics = await api.getStatistics()

  return  statistics 
}

function formatNumber(value) {
  return Number(value ?? 0).toLocaleString()
}

function formatPercent(value) {
  return `${Number(value ?? 0).toFixed(1)}%`
}

export default function Statistics() {
  const { data, loading, error, reload } = useApi(loadStatistics, [])

  if (loading && !data) {
    return (
      <Page title="Statistics">
        <LoadingState />
      </Page>
    )
  }

  if (error) {
    return (
      <Page title="Statistics">
        <ErrorState message={error.message} onRetry={reload} />
      </Page>
    )
  }

  const stats = data ?? {}

  const totalApplications = stats.totalApplied ?? 0
  const pending = stats.active ?? 0
  const interviews = stats.interviews ?? 0
  const offers = stats.offers ?? 0
  const rejected = stats.rejections ?? 0
  // Calculated by the back-end (GET /api/statistics)
  const responseRate = stats.responseRate ?? 0

  return (
    <Page title="Statistics">    
      <div className="stat-grid--two">
            <StatCard
              label="Total Applied"
              value={formatNumber(totalApplications)}
            />
            <StatCard
              label="Pending"
              value={formatNumber(pending)}
            />
            <StatCard
              label="Interviews"
              value={formatNumber(interviews)}
            />
            <StatCard
              label="Offers"
              value={formatNumber(offers)}
            />
      </div>
      <StatCardBar
        label="Response Rate"
        value={formatPercent(responseRate)}
        percentage={responseRate} 
      />

      <h3>Application Status</h3>
      <StatusBarChart
        entries={[
          { label: 'Pending', value: pending },
          { label: 'Interviews', value: interviews },
          { label: 'Offers', value: offers },
          { label: 'Rejected', value: rejected },
        ]}
      />

      <h4>Outcomes</h4>
      <CompoundBar
        entries={[
          // Theme grays (styles/theme.css), so the bar matches the rest of the app in light and dark mode
          { label: 'Pending', value: pending, color: 'var(--color-text-subtle)' },
          { label: 'Interviews', value: interviews, color: 'var(--color-text-muted)' },
          { label: 'Offers', value: offers, color: 'var(--color-primary)' },
          { label: 'Rejected', value: rejected, color: 'var(--color-border-strong)' },
        ]}
      />
    </Page>
  )
}
