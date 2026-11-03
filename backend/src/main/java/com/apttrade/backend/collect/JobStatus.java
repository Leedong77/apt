package com.apttrade.backend.collect;

import java.util.List;

// 뒤에서 돌고 있는 수집 작업의 진행 상황
public record JobStatus(
        boolean running,             // 지금 돌고 있는지
        String message,              // 상태를 설명하는 한 줄
        String currentRegion,        // 지금 받고 있는 구의 코드
        String currentMonth,         // 지금 받고 있는 달
        int regionsDone,             // 끝낸 구의 수
        int regionsTotal,            // 전체 구의 수
        long saleSaved,              // 이번 작업에서 넣은 매매 건수
        long rentSaved,              // 이번 작업에서 넣은 전월세 건수
        int skipped,                 // 이미 받아 둔 달이라 건너뛴 횟수
        int failureCount,            // 실패한 횟수
        List<String> recentFailures  // 최근에 실패한 달과 이유
) {
}