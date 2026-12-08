package com.apttrade.backend.trade;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.apttrade.backend.common.SearchKeyword;

@RestController
public class TradeController {

    // 페이지 크기 상한. size=1000000 같은 요청으로 서버에 부하가 걸리지 않게 합니다
    private static final int MAX_SIZE = 100;

    // 조회할 수 있는 마지막 페이지. 프론트엔드의 MAX_PAGES와 같은 값입니다
    // 뒤쪽 페이지일수록 DB가 앞의 행을 전부 읽고 건너뛰어야 해서 느려집니다 (400만 건이면 몇 초)
    // 아주 큰 값을 넣으면 offset 계산이 int 범위를 넘어 음수가 되어 오류가 나기도 합니다
    // 더 뒤를 보려면 검색어나 정렬로 범위를 좁힙니다
    private static final int MAX_PAGE = 500;

    private final TradeService tradeService;

    public TradeController(TradeService tradeService) {
        this.tradeService = tradeService;
    }

    // 예: /api/trades?type=sale&keyword=자이&sort=dateDesc&page=1&size=10
    @GetMapping("/api/trades")
    public TradePage<?> list(@RequestParam(name = "type", defaultValue = "sale") String type,
                             @RequestParam(name = "keyword", defaultValue = "") String keyword,
                             @RequestParam(name = "sort", defaultValue = "dateDesc") String sort,
                             @RequestParam(name = "page", defaultValue = "1") int page,
                             @RequestParam(name = "size", defaultValue = "10") int size) {
        // 쿼리 파라미터는 누구나 임의로 바꿀 수 있으므로, 받은 값을 그대로 쓰지 않고 범위를 보정합니다
        int safePage = Math.max(page, 1);
        int safeSize = Math.min(Math.max(size, 1), MAX_SIZE);
        String safeKeyword = keyword.trim();

        if (SearchKeyword.tooShort(safeKeyword)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "검색어는 " + SearchKeyword.MIN_LENGTH + "글자 이상 입력하세요.");
        }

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

        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "type은 sale 또는 rent여야 합니다.");
    }
}