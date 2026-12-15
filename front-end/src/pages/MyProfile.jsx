import { useEffect, useState } from 'react'
import { cancelResumeReview, getResume, getResumeReview, startResumeReview, uploadResume } from '../data/api.js'
import { useAppState } from '../data/useAppState.js'
import './MyProfile.css'

const reviewFields = [
    ['degree', 'Degree'],
    ['major', 'Major'],
    ['school', 'School'],
    ['graduationDate', 'Graduation date'],
    ['workAuthorization', 'Work authorization'],
]

const reviewStatus = {
    found: 'Found in resume',
    unknown: 'No suggestion',
    'needs-review': 'Needs review',
}

function uniqueSkills(values) {
    const seen = new Set()
    return values.map(value => value.trim()).filter(value => {
        const key = value.normalize('NFKC').toLowerCase()
        if (!key || seen.has(key)) return false
        seen.add(key)
        return true
    })
}

function suggested(field, current) {
    if (!field || field.status === 'unknown' || field.value === '') return current
    return field.value
}

function reviewDraft(review, profile) {
    const skills = uniqueSkills(review.skills.map(skill => skill.value))
    return {
        degree: suggested(review.degree, profile.degree),
        major: suggested(review.major, profile.major),
        school: suggested(review.school, profile.school),
        graduationDate: suggested(review.graduationDate, profile.graduationDate),
        workAuthorization: suggested(review.workAuthorization, profile.workAuthorization),
        skills: (skills.length ? skills : uniqueSkills(profile.skills)).join(', '),
    }
}

