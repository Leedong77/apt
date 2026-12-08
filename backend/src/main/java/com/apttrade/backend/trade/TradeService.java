package com.apttrade.backend.trade;

import java.util.List;

import org.springframework.stereotype.Service;

@Service
public class TradeService {

    private final TradeMapper tradeMapper;

    public TradeService(TradeMapper tradeMapper) {
        this.tradeMapper = tradeMapper;
    }

    public TradePage<SaleRow> findSales(String keyword, String sort, int page, int size) {
        int offset = (page - 1) * size;

        List<SaleRow> items = tradeMapper.findSales(keyword, sort, offset, size);
        long totalCount = tradeMapper.countSales(keyword);

        return new TradePage<>("sale", keyword, sort, page, items, totalCount);
    }

    public TradePage<RentRow> findRents(String keyword, String sort, int page, int size) {
        int offset = (page - 1) * size;

        List<RentRow> items = tradeMapper.findRents(keyword, sort, offset, size);
        long totalCount = tradeMapper.countRents(keyword);

        return new TradePage<>("rent", keyword, sort, page, items, totalCount);
    }
}