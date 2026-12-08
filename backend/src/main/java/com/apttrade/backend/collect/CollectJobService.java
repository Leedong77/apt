package com.apttrade.backend.collect;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.apttrade.backend.geocode.GeocodeResult;
import com.apttrade.backend.geocode.GeocodeService;

import jakarta.annotation.PreDestroy;

// 지역 테이블의 모든 구를 차례로 수집하는 작업을 백그라운드로 실행합니다
// 몇 시간이 걸려서, 시작만 시키고 진행 상황은 따로 조회합니다
@Service
public class CollectJobService {

    private static final Logger log = LoggerFactory.getLogger(CollectJobService.class);

    private static final DateTimeFormatter YEAR_MONTH = DateTimeFormatter.ofPattern("yyyyMM");

    private static final long PAUSE_MILLIS = 150;

    // 연속 실패가 이 횟수에 이르면 중단합니다. 일일 호출 한도 초과나 서버 장애로 봅니다
    private static final int MAX_CONSECUTIVE_FAILURES = 5;

    private static final int MAX_FAILURES_KEPT = 30;

    // 최근 3개월(이번 달 포함)은 수집 이력이 있어도 항상 다시 받습니다
    // 실거래 신고 기한이 계약 후 30일이고 해제 신고는 더 늦게 들어오기도 해서,
    // 최근 달의 데이터는 수집한 뒤에도 계속 늘거나 바뀝니다
    private static final int ALWAYS_REFRESH_MONTHS = 3;

    private final CollectService collectService;
    private final CollectMapper collectMapper;
    private final GeocodeService geocodeService;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    // 진행 상황. 워커 스레드가 쓰고 상태 조회 요청 스레드가 읽습니다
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

    // 이미 실행 중이면 새로 시작하지 않고 현재 상태를 반환합니다
    // saleFrom: 매매 수집 시작 월 (예: 200601), rentFrom: 전월세 수집 시작 월 (예: 202311)
    public synchronized JobStatus start(String saleFrom, String rentFrom) {
        if (running) {
            return status();
        }

        YearMonth saleStart = parse(saleFrom);
        YearMonth rentStart = parse(rentFrom);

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

        log.info("수집 작업 시작 saleFrom={} rentFrom={}", saleFrom, rentFrom);
        worker.submit(() -> run(saleStart, rentStart));

        return status();
    }

    // 수집 중인 달까지만 끝내고, 그 구의 신고가와 최근 거래를 계산한 뒤 멈춥니다
    public JobStatus stop() {
        if (running) {
            stopRequested = true;
            message = "멈추는 중입니다. 지금 받고 있는 달까지만 끝냅니다.";
        }
        return status();
    }

    public JobStatus status() {
        return new JobStatus(running, message, currentRegion, currentMonth,
                regionsDone, regionsTotal, saleSaved, rentSaved,
                skipped, failureCount, List.copyOf(recentFailures));
    }

