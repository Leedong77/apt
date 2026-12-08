package com.apttrade.backend.trade;

import java.util.List;

import org.springframework.stereotype.Service;

import com.apttrade.backend.common.SearchKeyword;

@Service
public class TradeService {

    private final TradeMapper tradeMapper;

    public TradeService(TradeMapper tradeMapper) {
        this.tradeMapper = tradeMapper;
    }

    public TradePage<SaleRow> findSales(String keyword, String sort, int page, int size) {
        int offset = (page - 1) * size;

        // SQL에는 이스케이프한 값을 넘기고, 응답에는 받은 검색어를 그대로 돌려줍니다 (화면이 요청과 응답을 검색어로 대조함)
        String like = SearchKeyword.escapeLike(keyword);
        List<SaleRow> items = tradeMapper.findSales(like, sort, offset, size);
        long totalCount = tradeMapper.countSales(like);

        return new TradePage<>("sale", keyword, sort, page, items, totalCount);
    }

    public TradePage<RentRow> findRents(String keyword, String sort, int page, int size) {
        int offset = (page - 1) * size;

        String like = SearchKeyword.escapeLike(keyword);
        List<RentRow> items = tradeMapper.findRents(like, sort, offset, size);
        long totalCount = tradeMapper.countRents(like);

        return new TradePage<>("rent", keyword, sort, page, items, totalCount);
    }
}