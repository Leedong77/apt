package com.apttrade.backend.complex;

import java.time.LocalDate;

// 데이터 기준일 응답
public record DataInfo(
        LocalDate latestDealDate   // DB에 있는 가장 최근 계약일
) {
}