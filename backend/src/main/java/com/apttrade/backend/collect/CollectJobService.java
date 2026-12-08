package com.apttrade.backend.collect;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.apttrade.backend.geocode.GeocodeResult;
import com.apttrade.backend.geocode.GeocodeService;

import jakarta.annotation.PreDestroy;

// 지역 표에 있는 모든 구를 차례로 수집하는 큰 작업을 "뒤에서" 돌립니다
// 몇 시간이 걸리는 일이라, 시작만 시켜 두고 진행 상황은 따로 물어보는 방식입니다
@Service
public class CollectJobService {

    // "202409" 같은 년월 글자를 읽고 쓰는 형식
    private static final DateTimeFormatter YEAR_MONTH = DateTimeFormatter.ofPattern("yyyyMM");

    // 요청 사이에 쉬는 시간(밀리초)
    private static final long PAUSE_MILLIS = 150;

    // 연속으로 이만큼 실패하면 스스로 멈춥니다. 하루 한도를 넘겼거나 서버에 문제가 생긴 경우입니다
    private static final int MAX_CONSECUTIVE_FAILURES = 5;

    // 보여줄 실패 기록의 최대 개수
    private static final int MAX_FAILURES_KEPT = 30;

    // 최근 이만큼의 달(이번 달 포함)은 이미 받았어도 항상 다시 받습니다
    // 실거래 신고는 계약 후 30일 안에 하면 되고, 해제 신고는 더 늦게 들어오기도 해서
    // 최근 달의 자료는 받은 뒤에도 계속 늘어나거나 바뀝니다
    private static final int ALWAYS_REFRESH_MONTHS = 3;

    private final CollectService collectService;
    private final CollectMapper collectMapper;
    private final GeocodeService geocodeService;

    // 일을 대신 해 줄 일꾼 한 명. 요청에 답하는 일과 별개로 뒤에서 일합니다
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    // ----- 진행 상황. 일꾼이 적고, 상태를 물어보는 쪽이 읽습니다 -----
    // volatile: 한쪽이 바꾼 값을 다른 쪽이 바로 볼 수 있게 합니다
    private volatile boolean running = false;
    private volatile boolean stopRequested = false;
    private volatile String message = "아직 시작하지 않았습니다.";
    private volatile String currentRegion = "";
    private volatile String currentMonth = "";
    private volatile int regionsDone = 0;
    private volatile int regionsTotal = 0;
    private volatile long saleSaved = 0;
    private volatile long rentSaved = 0;
    private volatile int skipped = 0;
    private volatile int failureCount = 0;
    private volatile int consecutiveFailures = 0;
    private final List<String> recentFailures = new CopyOnWriteArrayList<>();

    public CollectJobService(CollectService collectService,
                             CollectMapper collectMapper,
                             GeocodeService geocodeService) {
        this.collectService = collectService;
        this.collectMapper = collectMapper;
        this.geocodeService = geocodeService;
    }

    // 작업을 시작합니다. 이미 돌고 있으면 새로 시작하지 않습니다
    // saleFrom: 매매를 받기 시작할 달 (예: 200601), rentFrom: 전월세를 받기 시작할 달 (예: 202311)
    // synchronized: 동시에 두 번 눌러도 한 번만 시작되게 합니다
    public synchronized JobStatus start(String saleFrom, String rentFrom) {
        if (running) {
            return status();
        }

        YearMonth saleStart = parse(saleFrom);
        YearMonth rentStart = parse(rentFrom);

        // 진행 상황을 처음 상태로 되돌립니다
        running = true;
        stopRequested = false;
        message = "시작했습니다.";
        currentRegion = "";
        currentMonth = "";
        regionsDone = 0;
        regionsTotal = 0;
        saleSaved = 0;
        rentSaved = 0;
        skipped = 0;
        failureCount = 0;
        consecutiveFailures = 0;
        recentFailures.clear();

        // 일꾼에게 일을 넘기고, 끝나기를 기다리지 않고 바로 돌아옵니다
        worker.submit(() -> run(saleStart, rentStart));

        return status();
    }

    // 작업을 멈춰 달라고 부탁합니다. 지금 받고 있는 달까지만 끝내고, 그 구의 신고가와 최근 거래를 계산한 뒤 멈춥니다
    public JobStatus stop() {
        if (running) {
            stopRequested = true;
            message = "멈추는 중입니다. 지금 받고 있는 달까지만 끝냅니다.";
        }
        return status();
    }

    // 지금의 진행 상황을 돌려줍니다
    public JobStatus status() {
        return new JobStatus(running, message, currentRegion, currentMonth,
                regionsDone, regionsTotal, saleSaved, rentSaved,
                skipped, failureCount, List.copyOf(recentFailures));
    }