    private void run(YearMonth saleStart, YearMonth rentStart) {
        try {
            List<String> regions = collectMapper.findRegionCodes();
            regionsTotal = regions.size();
            YearMonth thisMonth = YearMonth.now();

            YearMonth refreshFrom = thisMonth.minusMonths(ALWAYS_REFRESH_MONTHS - 1);

            YearMonth start = saleStart.isBefore(rentStart) ? saleStart : rentStart;

            // 새로 수집한 구가 하나라도 있으면 마지막에 신규 단지의 좌표를 한 번에 구합니다
            boolean collectedAny = false;

            for (String lawdCd : regions) {
                if (stopRequested) {
                    break;
                }
                currentRegion = lawdCd;
                message = lawdCd + " 수집 중입니다.";

                // 이 구에서 새로 수집한 달 수. 0이면 마무리 계산을 건너뜁니다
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

                // 새로 수집한 달이 있을 때만 그 구의 신고가와 최근 거래를 다시 계산합니다. 중단 요청이 와도 계산은 마칩니다
                // 달을 다시 받으면 거래 ID가 바뀌고 신고가 표시도 초기화된 채 들어가서,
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

            // 좌표 변환은 모든 구를 돈 뒤에 한 번만 합니다
            // 구마다 하면 좌표를 못 찾은 단지를 구 수(72번)만큼 카카오에 다시 조회하게 됩니다
            // 사용자가 중단한 경우에는 생략하고, 국토부 요청 실패로 중단된 경우에는 수집해 둔 단지의 좌표를 구합니다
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
            log.error("수집 작업이 예상하지 못한 오류로 중단됨", e);
            message = "예상하지 못한 오류로 멈췄습니다: " + e.getMessage();
        } finally {
            running = false;
            log.info("수집 작업 종료: {} (매매 {}건, 전월세 {}건, 건너뜀 {}회, 실패 {}회)",
                    message, saleSaved, rentSaved, skipped, failureCount);
        }
    }

    // 구 단위 마무리: 신고가와 단지별 최근 거래를 다시 계산합니다
    // 실패해도 기록만 하고 다음 구로 넘어갑니다. 거래 수집은 이미 끝났기 때문입니다
    private void finishRegion(String lawdCd) {
        message = lawdCd + " 신고가와 최근 거래를 계산하는 중입니다.";

        try {
            collectService.refreshNewHigh(lawdCd);
        } catch (Exception e) {
            log.warn("신고가 계산 실패 lawdCd={}", lawdCd, e);
            addFailure("신고가 계산 " + lawdCd + ": " + e.getMessage());
        }

        try {
            collectService.refreshLatest(lawdCd);
        } catch (Exception e) {
            log.warn("최근 거래 계산 실패 lawdCd={}", lawdCd, e);
            addFailure("최근 거래 계산 " + lawdCd + ": " + e.getMessage());
        }
    }

    // 좌표가 없는 단지의 좌표를 구합니다. 실패해도 기록만 하고 작업은 마무리합니다
    private void geocodeNewComplexes() {
        message = "새로 생긴 단지들의 좌표를 구하는 중입니다.";
        try {
            GeocodeResult result = geocodeService.geocodeAll();
            if (!result.failed().isEmpty()) {
                addFailure("좌표 구하기: " + result.total() + "곳 중 " + result.failed().size()
                        + "곳을 못 구했습니다. POST /api/collect/geocode를 다시 실행하면 목록이 나옵니다.");
            }
        } catch (Exception e) {
            log.warn("좌표 구하기 실패", e);
            addFailure("좌표 구하기: " + e.getMessage());
        }
    }

    // 한 구의 한 달 치를 수집합니다. 새로 수집했으면 true를 반환합니다
    private boolean collectOne(String tradeType, String lawdCd, String dealYmd, boolean refresh) {
        // collect_log에 이력이 있으면 이미 수집한 달이라 건너뜁니다. 최근 달(refresh)은 이력이 있어도 다시 받습니다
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
            log.warn("수집 실패 type={} lawdCd={} dealYmd={} 연속실패={}", tradeType, lawdCd, dealYmd, consecutiveFailures, e);
            addFailure(tradeType + " " + lawdCd + " " + dealYmd + ": " + e.getMessage());

            if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
                stopRequested = true;
            }
            return false;
        } finally {
            pause();
        }
    }

    // 최근 MAX_FAILURES_KEPT건만 유지합니다
    private void addFailure(String text) {
        recentFailures.add(text);
        if (recentFailures.size() > MAX_FAILURES_KEPT) {
            recentFailures.remove(0);
        }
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
            // 서버가 종료되는 중입니다. 쉬지 못한 채 다음 요청을 계속 보내지 않도록 작업도 멈춥니다
            stopRequested = true;
            Thread.currentThread().interrupt();
        }
    }

    @PreDestroy
    public void shutdown() {
        worker.shutdownNow();
    }
}