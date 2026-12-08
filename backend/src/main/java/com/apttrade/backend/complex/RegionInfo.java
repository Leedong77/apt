package com.apttrade.backend.complex;

import java.math.BigDecimal;

// 지역 정보. 지도 화면의 "지역으로 이동"과 시연용 파일 생성에 씁니다
// 컴포넌트 순서가 ComplexMapper.xml의 SELECT 컬럼 순서와 같아야 합니다
public record RegionInfo(
        String sggCd,       // 시군구 코드 (예: 11110)
        String sidoName,    // 시도 이름 (예: 서울)
        String sggName,     // 시군구 이름 (예: 종로구, 성남시 분당구)
        BigDecimal lat,     // 지역 내 단지 좌표의 중심 위도
        BigDecimal lng,     // 지역 내 단지 좌표의 중심 경도
        BigDecimal minLat,  // 지역 내 단지의 분포 범위: 최남단
        BigDecimal maxLat,  // 최북단
        BigDecimal minLng,  // 최서단
        BigDecimal maxLng   // 최동단
) {
}