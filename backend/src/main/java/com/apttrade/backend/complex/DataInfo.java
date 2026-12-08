package com.apttrade.backend.complex;

import java.time.LocalDate;

// 데이터 기준일 응답
public record DataInfo(
        LocalDate latestDealDate,  // DB에 있는 가장 최근 계약일
        boolean sample             // 예시 데이터 여부. 실데이터이므로 항상 false
) {
}