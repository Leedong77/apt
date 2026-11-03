package com.apttrade.backend.trade;

import java.util.List;

import org.springframework.stereotype.Service;

// 거래 목록 요청을 처리합니다: 몇 번째부터 꺼낼지 계산하고, 목록과 전체 건수를 묶어 돌려줍니다
@Service
public class TradeService {

    private final TradeMapper tradeMapper;

    public TradeService(TradeMapper tradeMapper) {
        this.tradeMapper = tradeMapper;
    }

    // 매매 거래 목록 한 페이지
    public TradePage<SaleRow> findSales(String keyword, String sort, int page, int size) {
        // 2페이지를 10건씩 본다면 앞의 10건을 건너뛰어야 합니다: (2 - 1) × 10 = 10
        int offset = (page - 1) * size;

        List<SaleRow> items = tradeMapper.findSales(keyword, sort, offset, size);
        long totalCount = tradeMapper.countSales(keyword);

        return new TradePage<>("sale", keyword, sort, page, items, totalCount);
    }

    // 전월세 거래 목록 한 페이지
    public TradePage<RentRow> findRents(String keyword, String sort, int page, int size) {
        int offset = (page - 1) * size;

        List<RentRow> items = tradeMapper.findRents(keyword, sort, offset, size);
        long totalCount = tradeMapper.countRents(keyword);

        return new TradePage<>("rent", keyword, sort, page, items, totalCount);
    }
}