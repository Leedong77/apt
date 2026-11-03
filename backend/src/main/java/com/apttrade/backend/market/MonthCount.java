package com.apttrade.backend.market;

// 한 달의 매매 건수
// 칸의 순서가 MarketMapper.xml의 SELECT에 적힌 순서와 같아야 합니다
public record MonthCount(
        String dealYm,  // 계약년월 (예: 202409)
        long count      // 그 달의 매매 건수 (해제된 거래 제외)
) {
}