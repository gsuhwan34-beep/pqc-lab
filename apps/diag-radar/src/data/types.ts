/**
 * 근거 표시 세 단계. 이 앱의 모든 사실 문장은 셋 중 하나를 단다.
 * - doc:   공식 문서·공개 저장소·논문에 구체적으로 적혀 있음 (문헌 확인이며 실측은 아님)
 * - claim: 제조사 소개 문구·자체 수치·보도로만 확인됨
 * - none:  공개 자료에서 찾지 못함
 */
export type Mark = 'doc' | 'claim' | 'none';

export interface Source {
  label: string;
  url: string;
  /** 원문을 직접 열지 못하고 검색 요약으로만 확인한 자료 */
  unopened?: boolean;
}

export interface Fact {
  mark: Mark;
  text: string;
}

/** 무엇을 들여다보는 도구인가. 여러 종류에 걸치는 도구는 여러 개를 갖고, 첫 번째가 대표 종류다. */
export type ToolType = 'conn' | 'code' | 'file' | 'suite' | 'cbom';

export type Group = 'kr' | 'web' | 'oss' | 'net' | 'ent';
export type Region = 'kr' | 'global';
export type Access = 'web' | 'install' | 'apply' | 'partial' | 'paid';
export type CbomRole = 'make' | 'read';

export interface Tool {
  id: string;
  name: string;
  maker: string;
  group: Group;
  region: Region;
  types: [ToolType, ...ToolType[]];
  summary: string;
  access: Access;
  accessText: string;
  /** 빈 배열이면 공개 자료에서 CBOM 지원을 확인하지 못했다는 뜻이다. */
  cbom: CbomRole[];
  cbomText: string;
  /** iso는 정렬용이라 연·월까지만 있을 수 있다. */
  date: { iso: string; text: string } | null;
  facts: Fact[];
  sources: [Source, ...Source[]];
}

export const MARK_LABEL: Record<Mark, string> = {
  doc: '문서로 확인',
  claim: '회사 발표·보도',
  none: '확인 안 됨',
};

export const MARK_HELP: Record<Mark, string> = {
  doc: '공식 문서, 공개 저장소, 논문에 구체적으로 적힌 내용',
  claim: '제조사 소개 문구, 자체 수치, 보도로만 확인한 내용',
  none: '공개 자료에서 찾지 못한 내용',
};

export const TYPE_LABEL: Record<ToolType, string> = {
  conn: '접속 점검기',
  code: '소스코드 스캐너',
  file: '파일·이미지 스캐너',
  suite: '종합 관리 제품',
  cbom: 'CBOM 판독·관리',
};

export const TYPE_SHORT: Record<ToolType, string> = {
  conn: '접속',
  code: '소스코드',
  file: '파일·이미지',
  suite: '종합 관리',
  cbom: 'CBOM 판독',
};

export const GROUP_LABEL: Record<Group, string> = {
  kr: '국내',
  web: '설치 없는 웹 도구',
  oss: '오픈소스',
  net: '서버·접속 점검',
  ent: '해외 기업용',
};

export const REGION_LABEL: Record<Region, string> = { kr: '국내', global: '해외' };

export const ACCESS_LABEL: Record<Access, string> = {
  web: '무료 · 웹에서 바로',
  install: '무료 · 직접 설치',
  apply: '무료 · 신청이나 가입',
  partial: '일부만 무료',
  paid: '기업용',
};

export const CBOM_LABEL: Record<CbomRole | 'unknown', string> = {
  make: 'CBOM을 만든다',
  read: 'CBOM을 읽는다',
  unknown: '확인 안 됨',
};
