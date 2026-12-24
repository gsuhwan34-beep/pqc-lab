import { describe, expect, it } from 'vitest'
import { DEFAULT_SCENARIO, simulateTsa } from '../index'

describe('annual timestamp schedule', () => {
  it('includes additional renewals in each retained cohort once it reaches renewal age', () => {
    const config = { ...DEFAULT_SCENARIO, crqcYear: 2030 }
    const early = simulateTsa(config)
    const regular = simulateTsa({ ...config, advanceRenewal: false })
    const a = early.strategies[1], b = regular.strategies[1]
    expect(a.exposedYears).toBe(0)
    expect(b.exposedYears).toBe(11)
    expect(a.totalArchiveTokenBytes - b.totalArchiveTokenBytes)
      .toBe(12 * config.annualDocuments * early.targetToken.totalRawBytes)
    expect(a.perDocLifecycleBytes - b.perDocLifecycleBytes).toBe(early.targetToken.totalRawBytes)
  })

  it('never duplicates the first scheduled renewal when the cutoff is next year', () => {
    const [keep, renew] = simulateTsa({...DEFAULT_SCENARIO,crqcYear:2027,renewIntervalYears:1}).strategies
    expect(renew.resealCount).toBe(keep.resealCount)
    expect(renew.exposedYears).toBe(14)
  })

  it('counts only overlap when the assumed cutoff predates issuance', () => {
    const [keep, renew] = simulateTsa({...DEFAULT_SCENARIO,issueYear:2037}).strategies
    expect(keep.exposedYears).toBe(15)
    expect(renew.exposedYears).toBe(15)
  })

  it('treats the expiry year as exclusive and adds no unnecessary renewal', () => {
    const [keep, renew] = simulateTsa({...DEFAULT_SCENARIO,crqcYear:2041,renewIntervalYears:25}).strategies
    expect(renew.resealCount).toBe(0)
    expect(keep.exposedYears).toBe(0)
    expect(renew.totalArchiveTokenBytes).toBe(keep.totalArchiveTokenBytes)
  })

  it('matches the sum of retained token events across schedules', () => {
    for (const interval of [1, 4, 10, 25]) {
      for (const crqcYear of [2026,2027,2028,2030,2041,2050]) {
        const { strategies, expiryYear, input } = simulateTsa({...DEFAULT_SCENARIO, crqcYear, renewIntervalYears:interval})
        for (const row of strategies) {
          const bytes = row.events.reduce((sum,e)=>sum+(expiryYear-e.year)*(e.tokenBytes??0),0)
          expect(row.totalArchiveTokenBytes).toBe(input.annualDocuments*bytes)
        }
      }
    }
  })
})
