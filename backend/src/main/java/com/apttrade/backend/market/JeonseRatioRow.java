package com.apttrade.backend.market;

import java.math.BigDecimal;
import java.time.LocalDate;

// 전세가율 상위 단지 한 건 (같은 단지·같은 평형의 최근 매매와 최근 전세를 짝지은 것)
// 컴포넌트 순서가 MarketMapper.xml의 SELECT 컬럼 순서와 같아야 합니다
public record JeonseRatioRow(
        long complexId,        // 단지 ID
        String aptName,        // 단지명
        int area,              // 평형 그룹 (84.83 → 84)
        int saleAmount,        // 최근 매매가 (만원)
        LocalDate saleDate,    // 그 매매의 계약일
        int deposit,           // 최근 전세 보증금 (만원)
        LocalDate jeonseDate,  // 그 전세의 계약일
        BigDecimal ratio       // 전세가율 (%, 소수 첫째 자리까지)
) {
}