package com.apttrade.backend.collect;

import java.util.List;

// 전월세 응답 한 페이지: 전체 건수와 이번 페이지의 거래
public record RentPage(int totalCount, List<RentItem> items) {
}