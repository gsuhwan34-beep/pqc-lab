import type { DocumentPreset, ScenarioInput } from './types'

export const DOCUMENT_PRESETS: readonly DocumentPreset[] = [
  {
    id: 'finance-contract',
    title: '금융 전자계약 · 여신 약정서',
    domain: '은행 · 보험',
    retentionYears: 10,
    annualDocuments: 1_200_000,
    renewIntervalYears: 5,
    note: '전자금융거래·계약 증빙은 보통 5~10년 이상 보관하며 분쟁 시 시점 입증이 핵심입니다.',
  },
  {
    id: 'medical-record',
    title: '전자 의무기록 · 임상 시험 데이터',
    domain: '의료 · 바이오',
    retentionYears: 20,
    annualDocuments: 500_000,
    renewIntervalYears: 5,
    note: '의료·임상 기록은 10~20년 이상 무결성 입증이 필요해 양자 시점 도래 전 재봉인 계획이 중요합니다.',
  },
  {
    id: 'ip-public-archive',
    title: '특허 · 등기 · 공공 영구 문서',
    domain: '공공 · 법무',
    retentionYears: 30,
    annualDocuments: 250_000,
    renewIntervalYears: 7,
    note: '20~30년 장기 보관 문서는 기존 TSA 서명이 만료·약화되기 전에 주기적 아카이브 재타임스탬프가 필수입니다.',
  },
] as const

export const DEFAULT_SCENARIO: ScenarioInput = {
  issueYear: 2026,
  retentionYears: 15,
  crqcYear: 2034,
  annualDocuments: 1_000_000,
  renewIntervalYears: 5,
  embedIntermediateCert: true,
  baselineAlgorithm: 'rsa-2048',
  targetAlgorithm: 'ml-dsa-65',
}
