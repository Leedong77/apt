package com.apttrade.backend.collect;

// 저장할 매매 한 건: 단지 ID를 찾은 뒤의 거래
public record SaleInsert(long complexId, SaleItem item) {
}