    // 일꾼이 실제로 하는 일: 모든 구를 차례로 돌면서 받습니다
    private void run(YearMonth saleStart, YearMonth rentStart) {
        try {
            List<String> regions = collectMapper.findRegionCodes();
            regionsTotal = regions.size();
            YearMonth thisMonth = YearMonth.now();

            // 이 달부터는 이미 받았어도 다시 받습니다
            YearMonth refreshFrom = thisMonth.minusMonths(ALWAYS_REFRESH_MONTHS - 1);

            // 매매와 전월세 중 더 이른 달부터 시작합니다
            YearMonth start = saleStart.isBefore(rentStart) ? saleStart : rentStart;

            // 어느 구에서든 새로 받은 게 있었는지. 있으면 마지막에 새 단지들의 좌표를 한 번에 구합니다
            boolean collectedAny = false;

            for (String lawdCd : regions) {
                if (stopRequested) {
                    break;
                }
                currentRegion = lawdCd;
                message = lawdCd + " 수집 중입니다.";

                // 이 구에서 실제로 새로 받은 달의 수. 하나도 없으면 마무리 작업을 건너뜁니다
                int collectedHere = 0;

                for (YearMonth month = start; !month.isAfter(thisMonth); month = month.plusMonths(1)) {
                    if (stopRequested) {
                        break;
                    }
                    String dealYmd = month.format(YEAR_MONTH);
                    currentMonth = dealYmd;
                    boolean refresh = !month.isBefore(refreshFrom);

                    if (!month.isBefore(saleStart) && collectOne("SALE", lawdCd, dealYmd, refresh)) {
                        collectedHere++;
                    }
                    if (!month.isBefore(rentStart) && collectOne("RENT", lawdCd, dealYmd, refresh)) {
                        collectedHere++;
                    }
                }

                // 새로 받은 게 있을 때만 그 구의 신고가와 최근 거래를 다시 계산합니다
                // 중간에 멈추는 경우에도 계산은 하고 멈춥니다
                // 달을 다시 받으면 거래 번호가 바뀌고 신고가 표시도 지워진 채로 들어가서,
                // 계산을 건너뛰면 다음 수집 때까지 그 구의 지도 가격과 신고가가 비어 보입니다
                if (collectedHere > 0) {
                    finishRegion(lawdCd);
                    collectedAny = true;
                }

                if (stopRequested) {
                    break;
                }

                regionsDone = regionsDone + 1;
            }

            // 좌표는 모든 구를 다 돈 뒤에 한 번만 구합니다
            // 구마다 구하면, 좌표를 못 찾은 단지를 구 수(72번)만큼 카카오에 다시 묻게 됩니다
            // 사용자가 멈춘 경우에는 바로 멈추고, 국토부 요청 실패로 멈춘 경우에는 받아 둔 단지의 좌표를 구합니다
            boolean userStopped = stopRequested && consecutiveFailures < MAX_CONSECUTIVE_FAILURES;
            if (collectedAny && !userStopped) {
                geocodeNewComplexes();
            }

            if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
                message = "연속으로 " + MAX_CONSECUTIVE_FAILURES + "번 실패해서 멈췄습니다. "
                        + "하루 요청 한도를 넘겼을 수 있습니다. 내일 다시 시작하면 남은 것만 이어서 받습니다.";
            } else if (stopRequested) {
                message = "요청에 따라 멈췄습니다. 다시 시작하면 남은 것만 이어서 받습니다.";
            } else {
                message = "전부 끝났습니다.";
            }
        } catch (Exception e) {
            message = "예상하지 못한 오류로 멈췄습니다: " + e.getMessage();
        } finally {
            running = false;
        }
    }

    // 한 구를 마무리합니다: 신고가와 단지별 최근 거래를 다시 계산합니다
    // 여기서 오류가 나도 기록만 하고 다음 구로 넘어갑니다. 거래 수집은 이미 끝났기 때문입니다
    private void finishRegion(String lawdCd) {
        message = lawdCd + " 신고가와 최근 거래를 계산하는 중입니다.";

        try {
            collectService.refreshNewHigh(lawdCd);
        } catch (Exception e) {
            addFailure("신고가 계산 " + lawdCd + ": " + e.getMessage());
        }

        try {
            collectService.refreshLatest(lawdCd);
        } catch (Exception e) {
            addFailure("최근 거래 계산 " + lawdCd + ": " + e.getMessage());
        }
    }

    // 좌표가 없는 단지들의 좌표를 구합니다. 실패해도 기록만 하고 작업은 마무리합니다
    private void geocodeNewComplexes() {
        message = "새로 생긴 단지들의 좌표를 구하는 중입니다.";
        try {
            GeocodeResult result = geocodeService.geocodeAll();
            if (!result.failed().isEmpty()) {
                addFailure("좌표 구하기: " + result.total() + "곳 중 " + result.failed().size()
                        + "곳을 못 구했습니다. POST /api/collect/geocode를 다시 실행하면 목록이 나옵니다.");
            }
        } catch (Exception e) {
            addFailure("좌표 구하기: " + e.getMessage());
        }
    }

    // 한 구의 한 달 치를 받습니다. 새로 받았으면 true를 돌려줍니다
    // refresh가 false이고 이미 받아 둔 달이면 건너뜁니다
    private boolean collectOne(String tradeType, String lawdCd, String dealYmd, boolean refresh) {
        // 수집 기록 표에 있으면 이미 받은 달입니다. 최근 달(refresh)은 기록이 있어도 다시 받습니다
        if (!refresh && collectMapper.countCollectLog(tradeType, lawdCd, dealYmd) > 0) {
            skipped = skipped + 1;
            return false;
        }

        try {
            if ("SALE".equals(tradeType)) {
                saleSaved = saleSaved + collectService.collectSales(lawdCd, dealYmd).saved();
            } else {
                rentSaved = rentSaved + collectService.collectRents(lawdCd, dealYmd).saved();
            }
            consecutiveFailures = 0;
            return true;
        } catch (Exception e) {
            failureCount = failureCount + 1;
            consecutiveFailures = consecutiveFailures + 1;
            addFailure(tradeType + " " + lawdCd + " " + dealYmd + ": " + e.getMessage());

            // 연속으로 여러 번 실패하면 스스로 멈춥니다
            if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
                stopRequested = true;
            }
            return false;
        } finally {
            pause();
        }
    }

    // 실패 기록을 남깁니다. 최근 것만 남깁니다
    private void addFailure(String text) {
        recentFailures.add(text);
        if (recentFailures.size() > MAX_FAILURES_KEPT) {
            recentFailures.remove(0);
        }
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

    // 서버가 꺼질 때 일꾼도 같이 정리합니다
    @PreDestroy
    public void shutdown() {
        worker.shutdownNow();
    }
}