package com.apttrade.backend.complex;

import java.math.BigDecimal;

// API 응답용 단지 정보
// 컴포넌트 순서가 ComplexMapper.xml의 SELECT 컬럼 순서와 같아야 합니다
public record ComplexInfo(
        long id,            // 단지 ID
        String aptName,     // 단지명
        String umdName,     // 법정동 이름
        Integer buildYear,  // 준공연도
        BigDecimal lat,     // 위도 (좌표 변환 전이면 null)
        BigDecimal lng      // 경도
) {
}