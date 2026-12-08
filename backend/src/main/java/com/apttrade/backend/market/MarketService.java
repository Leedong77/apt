package com.apttrade.backend.market;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MarketService {

    private static final Pattern REGION_CODE = Pattern.compile("\\d{5}");

    // DB의 년월 형식(202409)과 응답의 년월 형식(2024-09)
    private static final DateTimeFormatter DB_YM = DateTimeFormatter.ofPattern("yyyyMM");
    private static final DateTimeFormatter VIEW_YM = DateTimeFormatter.ofPattern("yyyy-MM");

    private static final int CHART_MONTHS = 36;

    // 신고가 집계 기간(개월). 이번 달 포함
    private static final int NEW_HIGH_MONTHS = 3;

    // 전세가율 계산에 쓰는 거래 기간(개월). 이번 달 포함
    private static final int JEONSE_MONTHS = 6;

    // 목록에 보여줄 행 수. 길면 화면이 산만해져서 상위만 보여줍니다
    private static final int TABLE_ROWS = 10;

    // 실거래 신고 기한이 계약 후 30일이라, 지난달과 이번 달은 신고가 아직 다 들어오지 않았습니다
    // 그래서 전년 대비 비교 기간은 두 달 전에서 끝나는 3개월로 잡습니다 (10월이면 6~8월)
    // 신고가 덜 끝난 달로 비교하면 항상 전년보다 줄어든 것으로 나옵니다
    private static final int COMPARE_END_GAP = 2;
    private static final int COMPARE_MONTHS = 3;

    private final MarketMapper marketMapper;

    public MarketService(MarketMapper marketMapper) {
        this.marketMapper = marketMapper;
    }

    public MarketSummary find(String sggCd) {
        if (sggCd == null || !REGION_CODE.matcher(sggCd).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "지역 코드는 11110처럼 숫자 5자리여야 합니다. 받은 값: " + sggCd);
        }

        String regionName = marketMapper.findRegionName(sggCd);
        if (regionName == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "그런 지역이 없습니다.");
        }

        YearMonth thisMonth = YearMonth.now();
        YearMonth chartFrom = thisMonth.minusMonths(CHART_MONTHS - 1);

        // 월별 매매 건수: 거래가 없는 달도 0으로 채워서 36개월을 만듭니다
        Map<String, Long> countByMonth = new HashMap<>();
        for (MonthCount row : marketMapper.countSalesByMonth(sggCd, chartFrom.format(DB_YM))) {
            countByMonth.put(row.dealYm(), row.count());
        }

        List<MonthCount> monthly = new ArrayList<>();
        for (YearMonth m = chartFrom; !m.isAfter(thisMonth); m = m.plusMonths(1)) {
            String ym = m.format(DB_YM);
            monthly.add(new MonthCount(ym, countByMonth.getOrDefault(ym, 0L)));
        }

        // 비교 기간과 전년 동기의 건수
        YearMonth compareTo = thisMonth.minusMonths(COMPARE_END_GAP);
        YearMonth compareFrom = compareTo.minusMonths(COMPARE_MONTHS - 1);

        long recentSales = 0;
        long prevYearSales = 0;
        for (YearMonth m = compareFrom; !m.isAfter(compareTo); m = m.plusMonths(1)) {
            recentSales += countByMonth.getOrDefault(m.format(DB_YM), 0L);
            prevYearSales += countByMonth.getOrDefault(m.minusYears(1).format(DB_YM), 0L);
        }

        String newHighFrom = thisMonth.minusMonths(NEW_HIGH_MONTHS - 1).format(DB_YM);
        String jeonseFrom = thisMonth.minusMonths(JEONSE_MONTHS - 1).format(DB_YM);

        return new MarketSummary(
                sggCd,
                regionName,
                compareFrom.format(VIEW_YM),
                compareTo.format(VIEW_YM),
                recentSales,
                prevYearSales,
                marketMapper.countNewHighs(sggCd, newHighFrom),
                monthly,
                marketMapper.findRecentNewHighs(sggCd, newHighFrom, TABLE_ROWS),
                marketMapper.findHighJeonseRatios(sggCd, jeonseFrom, TABLE_ROWS));
    }
}