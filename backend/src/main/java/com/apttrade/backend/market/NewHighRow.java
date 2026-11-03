package com.apttrade.backend.market;

import java.time.LocalDate;

// 최근 신고가 거래 한 건
// 칸의 순서가 MarketMapper.xml의 SELECT에 적힌 순서와 같아야 합니다
public record NewHighRow(
        long complexId,          // 단지 번호 (누르면 단지 상세로 갑니다)
        String aptName,          // 단지명
        int area,                // 평형 묶음: 전용면적의 소수점 아래를 버린 값 (84.83 → 84)
        LocalDate dealDate,      // 계약일
        int dealAmount,          // 거래금액 (만원)
        int prevHigh,            // 이 거래 직전까지의 같은 평형 최고가 (만원)
        LocalDate prevHighDate   // 그 직전 최고가의 계약일. 오래전일수록 상승률이 크게 나옵니다
) {
}