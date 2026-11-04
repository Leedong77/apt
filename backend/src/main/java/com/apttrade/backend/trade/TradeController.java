package com.apttrade.backend.trade;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

// 거래 목록 주소를 담당합니다
@RestController
public class TradeController {

    // 한 번에 가져갈 수 있는 최대 건수. 누가 size=1000000을 넣어도 서버가 버티도록 막습니다
    private static final int MAX_SIZE = 100;

    // 볼 수 있는 마지막 페이지. 화면의 MAX_PAGES와 같은 값입니다
    // 뒤쪽 페이지일수록 DB가 앞의 거래를 전부 세고 건너뛰어야 해서 느려집니다 (400만 건이면 몇 초)
    // 아주 큰 값을 넣으면 "몇 건 건너뛸지" 계산이 int 범위를 넘어 음수가 되어 오류가 나기도 합니다
    // 더 뒤를 보고 싶으면 검색어나 정렬로 좁혀서 봅니다
    private static final int MAX_PAGE = 500;

    private final TradeService tradeService;

    public TradeController(TradeService tradeService) {
        this.tradeService = tradeService;
    }

    // 거래 목록을 돌려줍니다
    // 예: /api/trades?type=sale&keyword=자이&sort=dateDesc&page=1&size=10
    // 조건을 안 넣으면 defaultValue에 적힌 값으로 채워집니다
    @GetMapping("/api/trades")
    public TradePage<?> list(@RequestParam(name = "type", defaultValue = "sale") String type,
                             @RequestParam(name = "keyword", defaultValue = "") String keyword,
                             @RequestParam(name = "sort", defaultValue = "dateDesc") String sort,
                             @RequestParam(name = "page", defaultValue = "1") int page,
                             @RequestParam(name = "size", defaultValue = "10") int size) {
        // 주소는 누구나 손으로 고칠 수 있어서, 들어온 값을 그대로 믿지 않고 범위를 바로잡습니다
        int safePage = Math.max(page, 1);
        int safeSize = Math.min(Math.max(size, 1), MAX_SIZE);
        String safeKeyword = keyword.trim();

        if (safePage > MAX_PAGE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    MAX_PAGE + "페이지까지만 볼 수 있습니다. 검색어나 정렬로 좁혀 보세요.");
        }

        if ("sale".equals(type)) {
            return tradeService.findSales(safeKeyword, sort, safePage, safeSize);
        }
        if ("rent".equals(type)) {
            return tradeService.findRents(safeKeyword, sort, safePage, safeSize);
        }

        // sale도 rent도 아니면 "요청이 잘못됐다"(400)고 답합니다
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "type은 sale 또는 rent여야 합니다.");
    }
}