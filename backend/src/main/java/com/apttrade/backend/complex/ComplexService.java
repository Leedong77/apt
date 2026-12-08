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
import com.apttrade.backend.common.SearchKeyword;

@Service
public class ComplexService {

    // 한 번에 반환할 단지 수 상한. 지도에 마커가 너무 많이 찍히지 않게 합니다
    private static final int MAX_COMPLEXES = 300;

    private static final int MAX_SEARCH = 20;

    // 검색어 토큰 수 상한. 지나치게 긴 검색어로 SQL이 길어지는 것을 막습니다
    private static final int MAX_TOKENS = 5;

    // 시군구 코드 5자리 (예: 11110)
    private static final Pattern REGION_CODE = Pattern.compile("\\d{5}");

    private final ComplexMapper complexMapper;

    public ComplexService(ComplexMapper complexMapper) {
        this.complexMapper = complexMapper;
    }

    public ComplexDetail findDetail(long complexId) {
        ComplexInfo complex = complexMapper.findById(complexId);

        if (complex == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "단지를 찾을 수 없습니다.");
        }

        return new ComplexDetail(
                complex,
                complexMapper.findSales(complexId),
                complexMapper.findRents(complexId));
    }

    public List<ComplexSummary> findSummariesInBounds(double swLat, double swLng, double neLat, double neLng) {
        return summarize(complexMapper.findInBounds(swLat, swLng, neLat, neLng, MAX_COMPLEXES));
    }

    // 관심 단지 화면용. 한 번에 MAX_COMPLEXES곳까지만 받아서, ID 수천 개를 넣어 서버를 점유하는 요청을 막습니다
    public List<ComplexSummary> findSummariesByIds(List<Long> ids) {
        // 중복 ID와 빈 값(ids=1,,2)은 제거합니다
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

    // 시연용 파일을 만들 때 씁니다
    public List<ComplexSummary> findSummariesBySggCd(String sggCd) {
        if (!REGION_CODE.matcher(sggCd).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "지역 코드는 11110처럼 숫자 5자리여야 합니다. 받은 값: " + sggCd);
        }
        return summarize(complexMapper.findBySggCd(sggCd));
    }

    // 지도를 못 불러왔을 때 씁니다
    public List<ComplexSummary> findAnySummaries() {
        return summarize(complexMapper.findAny(MAX_COMPLEXES));
    }

    // 단지명에 지역 이름을 섞어 검색해도 찾습니다 (예: "오포 대성", "분당 자이")
    public List<ComplexInfo> search(String keyword) {
        String word = keyword.trim();
        // 입력 중에도 호출되는 검색이라, 너무 짧으면 오류 대신 빈 목록을 돌려줍니다
        if (word.isEmpty() || SearchKeyword.tooShort(word.replaceAll("\\s+", ""))) {
            return List.of();
        }

        // 공백으로 나눈 토큰. 모든 토큰을 포함하는 단지를 찾습니다
        List<String> tokens = new ArrayList<>();
        for (String token : word.split("\\s+")) {
            if (!token.isEmpty() && tokens.size() < MAX_TOKENS) {
                tokens.add(SearchKeyword.escapeLike(token));
            }
        }

        // 공백을 뺀 검색어. 정렬 순위에 씁니다 ("대성 유니드" → "대성유니드")
        String compact = SearchKeyword.escapeLike(word.replaceAll("\\s+", ""));

        return complexMapper.searchByName(tokens, compact, MAX_SEARCH);
    }

    public List<RegionInfo> findRegions() {
        return complexMapper.findRegions();
    }

    public DataInfo findDataInfo() {
        LocalDate saleDate = complexMapper.findLatestSaleDate();
        LocalDate rentDate = complexMapper.findLatestRentDate();

        // 매매와 전월세 중 더 늦은 계약일. 한쪽이 null이면 다른 쪽을 씁니다
        LocalDate latest = saleDate;
        if (latest == null || (rentDate != null && rentDate.isAfter(latest))) {
            latest = rentDate;
        }

        return new DataInfo(latest, false);
    }

    // 단지별로 최근 매매·전세·월세와 전세가율을 붙입니다
    private List<ComplexSummary> summarize(List<ComplexInfo> complexes) {
        if (complexes.isEmpty()) {
            return List.of();
        }

        List<Long> ids = new ArrayList<>();
        for (ComplexInfo complex : complexes) {
            ids.add(complex.id());
        }

        // 단지마다 조회하지 않고(N+1 방지), 전체 단지의 최근 거래를 SQL 세 번으로 가져옵니다

        // 단지 ID → 평형별 최근 매매
        Map<Long, List<SaleRow>> salesByComplex = new HashMap<>();
        for (SaleRow sale : complexMapper.findLatestSalesByGroup(ids)) {
            salesByComplex.computeIfAbsent(sale.complexId(), key -> new ArrayList<>()).add(sale);
        }

        Map<Long, RentRow> jeonseByComplex = new HashMap<>();
        for (RentRow rent : complexMapper.findLatestJeonse(ids)) {
            jeonseByComplex.put(rent.complexId(), rent);
        }

        Map<Long, RentRow> monthlyByComplex = new HashMap<>();
        for (RentRow rent : complexMapper.findLatestMonthly(ids)) {
            monthlyByComplex.put(rent.complexId(), rent);
        }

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

    // 평형별 최근 매매 중 가장 최근 한 건. 없으면 null
    private SaleRow latestOf(List<SaleRow> sales) {
        SaleRow latest = null;
        for (SaleRow sale : sales) {
            if (latest == null || sale.dealDate().isAfter(latest.dealDate())) {
                latest = sale;
            }
        }
        return latest;
    }

    // 전세가율 = 최근 전세 보증금 ÷ 같은 평형의 최근 매매가 × 100
    // 전세가 없거나 같은 평형의 매매가 없으면 null을 반환합니다
    private JeonseRatio jeonseRatio(List<SaleRow> sales, RentRow jeonse) {
        if (jeonse == null) {
            return null;
        }

        // 평형 그룹: 전용면적의 소수점 이하를 버린 값 (84.83 → 84). 프론트엔드와 같은 기준입니다
        int group = jeonse.excluArea().intValue();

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