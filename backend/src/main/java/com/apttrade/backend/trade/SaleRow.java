package com.apttrade.backend.trade;

import java.math.BigDecimal;
import java.time.LocalDate;

// 화면에 보내는 매매 거래 한 줄
// 칸의 순서가 TradeMapper.xml의 SELECT에 적힌 순서와 같아야 합니다
public record SaleRow(
        long id,               // 거래 번호
        long complexId,        // 단지 번호
        String aptName,        // 단지명
        String umdName,        // 법정동 이름
        LocalDate dealDate,    // 계약일
        int dealAmount,        // 거래금액 (만원)
        BigDecimal excluArea,  // 전용면적 (㎡)
        Integer floor,         // 층
        String dealingType,    // 거래유형 (중개거래 또는 직거래)
        boolean canceled,      // 해제된 거래인지
        boolean newHigh        // 신고가인지
) {
}