package com.apttrade.backend.geocode;

import java.util.List;

// 좌표 변환 실행 결과
public record GeocodeResult(
        int total,           // 좌표가 없던 단지 수
        int updated,         // 이번에 좌표를 저장한 단지 수
        List<String> failed  // 좌표를 못 구한 단지와 조회한 주소
) {
}