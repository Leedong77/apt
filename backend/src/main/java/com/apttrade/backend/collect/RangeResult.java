package com.apttrade.backend.collect;

import java.util.List;

// 한 구의 여러 달 수집 결과
public record RangeResult(
        String sggCd,          // 시군구 코드
        String from,           // 시작 년월 (예: 202311)
        String to,             // 끝 년월 (예: 202610)
        int months,            // 수집한 개월 수
        int saleSaved,         // DB에 저장한 매매 건수
        int rentSaved,         // DB에 저장한 전월세 건수
        List<String> failures  // 실패한 달과 사유. 비어 있으면 전부 성공
) {
}