// 프로덕션 루프 2라운드 (2026-12-20) 단위 테스트 — D1 [중요] 신호 확장·
// 재작성 승격 가드 · D2 후속 국면 허용 · D3 팁 편입 보장 ·
// D4 공시·실적 노이즈 필터 · D5 글 결함 차단.
import {
  decideGrade,
  hasStrongSignal,
  needsRewrite,
  shouldDrop,
} from "../src/lib/news/desk";
import {
  applyGovernor,
  hasAsymmetricFacet,
  isTipTitle,
  rewritePromotionBudget,
  selectInsertionCandidates,
  tooSimilar,
} from "../src/lib/news/collect";
import type { FactCard, Grade, IngestPayload, NewsItem } from "../src/lib/news/types";

let pass = 0, fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) pass++; else fail++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name} => ${JSON.stringify(actual)}${ok ? "" : ` (기대 ${JSON.stringify(expected)})`}`);
}

const H = 3600 * 1000;
const now = Date.now();
const card = (partial: Partial<FactCard>): FactCard => ({
  status: "confirmed", entities: [], hangulForms: [], change: "", numbers: [],
  evidence: "", importance: 80, promotionReason: "", hardGate: null,
  immediate: false, tip: false, topics: [], ...partial,
});

// ---------- D1: [중요] 신호 확장 ----------
check("260억 달러 투자 승격",
  decideGrade(card({}), "구글·엔비디아 등, 앤트로픽에 260억 달러 투자 계획 보도",
    "프론티어 랩 대규모 자금 조달로 경쟁 구도 변화. 투자 조건과 지분 구조 확인 필요."),
  "important");
check("소규모 투자 비승격 (5천만 달러)",
  hasStrongSignal("국내 AI 스타트업, 5천만 달러 투자 유치", "시리즈 투자를 유치했다. 채용 확대 계획 확인 필요."),
  false);
check("소규모 투자 비승격 (500억 원)",
  hasStrongSignal("국내 AI 스타트업, 500억 원 투자 유치", "시리즈 투자를 유치했다. 채용 확대 계획 확인 필요."),
  false);
check("0.5억 달러 투자 비승격 (기준 미달)",
  hasStrongSignal("국내 AI 스타트업, 0.5억 달러 투자 유치", "투자를 유치했다. 채용 계획 확인 필요."),
  false);
check("0.8조 원 투자 비승격 (기준 미달)",
  hasStrongSignal("국내 기업, 0.8조 원 투자 발표", "투자가 발표됐다. 일정 확인 필요."),
  false);
check("기업가치 금액은 투자금 아님",
  hasStrongSignal("뉴로랩, 1조 원 가치로 0.5억 달러 투자 유치", "투자를 유치했다. 일정 확인 필요."),
  false);
check("앞에 오는 기업가치도 투자금 아님",
  hasStrongSignal("스타트업, 기업가치 10억 달러로 소액 투자 유치", "투자를 유치했다. 일정 확인 필요."),
  false);
check("1조 원 투자 승격 신호",
  hasStrongSignal("국내 기업, AI 데이터센터에 1조 원 투자 발표", "대규모 투자가 발표됐다. 착공 일정 확인 필요."),
  true);
check("프론티어 조직 통합 철회 승격",
  decideGrade(card({}), "오픈AI, 연구·안전 조직 통합 5개월 만에 철회",
    "안전 검증과 개발 속도의 균형 이슈. 출시 안정성 변화 주시 필요."),
  "important");
check("프론티어 보안 논란 승격",
  decideGrade(card({}), "오픈AI 스카이다이브, 화상회의 목소리 반응 보안 논란",
    "컴퓨터 제어 에이전트 도입 시 음성 명령 차단 필수. 격리 방안 검토 필요."),
  "important");
check("조직 개편 단독 비승격",
  decideGrade(card({}), "오픈AI, 연구 조직 개편 단행",
    "조직 개편이 이뤄졌다. 담당자 변경 여부 확인 필요."),
  "note");
check("점수 미달이면 신호 있어도 비승격",
  decideGrade(card({ importance: 60 }), "오픈AI, 연구·안전 조직 통합 철회",
    "안전 검증 이슈. 출시 안정성 변화 주시 필요."),
  "note");

// ---------- D1: 재작성 승격 예산 ----------
const item = (grade: Grade, publishedAt: number): NewsItem => ({
  id: `i${publishedAt}`, publishedAt, grade, tip: false, title: "t",
  takeaway: "t", summary: "", source: "s", sourceUrl: `https://x/${publishedAt}`,
  originalTitle: "t", topics: [],
});
const recent = (total: number, top: number): NewsItem[] =>
  Array.from({ length: total }, (_, i) => item(i < top ? "important" : "note", 100000 - i));
