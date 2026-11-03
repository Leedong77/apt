package com.apttrade.backend.complex;

import java.time.LocalDate;

// 데이터가 언제까지 반영됐는지 알려주는 답
public record DataInfo(
        LocalDate latestDealDate,  // DB에 있는 가장 최근 계약일
        boolean sample             // 화면 확인용 예시 데이터인지. 진짜 데이터이므로 false입니다
) {
}