function MyProfile() {
    const appState = useAppState()
    const profile = appState.profile
    const [resume, setResume] = useState(null)
    const [file, setFile] = useState(null)
    const [uploading, setUploading] = useState(false)
    const [reviewing, setReviewing] = useState(false)
    const [review, setReview] = useState(null)
    const [edits, setEdits] = useState(null)
    const [notice, setNotice] = useState('')
    const [uploadError, setUploadError] = useState('')
    const draft = edits || (review && profile ? reviewDraft(review, profile) : null)
    const sourceExcerpts = review ? [...new Set([
        ...reviewFields.map(([name]) => review[name].evidence),
        ...review.skills.map(skill => skill.evidence),
    ].filter(Boolean))] : []
    const skillsToReview = review ? uniqueSkills(review.skills
        .filter(skill => skill.status === 'needs-review').map(skill => skill.value)) : []

    useEffect(() => {
        let active = true
        getResume().then(
            (saved) => { if (active) setResume(saved) },
            (error) => { if (active) setUploadError(error.message) }
        )
        getResumeReview().then(
            (saved) => { if (active) setReview(saved) },
            (error) => { if (active) setUploadError(error.message) }
        )
        return () => { active = false }
    }, [])

    async function onUpload(event) {
        event.preventDefault()
        if (!file || uploading) return
        setUploading(true)
        setNotice('')
        setUploadError('')
        try {
            const saved = await uploadResume(file)
            setResume(saved)
            setReview(null)
            setEdits(null)
            setNotice('Resume uploaded.')
            setFile(null)
            event.target.reset()
        } catch (error) {
            setUploadError(error.message)
        } finally {
            setUploading(false)
        }
    }

    async function onReview() {
        setReviewing(true)
        setNotice('')
        setUploadError('')
        try {
            setReview(await startResumeReview())
            setEdits(null)
        } catch (error) {
            setUploadError(error.message)
        } finally {
            setReviewing(false)
        }
    }

    async function onConfirm(event) {
        event.preventDefault()
        setNotice('')
        setUploadError('')
        try {
            await appState.saveProfile({
                ...profile,
                degree: draft.degree,
                major: draft.major,
                school: draft.school,
                graduationDate: draft.graduationDate,
                workAuthorization: draft.workAuthorization,
                skills: uniqueSkills(draft.skills.split(',')),
                resumeReview: {
                    profileRevision: review.profileRevision,
                    resumeUpdatedAt: review.resumeUpdatedAt,
                },
            })
            setReview(null)
            setEdits(null)
            setNotice('Profile updated from your resume review.')
        } catch (error) {
            setUploadError(error.message)
        }
    }

    async function onCancelReview() {
        setUploadError('')
        try {
            await cancelResumeReview()
            setReview(null)
            setEdits(null)
        } catch (error) {
            setUploadError(error.message)
        }
    }

    if (appState.status === 'error') return <p role="alert">{appState.message}</p>
    if (appState.status === 'loading' || !profile) return <p>Loading profile…</p>

    return (
        <section className="profile">
            <h1>My Profile</h1>
            <div className="profile-header">
                {profile.photo === '' ? <div className="profile-photo">user photo</div> : <img className="profile-photo" src={profile.photo} alt="" width="72" height="72" />}
                <div>
                    <p className="profile-name">{profile.name === '' ? 'Name not added yet' : profile.name}</p>
                    <p className="profile-email">{profile.email === '' ? 'Email not added yet' : profile.email}</p>
                </div>
            </div>
    
            <section className="profile-card">
                <h2>Education</h2>
                {profile.major === '' ? (
                    <p>Not added yet</p>
                ) : (
                    <p>{profile.degree} {profile.major}, {profile.school}. Expected graduation: {profile.graduationDate}</p>
                )}
            </section>
    
            <section className="profile-card">
                <h2>Skills</h2>
                {profile.skills.length === 0 ? <p>Not added yet</p> : (
                    <ul className="profile-tags">
                        {profile.skills.map((skill) => <li key={skill}>{skill}</li>)}
                    </ul>
                )}
            </section>
    
            <section className="profile-card">
                <h2>Looking for</h2>
                {profile.lookingFor.length === 0 ? <p>Not added yet</p> : (
                    <ul className="profile-tags">
                        {profile.lookingFor.map((role) => <li key={role}>{role}</li>)}
                    </ul>
                )}
            </section>
    
            <section className="profile-card">
                <h2>Preferred locations</h2>
                {profile.locations.length === 0 ? <p>Not added yet</p> : (
                    <ul className="profile-tags">
                        {profile.locations.map((location) => <li key={location}>{location}</li>)}
                    </ul>
                )}
            </section>
    
            <section className="profile-card">
                <h2>Work authorization</h2>
                <p>{profile.workAuthorization === '' ? 'Not added yet' : profile.workAuthorization}</p>
            </section>

            <section className="profile-card" aria-labelledby="resume-heading">
                <h2 id="resume-heading">Resume</h2>
                <p id="resume-help">Upload one text-based PDF, up to 5 MB. Review sends extracted text to Gemini for field suggestions. Your profile changes only when you save.</p>
                <p>{resume ? 'Active resume: ' + resume.filename : 'No resume uploaded yet.'}</p>
                <form className="profile-resume" onSubmit={onUpload}>
                    <label htmlFor="resume-file">PDF resume</label>
                    <input
                        id="resume-file"
                        name="resume"
                        type="file"
                        accept="application/pdf,.pdf"
                        aria-describedby="resume-help"
                        disabled={uploading}
                        onChange={(event) => {
                            setFile(event.target.files?.[0] || null)
                            setNotice('')
                            setUploadError('')
                        }}
                    />
                    <div className="profile-resume-actions">
                        <button className="ui-button" type="submit" disabled={!file || uploading}>Upload resume</button>
                        {resume ? (
                            <button className="ui-button ui-button-secondary" type="button" onClick={onReview} disabled={reviewing || uploading}>
                                Review resume fields
                            </button>
                        ) : null}
                    </div>
                </form>
                {reviewing ? <p role="status">Reviewing resume…</p> : null}
                {draft && review ? (
                    <form className="profile-resume" onSubmit={onConfirm}>
                        <p>Check these fields before saving. Unknown items stay as they are until you edit them.</p>
                        {reviewFields.map(([name, label]) => (
                            <label key={name} htmlFor={'review-' + name}>
                                {label}
                                <input
                                    id={'review-' + name}
                                    className="ui-field"
                                    value={draft[name]}
                                    onChange={(event) => setEdits({ ...draft, [name]: event.target.value })}
                                />
                                <span>{reviewStatus[review[name].status]}</span>
                            </label>
                        ))}
                        <label htmlFor="review-skills">
                            Skills
                            <input
                                id="review-skills"
                                className="ui-field"
                                value={draft.skills}
                                onChange={(event) => setEdits({ ...draft, skills: event.target.value })}
                            />
                        </label>
                        {skillsToReview.length > 0 ? <p>Review these skills before saving: {skillsToReview.join(', ')}.</p> : null}
                        {sourceExcerpts.length > 0 ? (
                            <details>
                                <summary>Source excerpts</summary>
                                <ul>{sourceExcerpts.map(excerpt => <li key={excerpt}>{excerpt}</li>)}</ul>
                            </details>
                        ) : null}
                        <button className="ui-button" type="submit">Save reviewed profile</button>
                        <button className="ui-button" type="button" onClick={onCancelReview}>Cancel review</button>
                    </form>
                ) : null}
                {uploading ? <p role="status">Uploading resume…</p> : null}
                {notice ? <p role="status">{notice}</p> : null}
                {uploadError ? <p role="alert">{uploadError}</p> : null}
            </section>
    
            <a className="ui-button profile-edit" href="#/profile/edit">Edit Profile</a>
        </section>
    )
}

export default MyProfile;
