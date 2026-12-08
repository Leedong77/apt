package com.apttrade.backend.collect;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

// 수집과 관련된 관리용 주소를 담당합니다
//
// [잠금] 설정에 apttrade.admin.enabled=true가 있을 때만 이 컨트롤러가 만들어집니다
//   이 설정은 집 컴퓨터의 application-secret.properties에만 적어 둡니다 (GitHub에 올라가지 않는 파일)
//   그래서 배포한 서버에서는 수집 주소가 아예 존재하지 않고, 누가 불러도 404가 됩니다
//
// [GET과 POST] DB를 바꾸거나 작업을 시작·중지하는 주소는 POST입니다
//   GET이면 다른 사이트의 <img> 태그 하나로도 실행되지만, POST는 SecurityConfig의 CSRF 확인을 거칩니다
//   조회만 하는 preview, check, job(진행 상황)은 GET입니다
@RestController
@ConditionalOnProperty(name = "apttrade.admin.enabled", havingValue = "true")
public class CollectController {

    // 지역 코드는 숫자 5자리 (예: 11110)
    private static final Pattern REGION_CODE = Pattern.compile("\\d{5}");

    // "202409" 같은 년월 글자를 읽는 형식
    private static final DateTimeFormatter YEAR_MONTH = DateTimeFormatter.ofPattern("yyyyMM");

    // 코드 확인을 한 번에 몇 개까지 할 수 있는지
    private static final int MAX_CHECK_CODES = 60;

    private final MolitApiClient molitApiClient;
    private final MolitXmlParser molitXmlParser;
    private final CollectService collectService;
    private final CollectRangeService collectRangeService;
    private final CollectJobService collectJobService;

    public CollectController(MolitApiClient molitApiClient,
                             MolitXmlParser molitXmlParser,
                             CollectService collectService,
                             CollectRangeService collectRangeService,
                             CollectJobService collectJobService) {
        this.molitApiClient = molitApiClient;
        this.molitXmlParser = molitXmlParser;
        this.collectService = collectService;
        this.collectRangeService = collectRangeService;
        this.collectJobService = collectJobService;
    }

    // 지역 코드 확인 결과 한 줄
    // code: 확인한 코드, totalCount: 그 달의 매매 건수, sampleDongs: 나온 동 이름 몇 개, error: 실패했으면 이유
    public record CodeCheck(String code, int totalCount, List<String> sampleDongs, String error) {
    }

    // [확인용] 국토교통부에서 받은 매매 답을 거래 목록으로 바꿔서 보여줍니다. DB에는 넣지 않습니다
    // 예: /api/collect/preview?lawdCd=11110&dealYmd=202409
    @GetMapping("/api/collect/preview")
    public SalePage preview(@RequestParam("lawdCd") String lawdCd,
                            @RequestParam("dealYmd") String dealYmd) {
        checkRegionCode(lawdCd);
        checkYearMonth(dealYmd);
        byte[] xml = molitApiClient.fetchSaleXml(lawdCd, dealYmd, 1, 10);
        return molitXmlParser.parseSales(xml);
    }

    // [확인용] 지역 코드 여러 개가 맞는지 한꺼번에 확인합니다. DB에는 넣지 않습니다
    // 코드마다 그 달의 매매 건수와 나온 동 이름을 보여줍니다. 동 이름을 보고 그 지역이 맞는지 판단합니다
    // 예: /api/collect/check?dealYmd=202409&codes=41111,41113,41115
    @GetMapping("/api/collect/check")
    public List<CodeCheck> check(@RequestParam("codes") List<String> codes,
                                 @RequestParam("dealYmd") String dealYmd) {
        checkYearMonth(dealYmd);
        if (codes.size() > MAX_CHECK_CODES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "한 번에 " + MAX_CHECK_CODES + "개까지만 확인할 수 있습니다.");
        }

