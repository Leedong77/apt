package com.apttrade.backend.geocode;

// 좌표를 구해야 하는 단지 하나
// 칸의 순서가 GeocodeMapper.xml의 SELECT에 적힌 순서와 같아야 합니다
public record GeocodeTarget(
        long id,        // 단지 번호
        String sidoNm,  // 시도 이름 (예: 서울)
        String sggNm,   // 시군구 이름 (예: 종로구)
        String umdNm,   // 법정동 이름 (예: 숭인동)
        String jibun,   // 지번 (예: 766)
        String aptNm    // 단지명
) {
}