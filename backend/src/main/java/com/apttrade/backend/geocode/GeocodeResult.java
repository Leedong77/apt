package com.apttrade.backend.geocode;

import java.util.List;

// 좌표 구하기를 한 번 돌린 결과
public record GeocodeResult(
        int total,           // 좌표가 없던 단지 수
        int updated,         // 이번에 좌표를 채운 단지 수
        List<String> failed  // 좌표를 못 구한 단지와 물어본 주소
) {
}