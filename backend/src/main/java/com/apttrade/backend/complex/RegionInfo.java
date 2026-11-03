package com.apttrade.backend.complex;

import java.math.BigDecimal;

// 지역 한 곳의 정보. 지도 화면의 "지역으로 이동"과 시연용 파일 만들기에 씁니다
// 칸의 순서가 ComplexMapper.xml의 SELECT에 적힌 순서와 같아야 합니다
public record RegionInfo(
        String sggCd,       // 시군구 코드 (예: 11110)
        String sidoName,    // 시도 이름 (예: 서울)
        String sggName,     // 시군구 이름 (예: 종로구, 성남시 분당구)
        BigDecimal lat,     // 그 지역 단지들의 한가운데 위도
        BigDecimal lng,     // 그 지역 단지들의 한가운데 경도
        BigDecimal minLat,  // 그 지역 단지들이 퍼져 있는 범위: 가장 남쪽
        BigDecimal maxLat,  // 가장 북쪽
        BigDecimal minLng,  // 가장 서쪽
        BigDecimal maxLng   // 가장 동쪽
) {
}