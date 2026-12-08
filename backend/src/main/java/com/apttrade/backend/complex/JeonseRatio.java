package com.apttrade.backend.complex;

import java.time.LocalDate;

// 전세가율과 계산에 쓴 거래 정보
// 어느 날짜의 거래끼리 비교했는지 함께 내려줘야 수치를 신뢰할 수 있습니다
public record JeonseRatio(
        String ratio,          // 전세가율 (예: "58.7"). 소수 첫째 자리까지
        int area,              // 비교한 평형 그룹 (예: 84)
        int deposit,           // 전세 보증금 (만원)
        int salePrice,         // 매매가 (만원)
        LocalDate jeonseDate,  // 비교에 쓴 전세의 계약일
        LocalDate saleDate,    // 비교에 쓴 매매의 계약일
        long gapDays           // 두 거래의 계약일 차이(일)
) {
}