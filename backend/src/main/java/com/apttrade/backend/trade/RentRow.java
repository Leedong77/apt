package com.apttrade.backend.trade;

import java.math.BigDecimal;
import java.time.LocalDate;

// 화면에 보내는 전월세 거래 한 줄
// 칸의 순서가 TradeMapper.xml의 SELECT에 적힌 순서와 같아야 합니다
public record RentRow(
        long id,               // 거래 번호
        long complexId,        // 단지 번호
        String aptName,        // 단지명
        String umdName,        // 법정동 이름
        LocalDate dealDate,    // 계약일
        int deposit,           // 보증금 (만원)
        int monthlyRent,       // 월세 (만원). 0이면 전세
        BigDecimal excluArea,  // 전용면적 (㎡)
        Integer floor,         // 층
        String contractType    // 계약구분 (신규 또는 갱신)
) {
}