check("승격 예산 창 40·상위 5 → 2", rewritePromotionBudget(recent(40, 5)), 2);
check("승격 예산 창 40·상위 7 → 0 (상한 도달)", rewritePromotionBudget(recent(40, 7)), 0);
check("승격 예산 창 40·상위 10 → 0 (초과)", rewritePromotionBudget(recent(40, 10)), 0);
check("승격 예산 빈 창 → 0", rewritePromotionBudget([]), 0);

// ---------- D2: 후속 국면 허용 ----------
const FIRST = "오픈AI, 신규 AI 모델 'GPT-6' 공개";
const FOLLOW_EVAL = "오픈AI GPT-6, 벤치마크에서 신기록 달성";
const FOLLOW_SAME = "오픈AI, 신규 AI 모델 GPT-6 공개 발표";
check("국면 비대칭 eval", hasAsymmetricFacet(FIRST, FOLLOW_EVAL), true);
check("국면 없음 쌍은 비대칭 아님", hasAsymmetricFacet(FIRST, FOLLOW_SAME), false);
check("후속 6시간 뒤 다른 국면 → 유사 아님",
  tooSimilar(FIRST, FOLLOW_EVAL, now, now + 6 * H), false);
check("후속 12시간 뒤 다른 국면 → 유사 아님",
  tooSimilar(FIRST, FOLLOW_EVAL, now, now + 12 * H), false);
check("동시간대 다른 국면 → 여전히 유사 (베껴쓰기 차단)",
  tooSimilar(FIRST, FOLLOW_EVAL, now, now + 1 * H), true);
check("같은 국면 12시간 뒤 → 여전히 유사",
  tooSimilar("오픈AI GPT-6 벤치마크 신기록", "오픈AI GPT-6 벤치마크 결과 공개", now, now + 12 * H), true);
check("fold 완전 일치는 국면과 무관하게 유사",
  tooSimilar(FOLLOW_EVAL, FOLLOW_EVAL, now, now + 12 * H), true);
check("날짜 미상이면 국면 허용 안 함",
  tooSimilar(FIRST, FOLLOW_EVAL), true);
check("동의어 재서술은 후속 아님 (취약점↔보안 결함)",
  tooSimilar("오픈AI, GPT-5.3 취약점 보고서 공개", "오픈AI, GPT-5.3 보안 결함 보고서 발표", now, now + 7 * H), true);
check("동의어 재서술은 후속 아님 (유출↔노출·보안결함)",
  tooSimilar("오픈AI 챗GPT 개인정보 유출 취약점 발견", "오픈AI 챗GPT 사용자 정보 노출 보안결함 확인", now, now + 7 * H), true);
check("취약점 뒤 서비스 종료는 후속",
  tooSimilar("오픈AI 챗GPT 플러그인 취약점 발견", "오픈AI 챗GPT 플러그인 서비스 종료 결정", now, now + 7 * H), false);

