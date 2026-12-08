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

// 한 구의 여러 달 치를 동기 방식으로 수집합니다
// 월별 수집은 CollectService에 위임하고, 여러 구를 도는 장시간 작업은 CollectJobService가 맡습니다
@Service
public class CollectRangeService {

    private static final DateTimeFormatter YEAR_MONTH = DateTimeFormatter.ofPattern("yyyyMM");

    // 요청 한 번에 받을 수 있는 최대 개월 수. 동기 응답이 너무 길어지지 않게 10년으로 제한합니다
    private static final int MAX_MONTHS = 120;

    // 요청 간 대기 시간(ms). 국토교통부 서버에 호출이 연속으로 몰리지 않게 합니다
    private static final long PAUSE_MILLIS = 200;

    private final CollectService collectService;

    public CollectRangeService(CollectService collectService) {
        this.collectService = collectService;
    }

    // 예: from=202311, to=202610. salesOnly가 true면 매매만, false면 매매와 전월세를 모두 받습니다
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

        for (YearMonth month = start; !month.isAfter(end); month = month.plusMonths(1)) {
            String dealYmd = month.format(YEAR_MONTH);

            // 한 달이 실패해도 다음 달로 넘어가고, 실패한 달은 결과에 담아 반환합니다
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

        // 전부 받은 뒤에 그 구의 신고가와 단지별 최근 거래를 한 번만 계산합니다
        collectService.refreshNewHigh(lawdCd);
        collectService.refreshLatest(lawdCd);

        return new RangeResult(lawdCd, from, to, months, saleSaved, rentSaved, failures);
    }

    private YearMonth parse(String value) {
        try {
            return YearMonth.parse(value, YEAR_MONTH);
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "년월은 202409처럼 숫자 6자리로 적어야 합니다. 받은 값: " + value);
        }
    }

    private void pause() {
        try {
            Thread.sleep(PAUSE_MILLIS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}