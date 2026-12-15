import { useEffect, useState } from 'react'
import { useAppState } from '../data/useAppState.js'
import { getJobs } from '../jobs/api.js'
import { formatMatchScore } from '../jobs/formatters.js'
import { useJobMatches } from '../jobs/useJobMatch.js'
import ApplicationDetails from './ApplicationDetails.jsx'
import './Home.css'
import { getJobHref } from '../jobs/routes.js'
import {
    calendarCells,
    dayLabel,
    eligibleDeadlines,
    monthStart,
    monthTitle,
    shiftMonth,
    todayUtc,
} from './homeCalendar.js'

const stages = ['Saved', 'Preparing', 'Applied', 'Interview', 'Rejected', 'Offer']

function Home() {
    const appState = useAppState()
    const [jobs, setJobs] = useState([])
    const [today, setToday] = useState(() => todayUtc())
    const [month, setMonth] = useState(() => monthStart(todayUtc()))
    const [selectedDay, setSelectedDay] = useState(null)
    const [jobsStatus, setJobsStatus] = useState('loading')
    const [selectedId, setSelectedId] = useState('')
    const matches = useJobMatches(jobsStatus === 'ready' ? jobs : null, appState ?? {})
    const matchResources = matches ? [...matches.values()] : []
    const matchStatus = !matches ? 'loading'
        : matchResources.some(resource => resource.status === 'incomplete-profile') ? 'incomplete' : 'ready'
    const matchFailed = matchResources.some(resource => resource.status === 'error')
    const recommendations = matchStatus === 'ready' ? jobs.flatMap(job => {
        const resource = matches.get(job.id)
        return resource?.status === 'ready' && resource.data.jobId === job.id ? [{ job, resource }] : []
    }).sort((a, b) => (b.resource.data.score ?? -1) - (a.resource.data.score ?? -1)).slice(0, 2) : []

    useEffect(() => {
        let active = true
        getJobs().then((jobData) => {
            if (!active) return
            setJobs(jobData)
            setJobsStatus('ready')
        }, () => {
            if (!active) return
            setJobsStatus('error')
        })
        return () => { active = false }
    }, [])

    useEffect(() => {
        const timer = setInterval(() => {
            const next = todayUtc()
            setToday((current) => current === next ? current : next)
        }, 60000)
        return () => clearInterval(timer)
    }, [])

    if (!appState || appState.status === 'error' || jobsStatus === 'error') {
        return <p role="alert">Could not load home.</p>
    }
    if (appState.status === 'loading' || jobsStatus === 'loading') return <p>Loading home…</p>

    const selected = appState.applications.find((application) => application.id === selectedId)
    if (selected) {
        const job = jobs.find((item) => item.id === selected.jobId)
        return (
            <ApplicationDetails
                application={selected}
                job={job}
                onBack={() => setSelectedId('')}
                onStageChange={(stage) =>
                    appState.updateApplication(selected.id, { stage })
                }
                onNoteSave={(note) => appState.updateApplication(selected.id, { note })}
                onRemove={async () => {
                    await appState.removeApplication(selected.id)
                    setSelectedId('')
                }}
            />
        )
    }

    const eligible = eligibleDeadlines(appState.applications, jobs, today)
    const cells = calendarCells(month)
    const chosen = selectedDay === null ? [] : eligible.filter((row) => row.deadline === selectedDay)

    const totals = stages
        .map((stage) => ({
            stage,
            count: appState.applications.filter((application) => application.stage === stage).length,
        }))
        .filter((item) => item.count > 0)

    return (
        <section className="home">
            <h1 tabIndex={-1}>Home</h1>
            <div className="home-heading">
            <h2>Upcoming deadlines</h2>
                <a className="home-link" href="#/deadlines">See all</a>
            </div>
            <div className="home-calendar">
                <div className="home-calendar-nav">
                    <div className="home-calendar-move">
                        <button type="button" onClick={() => { setMonth(shiftMonth(month, -1)); setSelectedDay(null) }}>Previous</button>
                        <button type="button" onClick={() => { setMonth(shiftMonth(month, 1)); setSelectedDay(null) }}>Next</button>
                    </div>
                    <h3>{monthTitle(month)}</h3>
                    <button type="button" onClick={() => { setMonth(monthStart(today)); setSelectedDay(null) }}>This month</button>
                </div>
                <div className="home-calendar-weekdays">
                    {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((name) => (
                        <span key={name}>{name.slice(0, 3)}</span>
                    ))}
                </div>
                <div className="home-calendar-grid">
                    {cells.map((day, index) => {
                        if (day === null) return <span key={'empty-' + index} />
                        const count = eligible.filter((row) => row.deadline === day).length
                        return (
                            <button
                                key={day}
                                type="button"
                                className={'home-calendar-day' + (day === today ? ' is-today' : '') + (count > 0 ? ' has-deadline' : '')}
                                aria-current={day === today ? 'date' : undefined}
                                aria-pressed={selectedDay === day}
                                aria-label={dayLabel(day, count, today)}
                                onClick={() => setSelectedDay(day)}
                            >
                                <span>{new Date(day).getUTCDate()}</span>
                                {count > 0 ? <span className="home-calendar-count">{count}</span> : null}
                            </button>
                        )
                    })}
                </div>
            </div>
            {selectedDay === null ? <p>Select a date to see deadlines.</p> : null}
            {selectedDay !== null && chosen.length === 0 ? <p>No deadlines on this date.</p> : null}
            {chosen.length > 0 ? (
                <ul className="home-deadlines">
                    {chosen.map((row) => (
                        <li key={row.application.id}>
                            <button type="button" className="home-deadline" onClick={() => setSelectedId(row.application.id)}>
                                <span className="home-deadline-job">
                                    <strong>{row.job.title}</strong>
                                    <span>{row.job.company}</span>
                                </span>
                                <span className="home-deadline-stage">{row.application.stage}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
            <h2>My applications</h2>
            {totals.length === 0 ? <p>No applications yet.</p> : (
                <ul className="home-totals">
                    {totals.map((item) => (
                        <li key={item.stage}>
                            <a className="home-total" href={'#/tracker?stage=' + encodeURIComponent(item.stage)}>
                                <span>{item.stage}</span>
                                <span>{item.count}</span>
                            </a>
                        </li>
                    ))}
                </ul>
            )}
            <h2>Recommended for you</h2>
            {matchStatus === 'loading' ? <p>Loading recommendations…</p> : null}
            {matchStatus === 'incomplete' ? (
                <p>
                    We need your profile information to show recommendations.
                    {' '}<a href="#/profile/edit">Complete profile</a>
                </p>
            ) : null}
            {matchStatus === 'ready' && recommendations.length === 0 ? (
                <p role="status">{matchFailed ? 'Could not load recommendations. Refresh to try again.' : 'No recommendations yet.'}</p>
            ) : null}
            {matchStatus === 'ready' && recommendations.length > 0 ? (
                <ul className="home-recommendations">
                    {recommendations.map((item) => (
                        <li key={item.job.id}>
                            <a className="home-recommendation" href={getJobHref(item.job.id)}>
                                <div className="home-job-heading">
                                    {item.job.logoUrl ? <img src={item.job.logoUrl} alt="" width="44" height="44" /> : null}
                                    <div>
                                        <h3>{item.job.title}</h3>
                                        <p>{item.job.company}</p>
                                        <p className="home-job-location">
                                            {item.job.location}{item.job.term ? ` · ${item.job.term}` : ''}
                                        </p>
                                    </div>
                                </div>
                                <p className="home-job-match">
                                    {formatMatchScore(item.resource.data.score)}
                                </p>
                                <p className="home-job-summary">{item.resource.data.summary}</p>
                            </a>
                        </li>
                    ))}
                </ul>
            ) : null}
            <a className="ui-button ui-button-secondary home-profile" href="#/profile">My Profile</a>
        </section>
    )
}

export default Home