// ---------- D3: 팁 편입 보장 ----------
let seq = 0;
const payload = (grade: Grade, extra: Partial<IngestPayload> = {}): IngestPayload => ({
  title: "t", takeaway: "t", summary: "", source: "s",
  sourceUrl: `https://y/${seq++}`, originalTitle: "t", grade, tip: false,
  topics: [], keep: true, publishedAt: 200000, ...extra,
});
{
  const ps = [
    payload("note"), payload("note"), payload("note"),
    payload("note"), payload("note"), payload("note"),
    payload("note", { tip: true }),
  ];
  const sel = selectInsertionCandidates(ps, 6);
  check("팁 보장: 7위 팁이 6위 참고와 교체", [sel.length, sel.some((p) => p.tip), sel.includes(ps[5])], [6, true, false]);
}
{
  const ps = [
    payload("important"), payload("important"), payload("important"),
    payload("important"), payload("important"), payload("important"),
    payload("note", { tip: true }),
  ];
  const sel = selectInsertionCandidates(ps, 6);
  check("팁 보장: 중요만 있으면 밀지 않음", [sel.length, sel.some((p) => p.tip)], [6, false]);
}
{
  const ps = [
    payload("note", { tip: true }), payload("note"), payload("note"),
    payload("note"), payload("note"), payload("note"), payload("note"),
  ];
  const sel = selectInsertionCandidates(ps, 6);
  check("팁 보장: 이미 팁 있으면 무변경", sel.map((p) => p.sourceUrl), ps.slice(0, 6).map((p) => p.sourceUrl));
}
{
  const ps = Array.from({ length: 8 }, () => payload("note"));
  const sel = selectInsertionCandidates(ps, 6);
  check("팁 보장: 후보 없으면 상위 6건 그대로", sel.map((p) => p.sourceUrl), ps.slice(0, 6).map((p) => p.sourceUrl));
}
{
  // 거버너가 보는 편입 집합과 삽입 집합이 같은 헬퍼에서 나온다.
  const ps = [
    payload("important", { score: 90 }), payload("note"), payload("note"),
    payload("note"), payload("note"), payload("note"),
    payload("note", { tip: true }),
  ];
  const before = selectInsertionCandidates(ps, 6).map((p) => p.sourceUrl);
  const r = applyGovernor(ps, recent(40, 6), 6);
  check("거버너·삽입 집합 일치 (팁 포함)", [before.includes(ps[6].sourceUrl), r.demoted], [true, 0]);
}
check("팁 제목 오픈 웨이트", isTipTitle("메타, 오픈 웨이트 모델 공개"), true);
check("팁 제목 MCP", isTipTitle("네이버 메일 연동 MCP 서버 공개"), true);
check("팁 제목 CLI", isTipTitle("코딩 에이전트 CLI 사용법 정리"), true);
check("팁 제목 아님 일반 뉴스", isTipTitle("삼성전자, HBM4 양산 돌입"), false);

// ---------- D4: 공시·실적 노이즈 ----------
check("노이즈 지역 매출 성장 차단",
  shouldDrop("시놀로지, 프라이빗AI 수요에 한국 매출 30% 성장", ""), true);
check("노이즈 파트너 체계 재편 차단",
  shouldDrop("코오롱베니트, SAS 파트너 기술지원 체계 재편 발표", ""), true);
check("노이즈 장비 공급사 확정 차단",
  shouldDrop("삼성전자, KDDI AI-RAN 전국망 구축 장비 공급사로 확정", ""), true);
check("노이즈 예외 프론티어 매출 유지",
  shouldDrop("엔비디아, 데이터센터 매출 30% 성장 발표", ""), false);
check("노이즈 예외 HBM 공급 유지",
  shouldDrop("삼성전자, HBM4 공급사 확정 소식", ""), false);
check("노이즈 예외 요약의 HBM 유지",
  shouldDrop("SK하이닉스, 차세대 메모리 납품 계약 체결", "HBM4 공급 확대가 명시됐다."), false);
check("노이즈 아님 일반 출시 유지",
  shouldDrop("오픈AI, 신규 모델 출시", ""), false);

// ---------- D5: 영문 제목 재작성 큐 ----------
const goodItem = {
  title: "국내 기업, 신규 AI 모델 공개하며 개발자 도구 확대",
  takeaway: "개발자 도구 범위가 넓어졌다. 기존 워크플로우 적용 검토 권장.",
  summary: "국내 기업이 신규 모델을 공개했다.",
  grade: "note" as const,
  originalTitle: "Example story about developer tools",
};
check("한글 제목 정상 기사 재작성 아님", needsRewrite(goodItem), false);
check("영문 제목은 재작성 대상",
  needsRewrite({ ...goodItem, title: "Signal's Meredith Whittaker warns AI could" }), true);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
