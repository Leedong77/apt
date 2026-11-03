package com.apttrade.backend.market;

import java.util.List;

// 시장 동향 페이지에 보여줄 한 지역의 요약
public record MarketSummary(
        String sggCd,                     // 시군구 코드
        String regionName,                // 지역 이름 (예: 성남시 분당구)
        String periodFrom,                // 비교 기간의 시작 달 (예: 2026-06)
        String periodTo,                  // 비교 기간의 끝 달 (예: 2026-08)
        long recentSales,                 // 비교 기간의 매매 건수
        long prevYearSales,               // 작년 같은 기간의 매매 건수
        long recentNewHighs,              // 최근 3개월 신고가 건수
        List<MonthCount> monthly,         // 최근 36개월 월별 매매 건수 (거래가 없는 달도 0으로 채움)
        List<NewHighRow> newHighs,        // 최근 신고가 거래 (최신순)
        List<JeonseRatioRow> highJeonse   // 전세가율 높은 단지 (높은 순)
) {
}