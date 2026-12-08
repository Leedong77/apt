package com.apttrade.backend.complex;

import java.util.List;

import com.apttrade.backend.trade.RentRow;
import com.apttrade.backend.trade.SaleRow;

// 단지 상세 응답: 단지 정보와 그 단지의 모든 거래
public record ComplexDetail(
        ComplexInfo complex,
        List<SaleRow> sales,   // 매매 거래 (최신순)
        List<RentRow> rents    // 전월세 거래 (최신순)
) {
}