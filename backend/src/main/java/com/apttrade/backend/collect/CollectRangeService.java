package com.apttrade.backend.collect;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

// 한 구의 여러 달 치를 한꺼번에 수집합니다 (브라우저에서 답을 기다리는 방식)
// 한 달 치를 받는 일은 CollectService에게 맡기고, 여기서는 달을 하나씩 넘기며 반복만 합니다
// 여러 구를 오랫동안 받는 큰 작업은 CollectJobService가 맡습니다
@Service
public class CollectRangeService {

    // "202409" 같은 년월 글자를 읽고 쓰는 형식
    private static final DateTimeFormatter YEAR_MONTH = DateTimeFormatter.ofPattern("yyyyMM");

    // 한 번에 받을 수 있는 최대 달 수. 브라우저가 답을 기다리다 지치지 않도록 10년(120개월)까지만 받습니다
    private static final int MAX_MONTHS = 120;

    // 요청 사이에 쉬는 시간(밀리초). 국토교통부 서버에 연달아 몰아치지 않으려는 예의입니다
    private static final long PAUSE_MILLIS = 200;

    private final CollectService collectService;

    public CollectRangeService(CollectService collectService) {
        this.collectService = collectService;
    }

    // from부터 to까지 매달 받습니다. 예: from=202311, to=202610
    // salesOnly가 true면 매매만 받고, false면 매매와 전월세를 둘 다 받습니다
    public RangeResult collectRange(String lawdCd, String from, String to, boolean salesOnly) {
        YearMonth start = parse(from);
        YearMonth end = parse(to);

        if (end.isBefore(start)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "끝 년월이 시작 년월보다 앞에 있습니다.");
        }

        int months = (int) ChronoUnit.MONTHS.between(start, end) + 1;
        if (months > MAX_MONTHS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "한 번에 " + MAX_MONTHS + "개월까지만 받을 수 있습니다. 요청한 기간: " + months + "개월");
        }

        int saleSaved = 0;
        int rentSaved = 0;
        List<String> failures = new ArrayList<>();

        // 시작 달부터 끝 달까지 한 달씩 넘어가며 받습니다
        for (YearMonth month = start; !month.isAfter(end); month = month.plusMonths(1)) {
            String dealYmd = month.format(YEAR_MONTH);

            // 한 달이 실패해도 멈추지 않고 다음 달로 넘어갑니다. 실패한 달은 적어 두었다가 알려줍니다
            try {
                saleSaved += collectService.collectSales(lawdCd, dealYmd).saved();
                if (!salesOnly) {
                    rentSaved += collectService.collectRents(lawdCd, dealYmd).saved();
                }
            } catch (Exception e) {
                failures.add(dealYmd + ": " + e.getMessage());
            }

            pause();
        }

        // 다 받은 뒤에 그 구의 신고가와 단지별 최근 거래를 한 번 계산합니다
        collectService.refreshNewHigh(lawdCd);
        collectService.refreshLatest(lawdCd);

        return new RangeResult(lawdCd, from, to, months, saleSaved, rentSaved, failures);
    }

    // "202409"를 년월로 바꿉니다. 형식이 틀리면 "요청이 잘못됐다"(400)고 답합니다
    private YearMonth parse(String value) {
        try {
            return YearMonth.parse(value, YEAR_MONTH);
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "년월은 202409처럼 숫자 6자리로 적어야 합니다. 받은 값: " + value);
        }
    }

    // 잠깐 쉽니다
    private void pause() {
        try {
            Thread.sleep(PAUSE_MILLIS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}