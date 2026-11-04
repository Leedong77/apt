package com.apttrade.backend.complex;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.apttrade.backend.trade.RentRow;
import com.apttrade.backend.trade.SaleRow;

// 단지와 관련된 요청을 처리합니다
@Service
public class ComplexService {

    // 한 번에 돌려줄 단지의 최대 수. 지도에 너무 많이 찍히지 않게 막습니다
    private static final int MAX_COMPLEXES = 300;

    // 검색 결과로 보여줄 단지의 최대 수
    private static final int MAX_SEARCH = 20;

    // 검색어를 띄어쓰기로 나눴을 때 쓸 조각의 최대 수. 터무니없이 긴 검색어로 SQL이 길어지는 걸 막습니다
    private static final int MAX_TOKENS = 5;

    // 지역 코드는 숫자 5자리 (예: 11110)
    private static final Pattern REGION_CODE = Pattern.compile("\\d{5}");

    private final ComplexMapper complexMapper;

    public ComplexService(ComplexMapper complexMapper) {
        this.complexMapper = complexMapper;
    }

    // 단지 하나의 정보와 모든 거래를 돌려줍니다
    public ComplexDetail findDetail(long complexId) {
        ComplexInfo complex = complexMapper.findById(complexId);

        // 그런 번호의 단지가 없으면 "찾을 수 없다"(404)고 답합니다
        if (complex == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "단지를 찾을 수 없습니다.");
        }

