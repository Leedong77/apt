package com.apttrade.backend.collect;

// 저장할 전월세 한 건: 단지 ID를 찾은 뒤의 거래
public record RentInsert(long complexId, RentItem item) {
}
