package com.apttrade.backend.collect;

import java.util.List;

// 백그라운드 수집 작업의 진행 상황
public record JobStatus(
        boolean running,             // 실행 중 여부
        String message,              // 상태 메시지
        String currentRegion,        // 수집 중인 시군구 코드
        String currentMonth,         // 수집 중인 월
        int regionsDone,             // 완료한 구 수
        int regionsTotal,            // 전체 구 수
        long saleSaved,              // 이번 작업에서 저장한 매매 건수
        long rentSaved,              // 이번 작업에서 저장한 전월세 건수
        int skipped,                 // 이미 수집한 달이라 건너뛴 횟수
        int failureCount,            // 실패 횟수
        List<String> recentFailures  // 최근 실패한 달과 사유
) {
}