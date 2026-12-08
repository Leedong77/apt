package com.apttrade.backend.trade;

import java.util.List;

// 거래 목록 응답
// 요청 조건(type, keyword, sort, page)을 그대로 함께 반환합니다
// 프론트엔드가 현재 조건에 대한 응답이 맞는지 확인하는 데 씁니다
// T는 매매면 SaleRow, 전월세면 RentRow입니다
public record TradePage<T>(
        String type,       // sale 또는 rent
        String keyword,    // 단지명 검색어
        String sort,       // 정렬 기준
        int page,          // 페이지 번호 (1부터)
        List<T> items,     // 해당 페이지의 거래
        long totalCount    // 조건에 맞는 전체 건수
) {
}