package com.apttrade.backend.trade;

import java.math.BigDecimal;
import java.time.LocalDate;

// API 응답용 매매 거래 한 건
// 컴포넌트 순서가 TradeMapper.xml의 SELECT 컬럼 순서와 같아야 합니다
public record SaleRow(
        long id,               // 거래 ID
        long complexId,        // 단지 ID
        String aptName,        // 단지명
        String umdName,        // 법정동 이름
        LocalDate dealDate,    // 계약일
        int dealAmount,        // 거래금액 (만원)
        BigDecimal excluArea,  // 전용면적 (㎡)
        Integer floor,         // 층
        String dealingType,    // 거래유형 (중개거래 또는 직거래)
        boolean canceled,      // 해제 여부
        boolean newHigh        // 신고가 여부
) {
}