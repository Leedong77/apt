package com.apttrade.backend.collect;

import java.math.BigDecimal;
import java.time.LocalDate;

// 국토교통부 응답에서 파싱한 전월세 거래 한 건
public record RentItem(
        String sggCd,            // 시군구 코드
        String umdNm,            // 법정동 이름
        String jibun,            // 지번
        String aptNm,            // 단지명
        Integer buildYear,       // 준공연도
        String aptSeq,           // 국토부 단지 일련번호
        String roadNm,           // 도로명 주소
        LocalDate dealDate,      // 계약일. 비어 있거나 잘못된 날짜면 null
        Integer deposit,         // 보증금 (만원). 비어 있으면 null
        int monthlyRent,         // 월세 (만원). 0이면 전세
        BigDecimal excluArea,    // 전용면적 (㎡). 비어 있으면 null
        Integer floor,           // 층
        String contractType,     // 계약구분 (신규 또는 갱신). 비어 있는 경우도 있음
        String contractTerm,     // 계약기간 (예: 24.10~26.10)
        boolean useRenewalRight, // 갱신요구권 사용 여부
        Integer preDeposit,      // 갱신 전 보증금 (만원)
        Integer preMonthlyRent   // 갱신 전 월세 (만원)
) {
}