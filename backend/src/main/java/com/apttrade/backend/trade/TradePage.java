package com.apttrade.backend.trade;

import java.util.List;

// 거래 목록 요청에 대한 답
// 요청받은 조건(type, keyword, sort, page)을 그대로 같이 돌려줍니다
// 화면이 "지금 조건에 대한 답이 맞는지" 확인하는 데 씁니다
// <T>는 items에 담기는 것의 종류입니다. 매매면 SaleRow, 전월세면 RentRow가 들어갑니다
public record TradePage<T>(
        String type,       // sale 또는 rent
        String keyword,    // 단지명 검색어
        String sort,       // 정렬 기준
        int page,          // 몇 번째 페이지인지 (1부터)
        List<T> items,     // 그 페이지의 거래들
        long totalCount    // 조건에 맞는 전체 건수
) {
}