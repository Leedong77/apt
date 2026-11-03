package com.apttrade.backend.collect;

import java.util.List;

// 여러 달을 한꺼번에 수집한 결과
public record RangeResult(
        String sggCd,          // 시군구 코드
        String from,           // 시작 년월 (예: 202311)
        String to,             // 끝 년월 (예: 202610)
        int months,            // 받은 달 수
        int saleSaved,         // DB에 넣은 매매 건수
        int rentSaved,         // DB에 넣은 전월세 건수
        List<String> failures  // 실패한 달과 이유. 비어 있으면 전부 성공입니다
) {
}