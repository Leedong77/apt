package com.apttrade.backend.complex;

import com.apttrade.backend.trade.RentRow;
import com.apttrade.backend.trade.SaleRow;

// 지도와 관심 단지 화면에 보내는 단지 요약
// 거래가 없는 종류는 null로 갑니다
public record ComplexSummary(
        ComplexInfo complex,  // 단지 정보
        SaleRow lastSale,     // 최근 매매 (해제된 거래 제외)
        RentRow lastJeonse,   // 최근 전세
        RentRow lastMonthly,  // 최근 월세
        JeonseRatio jeonse    // 전세가율
) {
}