        return new ComplexDetail(
                complex,
                complexMapper.findSales(complexId),
                complexMapper.findRents(complexId));
    }

    // 지도 범위 안에 있는 단지들의 요약을 돌려줍니다
    public List<ComplexSummary> findSummariesInBounds(double swLat, double swLng, double neLat, double neLng) {
        return summarize(complexMapper.findInBounds(swLat, swLng, neLat, neLng, MAX_COMPLEXES));
    }

    // 번호로 고른 단지들의 요약을 돌려줍니다 (관심 단지 화면)
    // 한 번에 고를 수 있는 단지는 MAX_COMPLEXES곳까지입니다. 주소에 번호를 수천 개 넣어 서버를 붙잡는 일을 막습니다
    public List<ComplexSummary> findSummariesByIds(List<Long> ids) {
        // 같은 번호가 여러 번 들어와도 한 번만 찾습니다. 비어 있는 칸(ids=1,,2)은 뺍니다
        List<Long> uniqueIds = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (uniqueIds.isEmpty()) {
            return List.of();
        }
        if (uniqueIds.size() > MAX_COMPLEXES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "단지는 한 번에 " + MAX_COMPLEXES + "곳까지만 고를 수 있습니다.");
        }
        return summarize(complexMapper.findByIds(uniqueIds));
    }

    // 한 구의 모든 단지의 요약을 돌려줍니다 (시연용 파일을 만들 때)
    public List<ComplexSummary> findSummariesBySggCd(String sggCd) {
        if (!REGION_CODE.matcher(sggCd).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "지역 코드는 11110처럼 숫자 5자리여야 합니다. 받은 값: " + sggCd);
        }
        return summarize(complexMapper.findBySggCd(sggCd));
    }

    // 범위 제한 없이 단지들의 요약을 돌려줍니다 (지도를 못 불러왔을 때)
    public List<ComplexSummary> findAnySummaries() {
        return summarize(complexMapper.findAny(MAX_COMPLEXES));
    }

    // 단지를 찾습니다. 단지명뿐 아니라 지역 이름을 섞어 쳐도 찾습니다 (예: "오포 대성", "분당 자이")
    public List<ComplexInfo> search(String keyword) {
        String word = keyword.trim();
        if (word.isEmpty()) {
            return List.of();
        }

        // 띄어쓰기로 나눈 조각들. 조각이 전부 들어 있는 단지를 찾습니다
        List<String> tokens = new ArrayList<>();
        for (String token : word.split("\\s+")) {
            if (!token.isEmpty() && tokens.size() < MAX_TOKENS) {
                tokens.add(token);
            }
        }

        // 띄어쓰기를 뺀 검색어. 결과의 순서를 정할 때 씁니다 ("대성 유니드" → "대성유니드")
        String compact = word.replaceAll("\\s+", "");

        return complexMapper.searchByName(tokens, compact, MAX_SEARCH);
    }

    // 단지가 있는 지역 목록을 돌려줍니다 (지도 화면의 "지역으로 이동")
    public List<RegionInfo> findRegions() {
        return complexMapper.findRegions();
    }

    // 데이터가 언제까지 반영됐는지 돌려줍니다
    public DataInfo findDataInfo() {
        LocalDate saleDate = complexMapper.findLatestSaleDate();
        LocalDate rentDate = complexMapper.findLatestRentDate();

        // 둘 중 더 늦은 날짜를 고릅니다. 한쪽이 비어 있으면 다른 쪽을 씁니다
        LocalDate latest = saleDate;
        if (latest == null || (rentDate != null && rentDate.isAfter(latest))) {
            latest = rentDate;
        }

        return new DataInfo(latest, false);
    }

    // 단지 목록을 받아서, 단지마다 최근 매매·전세·월세와 전세가율을 붙여 돌려줍니다
    private List<ComplexSummary> summarize(List<ComplexInfo> complexes) {
        if (complexes.isEmpty()) {
            return List.of();
        }

        // 단지 번호만 모읍니다
        List<Long> ids = new ArrayList<>();
        for (ComplexInfo complex : complexes) {
            ids.add(complex.id());
        }

        // 단지마다 따로 물어보지 않고, 모든 단지의 최근 거래를 세 번의 SQL로 한꺼번에 가져옵니다

        // 단지 번호 → 그 단지의 평형별 최근 매매들
        Map<Long, List<SaleRow>> salesByComplex = new HashMap<>();
        for (SaleRow sale : complexMapper.findLatestSalesByGroup(ids)) {
            salesByComplex.computeIfAbsent(sale.complexId(), key -> new ArrayList<>()).add(sale);
        }

        // 단지 번호 → 그 단지의 최근 전세
        Map<Long, RentRow> jeonseByComplex = new HashMap<>();
        for (RentRow rent : complexMapper.findLatestJeonse(ids)) {
            jeonseByComplex.put(rent.complexId(), rent);
        }

        // 단지 번호 → 그 단지의 최근 월세
        Map<Long, RentRow> monthlyByComplex = new HashMap<>();
        for (RentRow rent : complexMapper.findLatestMonthly(ids)) {
            monthlyByComplex.put(rent.complexId(), rent);
        }

        // 단지마다 요약을 조립합니다
        List<ComplexSummary> summaries = new ArrayList<>();
        for (ComplexInfo complex : complexes) {
            List<SaleRow> sales = salesByComplex.getOrDefault(complex.id(), List.of());
            RentRow lastJeonse = jeonseByComplex.get(complex.id());

            summaries.add(new ComplexSummary(
                    complex,
                    latestOf(sales),
                    lastJeonse,
                    monthlyByComplex.get(complex.id()),
                    jeonseRatio(sales, lastJeonse)));
        }
        return summaries;
    }

    // 평형별 최근 매매들 중에서 가장 최근 한 건을 고릅니다. 없으면 null
    private SaleRow latestOf(List<SaleRow> sales) {
        SaleRow latest = null;
        for (SaleRow sale : sales) {
            if (latest == null || sale.dealDate().isAfter(latest.dealDate())) {
                latest = sale;
            }
        }
        return latest;
    }

    // 전세가율을 계산합니다: 최근 전세 보증금 ÷ 같은 평형의 최근 매매가 × 100
    // 전세가 없거나, 같은 평형의 매매가 없으면 null을 돌려줍니다
    private JeonseRatio jeonseRatio(List<SaleRow> sales, RentRow jeonse) {
        if (jeonse == null) {
            return null;
        }

        // 평형 묶음: 전용면적의 소수점 아래를 버린 값 (84.83 → 84). 화면과 같은 기준입니다
        int group = jeonse.excluArea().intValue();

        // 같은 평형 묶음의 최근 매매를 찾습니다
        SaleRow sale = null;
        for (SaleRow candidate : sales) {
            if (candidate.excluArea().intValue() == group) {
                sale = candidate;
                break;
            }
        }
        if (sale == null) {
            return null;
        }

        double ratio = jeonse.deposit() * 100.0 / sale.dealAmount();
        long gapDays = Math.abs(ChronoUnit.DAYS.between(sale.dealDate(), jeonse.dealDate()));

        return new JeonseRatio(
                String.format("%.1f", ratio),
                group,
                jeonse.deposit(),
                sale.dealAmount(),
                jeonse.dealDate(),
                sale.dealDate(),
                gapDays);
    }
}