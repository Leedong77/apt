package com.apttrade.backend.collect;

import java.util.List;

// 한 번 요청해서 받은 결과: 전체 건수와 이번에 받은 거래들
// totalCount가 items의 개수보다 크면 다음 페이지를 더 받아야 합니다
public record SalePage(int totalCount, List<SaleItem> items) {
}