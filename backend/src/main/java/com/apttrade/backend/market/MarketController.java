package com.apttrade.backend.market;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// 시장 동향 주소를 담당합니다
@RestController
public class MarketController {

    private final MarketService marketService;

    public MarketController(MarketService marketService) {
        this.marketService = marketService;
    }

    // 한 지역의 시장 동향을 돌려줍니다
    // 예: /api/market?sggCd=41135
    @GetMapping("/api/market")
    public MarketSummary market(@RequestParam("sggCd") String sggCd) {
        return marketService.find(sggCd);
    }
}