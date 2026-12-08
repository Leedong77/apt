package com.apttrade.backend.collect;

import java.math.BigDecimal;
import java.time.LocalDate;

// 국토교통부 응답에서 파싱한 매매 거래 한 건
public record SaleItem(
        String sggCd,          // 시군구 코드 (예: 11110)
        String umdNm,          // 법정동 이름 (예: 숭인동)
        String jibun,          // 지번
        String aptNm,          // 단지명
        Integer buildYear,     // 준공연도
        String aptSeq,         // 국토부 단지 일련번호
        String roadNm,         // 도로명
        LocalDate dealDate,    // 계약일. 비어 있거나 잘못된 날짜면 null
        Integer dealAmount,    // 거래금액 (만원). 비어 있으면 null
        BigDecimal excluArea,  // 전용면적 (㎡). 비어 있으면 null
        Integer floor,         // 층
        String aptDong,        // 동
        String dealingType,    // 거래유형 (중개거래 또는 직거래)
        boolean canceled,      // 해제 여부
        LocalDate cancelDate   // 해제일 (해제되지 않았으면 null)
) {
}