/*
 * Tests for the export route in routes/export.js.
 * Owner: Bertin (#78)
 */
import { expect, use } from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import { Application } from '../models/index.js'
import { todayString } from '../utils/ids.js'
import { authHeader, DEMO_USER_ID } from './helpers.js'

use(chaiHttp)

describe('GET /api/export', () => {
  // The CSV comes back as a file download named with today's date
  it('downloads a CSV file', async () => {
    const res = await request.execute(app).get('/api/export').set(authHeader()).query({ format: 'csv' })
    expect(res).to.have.status(200)
    expect(res).to.have.header('content-type', /text\/csv/)
    const fileName = `applytrack-applications-${todayString()}.csv`
    expect(res).to.have.header('content-disposition', `attachment; filename=${fileName}`)
    expect(res.text).to.contain('"Company","Position"')
  })

  // Without includeArchived, archived applications are left out of the file and the count
  it('leaves out archived applications by default', async () => {
    const current = await Application.countDocuments({ user: DEMO_USER_ID, archived: false })
    const res = await request.execute(app).get('/api/export').set(authHeader()).query({ format: 'csv' })
    expect(res).to.have.header('x-export-count', String(current))
    expect(res.text.split('\r\n')).to.have.length(current + 1) // + the header row
  })

  // With includeArchived=true, every application is in the file
  it('includes archived applications when asked', async () => {
    const res = await request
      .execute(app)
      .get('/api/export')
      .set(authHeader())
      .query({ format: 'csv', includeArchived: 'true' })
    expect(res).to.have.header('x-export-count', String(await Application.countDocuments({ user: DEMO_USER_ID })))
  })

  // The file lists the newest application first, like the dashboard
  it('lists the applications newest first', async () => {
    const res = await request.execute(app).get('/api/export').set(authHeader()).query({ format: 'csv' })
    const datesApplied = res.text
      .split('\r\n')
      .slice(1) // skip the header row
      .map((row) => row.split('","')[5]) // the "Date applied" column
    expect(datesApplied).to.deep.equal([...datesApplied].sort().reverse())
  })
  // The PDF is a real PDF file (it starts with "%PDF")
  it('downloads a PDF file', async () => {
    const res = await request
      .execute(app)
      .get('/api/export')
      .set(authHeader())
      .query({ format: 'pdf' })
      .buffer(true)
      .parse((response, done) => {
        // collect the file's bytes so the test can look at them
        const chunks = []
        response.on('data', (chunk) => chunks.push(chunk))
        response.on('end', () => done(null, Buffer.concat(chunks)))
      })
    expect(res).to.have.status(200)
    expect(res).to.have.header('content-type', 'application/pdf')
    expect(res.body.subarray(0, 4).toString()).to.equal('%PDF')
  })

  // Any other format is rejected with a clear message
  it('responds 400 for a format other than csv or pdf', async () => {
    const res = await request.execute(app).get('/api/export').set(authHeader()).query({ format: 'doc' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Format must be csv or pdf')
  })

  // Export is private: without logging in, the request is refused
  it('responds 401 when not logged in', async () => {
    const res = await request.execute(app).get('/api/export').query({ format: 'csv' })
    expect(res).to.have.status(401)
  })
})

describe('GET /api/export reads your applications from MongoDB', () => {
  /** Downloads the CSV with the given login header (the demo account by default) */
  function exportCsv(header = authHeader()) {
    return request.execute(app).get('/api/export').set(header).query({ format: 'csv', includeArchived: 'true' })
  }

  // An application you just added is in the file
  it('includes an application you just added', async () => {
    await request.execute(app).post('/api/applications').set(authHeader()).send({ company: 'Acme', position: 'Intern' })
    const res = await exportCsv()
    expect(res.text).to.contain('"Acme","Intern"')
  })

  // A change you just saved is in the file
  it('shows the latest saved details', async () => {
    await request.execute(app).patch('/api/applications/app-1').set(authHeader()).send({ location: 'Remote' })
    const res = await exportCsv()
    expect(res.text).to.contain('"Stripe","Software Engineering Intern","Remote"')
  })

  // Another account's export has none of your applications
  it("doesn't include another account's applications", async () => {
    const signUp = await request
      .execute(app)
      .post('/api/auth/signup')
      .send({ fullName: 'Sam Lee', email: 'sam.lee@example.com', password: 'password123' })
    const res = await exportCsv({ Authorization: `Bearer ${signUp.body.token}` })
    expect(res).to.have.header('x-export-count', '0')
    expect(res.text).to.not.contain('Stripe')
  })
})