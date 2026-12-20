package com.apttrade.backend.geocode;

// 좌표 변환 대상 단지
// 컴포넌트 순서가 GeocodeMapper.xml의 SELECT 컬럼 순서와 같아야 합니다
public record GeocodeTarget(
        long id,        // 단지 ID
        String sidoNm,  // 시도 이름 (예: 서울)
        String sggNm,   // 시군구 이름 (예: 종로구)
        String umdNm,   // 법정동 이름 (예: 숭인동)
        String jibun,   // 지번 (예: 766)
        String aptNm,   // 단지명
        String roadNm   // 도로명 또는 도로명주소
) {
}