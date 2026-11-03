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

// 한 지역의 시장 동향을 계산합니다
@Service
public class MarketService {

    // 지역 코드는 숫자 5자리
    private static final Pattern REGION_CODE = Pattern.compile("\\d{5}");

    // DB에 적힌 년월 형식 (202409)과 화면에 보낼 년월 형식 (2024-09)
    private static final DateTimeFormatter DB_YM = DateTimeFormatter.ofPattern("yyyyMM");
    private static final DateTimeFormatter VIEW_YM = DateTimeFormatter.ofPattern("yyyy-MM");

    // 그래프에 보여줄 달 수
    private static final int CHART_MONTHS = 36;

    // 신고가는 최근 몇 달 것을 보여줄지 (이번 달 포함)
    private static final int NEW_HIGH_MONTHS = 3;

    // 전세가율은 최근 몇 달의 거래로 계산할지 (이번 달 포함)
    private static final int JEONSE_MONTHS = 6;

    // 표에 보여줄 줄 수. 길면 화면이 산만해져서 핵심만 보여줍니다
    private static final int TABLE_ROWS = 10;

    // 거래 신고는 계약 후 30일 안에 하면 되어서, 지난달과 이번 달은 아직 신고가 덜 끝났습니다
    // 그래서 작년과 비교하는 기간은 "두 달 전"에서 끝나는 3개월로 잡습니다 (10월이면 6~8월)
    // 신고가 덜 끝난 달로 비교하면 언제나 "작년보다 줄었다"로 나와 버립니다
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

        // ----- 월별 매매 건수: 거래가 없는 달도 0으로 채워서 36개를 만듭니다 -----
        Map<String, Long> countByMonth = new HashMap<>();
        for (MonthCount row : marketMapper.countSalesByMonth(sggCd, chartFrom.format(DB_YM))) {
            countByMonth.put(row.dealYm(), row.count());
        }

        List<MonthCount> monthly = new ArrayList<>();
        for (YearMonth m = chartFrom; !m.isAfter(thisMonth); m = m.plusMonths(1)) {
            String ym = m.format(DB_YM);
            monthly.add(new MonthCount(ym, countByMonth.getOrDefault(ym, 0L)));
        }

        // ----- 비교 기간과 작년 같은 기간의 건수 -----
        YearMonth compareTo = thisMonth.minusMonths(COMPARE_END_GAP);
        YearMonth compareFrom = compareTo.minusMonths(COMPARE_MONTHS - 1);

        long recentSales = 0;
        long prevYearSales = 0;
        for (YearMonth m = compareFrom; !m.isAfter(compareTo); m = m.plusMonths(1)) {
            recentSales += countByMonth.getOrDefault(m.format(DB_YM), 0L);
            prevYearSales += countByMonth.getOrDefault(m.minusYears(1).format(DB_YM), 0L);
        }

        // ----- 신고가와 전세가율 -----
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