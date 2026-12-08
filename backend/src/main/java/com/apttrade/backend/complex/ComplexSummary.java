package com.apttrade.backend.complex;

import com.apttrade.backend.trade.RentRow;
import com.apttrade.backend.trade.SaleRow;

// 지도와 관심 단지 화면용 단지 요약. 거래가 없는 종류는 null입니다
public record ComplexSummary(
        ComplexInfo complex,
        SaleRow lastSale,     // 최근 매매 (해제 거래 제외)
        RentRow lastJeonse,   // 최근 전세
        RentRow lastMonthly,  // 최근 월세
        JeonseRatio jeonse    // 전세가율
) {
}