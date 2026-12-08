package com.apttrade.backend.market;

import java.time.LocalDate;

// 최근 신고가 거래 한 건
// 컴포넌트 순서가 MarketMapper.xml의 SELECT 컬럼 순서와 같아야 합니다
public record NewHighRow(
        long complexId,          // 단지 ID (단지 상세 링크에 사용)
        String aptName,          // 단지명
        int area,                // 평형 그룹: 전용면적의 소수점 이하를 버린 값 (84.83 → 84)
        LocalDate dealDate,      // 계약일
        int dealAmount,          // 거래금액 (만원)
        int prevHigh,            // 이 거래 직전까지의 같은 평형 최고가 (만원)
        LocalDate prevHighDate   // 직전 최고가의 계약일. 오래전일수록 상승률이 크게 나옵니다
) {
}