package com.apttrade.backend.collect;

// 수집을 한 번 돌린 결과
public record CollectResult(
        String tradeType,  // 받은 자료의 종류 (SALE 또는 RENT)
        String sggCd,      // 시군구 코드
        String dealYm,     // 계약년월
        int fetched,       // 국토교통부에서 받은 건수
        int saved,         // DB에 넣은 건수
        int skipped        // 단지명·동 이름·계약일·금액·면적이 없어서 건너뛴 건수
) {
}