package com.apttrade.backend.market;

// 월별 매매 건수
// 컴포넌트 순서가 MarketMapper.xml의 SELECT 컬럼 순서와 같아야 합니다
public record MonthCount(
        String dealYm,  // 계약년월 (예: 202409)
        long count      // 해당 월 매매 건수 (해제 거래 제외)
) {
}