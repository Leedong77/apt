package com.apttrade.backend.complex;

import java.time.LocalDate;

// 전세가율과 그 계산에 쓴 거래 정보
// 어느 날짜의 거래끼리 비교했는지 같이 알려줘야 숫자를 믿을 수 있습니다
public record JeonseRatio(
        String ratio,          // 전세가율 (예: "58.7"). 소수 첫째 자리까지
        int area,              // 비교한 평형 묶음 (예: 84)
        int deposit,           // 전세 보증금 (만원)
        int salePrice,         // 매매가 (만원)
        LocalDate jeonseDate,  // 비교에 쓴 전세의 계약일
        LocalDate saleDate,    // 비교에 쓴 매매의 계약일
        long gapDays           // 두 거래가 며칠 떨어져 있는지
) {
}