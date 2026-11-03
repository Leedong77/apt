package com.apttrade.backend.complex;

import java.math.BigDecimal;

// 화면에 보내는 단지 정보
// 칸의 순서가 ComplexMapper.xml의 SELECT에 적힌 순서와 같아야 합니다
public record ComplexInfo(
        long id,            // 단지 번호
        String aptName,     // 단지명
        String umdName,     // 법정동 이름
        Integer buildYear,  // 준공연도
        BigDecimal lat,     // 위도 (좌표를 아직 못 구했으면 비어 있음)
        BigDecimal lng      // 경도
) {
}