package com.apttrade.backend.collect;

import java.util.List;

// 전월세 자료를 한 번 요청해서 받은 결과: 전체 건수와 이번에 받은 거래들
public record RentPage(int totalCount, List<RentItem> items) {
}