        List<CodeCheck> results = new ArrayList<>();
        for (String code : codes) {
            checkRegionCode(code);
            try {
                SalePage page = molitXmlParser.parseSales(molitApiClient.fetchSaleXml(code, dealYmd, 1, 30));
                List<String> dongs = page.items().stream()
                        .map(SaleItem::umdNm)
                        .filter(Objects::nonNull)
                        .distinct()
                        .limit(5)
                        .toList();
                results.add(new CodeCheck(code, page.totalCount(), dongs, null));
            } catch (Exception e) {
                results.add(new CodeCheck(code, 0, List.of(), e.getMessage()));
            }
        }
        return results;
    }

    // 한 구의 한 달 치 매매 거래를 받아서 DB에 넣고, 그 구의 신고가와 최근 거래를 다시 계산합니다
    // 예: POST /api/collect/sales?lawdCd=11110&dealYmd=202409
    @PostMapping("/api/collect/sales")
    public CollectResult collectSales(@RequestParam("lawdCd") String lawdCd,
                                      @RequestParam("dealYmd") String dealYmd) {
        checkRegionCode(lawdCd);
        checkYearMonth(dealYmd);
        CollectResult result = collectService.collectSales(lawdCd, dealYmd);
        collectService.refreshNewHigh(lawdCd);
        collectService.refreshLatest(lawdCd);
        return result;
    }

    // 한 구의 한 달 치 전월세 거래를 받아서 DB에 넣고, 그 구의 최근 거래를 다시 계산합니다
    // 예: POST /api/collect/rents?lawdCd=11110&dealYmd=202409
    @PostMapping("/api/collect/rents")
    public CollectResult collectRents(@RequestParam("lawdCd") String lawdCd,
                                      @RequestParam("dealYmd") String dealYmd) {
        checkRegionCode(lawdCd);
        checkYearMonth(dealYmd);
        CollectResult result = collectService.collectRents(lawdCd, dealYmd);
        collectService.refreshLatest(lawdCd);
        return result;
    }

    // 모든 구의 단지별 최근 거래 표를 다시 계산합니다. 거래를 새로 받지 않고, 이미 있는 거래로 계산만 합니다
    // 표를 처음 만들었을 때나, 표가 거래와 어긋났을 때 씁니다
    // 예: POST /api/collect/latest/refresh
    @PostMapping("/api/collect/latest/refresh")
    public Map<String, Object> refreshLatestAll() {
        List<String> codes = collectService.regionCodes();
        long start = System.currentTimeMillis();
        // 구마다 따로 부릅니다. 그래야 구 하나하나가 "지우고 넣기"를 한 묶음으로 처리합니다
        for (String code : codes) {
            collectService.refreshLatest(code);
        }
        return Map.of("regions", codes.size(), "seconds", (System.currentTimeMillis() - start) / 1000.0);
    }

    // 한 구의 여러 달 치를 한꺼번에 받아서 DB에 넣습니다 (답이 올 때까지 기다리는 방식)
    // 예: POST /api/collect/range?lawdCd=11110&from=202311&to=202610            → 매매와 전월세 둘 다
    //     POST /api/collect/range?lawdCd=11110&from=200601&to=201512&type=sale  → 매매만
    @PostMapping("/api/collect/range")
    public RangeResult collectRange(@RequestParam("lawdCd") String lawdCd,
                                    @RequestParam("from") String from,
                                    @RequestParam("to") String to,
                                    @RequestParam(name = "type", defaultValue = "all") String type) {
        checkRegionCode(lawdCd);
        checkYearMonth(from);
        checkYearMonth(to);
        if (!"all".equals(type) && !"sale".equals(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "type은 all 또는 sale이어야 합니다.");
        }
        return collectRangeService.collectRange(lawdCd, from, to, "sale".equals(type));
    }

    // 지역 표의 모든 구를 받는 큰 작업을 뒤에서 시작합니다. 답은 바로 돌아옵니다
    // 예: POST /api/collect/job/start?saleFrom=200601&rentFrom=202311
    @PostMapping("/api/collect/job/start")
    public JobStatus startJob(@RequestParam(name = "saleFrom", defaultValue = "200601") String saleFrom,
                              @RequestParam(name = "rentFrom", defaultValue = "202311") String rentFrom) {
        checkYearMonth(saleFrom);
        checkYearMonth(rentFrom);
        return collectJobService.start(saleFrom, rentFrom);
    }

    // 큰 작업의 진행 상황을 봅니다
    // 예: /api/collect/job
    @GetMapping("/api/collect/job")
    public JobStatus jobStatus() {
        return collectJobService.status();
    }

    // 큰 작업을 멈춥니다. 지금 받고 있는 달까지만 끝내고 멈춥니다
    // 예: POST /api/collect/job/stop
    @PostMapping("/api/collect/job/stop")
    public JobStatus stopJob() {
        return collectJobService.stop();
    }

    // 지역 코드가 숫자 5자리인지 확인합니다
    private void checkRegionCode(String value) {
        if (value == null || !REGION_CODE.matcher(value).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "지역 코드는 11110처럼 숫자 5자리여야 합니다. 받은 값: " + value);
        }
    }

    // 년월이 202409처럼 숫자 6자리이고, 2006년 1월부터 이번 달 사이인지 확인합니다
    private void checkYearMonth(String value) {
        YearMonth month;
        try {
            month = YearMonth.parse(value, YEAR_MONTH);
        } catch (DateTimeParseException | NullPointerException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "년월은 202409처럼 숫자 6자리여야 합니다. 받은 값: " + value);
        }
        if (month.isBefore(YearMonth.of(2006, 1)) || month.isAfter(YearMonth.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "년월은 2006년 1월부터 이번 달 사이여야 합니다. 받은 값: " + value);
        }
    }
}