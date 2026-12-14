import { expect } from 'chai'
import { mock } from 'node:test'
import { seedJobCatalog } from '../job-seed.js'
import Job from '../models/Job.js'
import { jobs } from '../test-support/job-catalog.js'

describe('job catalog seed', () => {
  it('refreshes sample fields by stable ID without duplicating or removing other data', async () => {
    const existing = { id: jobs[0].id, deadline: '2026-11-13', sourceNote: 'Keep this' }
    const entryLevel = jobs.find(job => job.jobType === 'entry-level')
    const legacyEntry = { id: entryLevel.id, term: 'Old internship term', workArrangement: 'unknown' }
    const unrelated = { id: 'other-job', title: 'Other job' }
    const records = new Map([[existing.id, existing], [legacyEntry.id, legacyEntry], [unrelated.id, unrelated]])
    const createIndex = mock.method(Job.collection, 'createIndex', async () => 'id_1')
    const update = mock.method(Job.collection, 'updateOne', async ({ id }, { $set, $unset }, { upsert }) => {
      expect(upsert).to.equal(true)
      const previous = records.get(id)
      const next = { ...previous, id, ...$set }
      for (const key of Object.keys($unset ?? {})) delete next[key]
      records.set(id, next)
      return { upsertedCount: previous ? 0 : 1, matchedCount: previous ? 1 : 0 }
    })

    try {
      expect(await seedJobCatalog()).to.equal(jobs.length)
      expect(await seedJobCatalog()).to.equal(jobs.length)
      expect([...records.keys()]).to.have.members([...jobs.map(job => job.id), unrelated.id])
      expect(records.get(unrelated.id)).to.deep.equal(unrelated)
      expect(records.get(legacyEntry.id)).not.to.have.property('term')
      expect(records.get(legacyEntry.id).workArrangement).to.equal('hybrid')
      expect(records.get(existing.id)).to.include({ deadline: '2027-01-13', sourceNote: 'Keep this', workArrangement: 'hybrid' })
      expect(Object.fromEntries(records.get(existing.id).match.skillWeights)).to.deep.equal({ React: 46, Python: 46, Git: 8 })
      expect(records.get(jobs.at(-1).id)).to.include({ deadline: null, workArrangement: 'remote' })
      for (const { id } of jobs) {
        expect(records.get(id).location).to.match(/\S/)
        expect(records.get(id).workArrangement).to.be.oneOf(['remote', 'hybrid', 'on-site'])
      }
      expect(createIndex.mock.calls[0].arguments).to.deep.equal([{ id: 1 }, { unique: true }])
    } finally {
      createIndex.mock.restore()
      update.mock.restore()
    }
  })
})
