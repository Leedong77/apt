package com.apttrade.backend.collect;

import java.util.List;

// 매매 응답 한 페이지: 전체 건수와 이번 페이지의 거래
// totalCount가 items 수보다 크면 다음 페이지를 더 받아야 합니다
public record SalePage(int totalCount, List<SaleItem> items) {
}