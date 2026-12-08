package com.apttrade.backend.market;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class MarketController {

    private final MarketService marketService;

    public MarketController(MarketService marketService) {
        this.marketService = marketService;
    }

    // 예: /api/market?sggCd=41135
    @GetMapping("/api/market")
    public MarketSummary market(@RequestParam("sggCd") String sggCd) {
        return marketService.find(sggCd);
    }
}