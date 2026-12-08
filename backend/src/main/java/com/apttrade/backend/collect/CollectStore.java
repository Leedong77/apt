package com.apttrade.backend.collect;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// 수집한 한 구·한 달 치를 DB에 반영합니다: 삭제 → 저장 → 이력 기록
// 국토교통부 API 호출은 CollectService가 트랜잭션 밖에서 끝내고, 여기는 DB 작업만 합니다.
// 응답을 기다리는 동안 커넥션과 트랜잭션을 잡고 있지 않기 위해서입니다
@Service
public class CollectStore {

    // 한 번의 INSERT에 넣는 행 수. 한 건씩 넣으면 한 달에 수천 번 왕복합니다
    private static final int BATCH_SIZE = 500;

    private final CollectMapper collectMapper;

    public CollectStore(CollectMapper collectMapper) {
        this.collectMapper = collectMapper;
    }

    // 한 트랜잭션이라, 중간에 실패해도 삭제만 되고 저장은 안 된 상태로 남지 않습니다
    // 신고가는 여기서 계산하지 않습니다. 여러 달을 받을 때 매달 재계산하면 느려서,
    // 전부 받은 뒤에 CollectService.refreshNewHigh를 한 번 호출합니다
    @Transactional
    public CollectResult replaceSales(String lawdCd, String dealYmd, List<SaleItem> items) {
        // 이미 받았던 달이면, 지우기 전에 그 달에 거래가 있던 단지를 기억해 둡니다 (아래 [최근 거래 맞추기] 참고)
        Set<Long> touched = new HashSet<>(collectMapper.findSaleComplexIds(lawdCd, dealYmd));
        boolean recollect = !touched.isEmpty();

        // 그 구·그 달의 기존 거래를 삭제합니다. 같은 달을 다시 받아도 중복되지 않습니다
        collectMapper.deleteSales(lawdCd, dealYmd);

        // 같은 단지의 거래가 많아서, 조회한 단지 ID는 캐시해 두고 재사용합니다
        Map<String, Long> complexIds = new HashMap<>();
        List<SaleInsert> rows = new ArrayList<>();
        int skipped = 0;

        for (SaleItem item : items) {
            // 단지명·동 이름이 없으면 단지를 식별할 수 없고, 계약일·금액·면적이 없으면 저장할 수 없어서 건너뜁니다
            if (item.aptNm() == null || item.umdNm() == null
                    || item.dealDate() == null || item.dealAmount() == null || item.excluArea() == null) {
                skipped++;
                continue;
            }
            long complexId = findOrCreateComplex(
                    regionOf(item.sggCd(), lawdCd), item.umdNm(), item.jibun(), item.aptNm(),
                    item.buildYear(), item.aptSeq(), item.roadNm(), complexIds);
            rows.add(new SaleInsert(complexId, item));
        }

        for (int from = 0; from < rows.size(); from += BATCH_SIZE) {
            collectMapper.insertSales(lawdCd, dealYmd, rows.subList(from, Math.min(from + BATCH_SIZE, rows.size())));
        }

        // [최근 거래 맞추기] 달을 다시 받으면 거래 ID가 새로 매겨져서, apt_latest_sale이 지워진 ID를 가리키게 됩니다.
        // 그대로 커밋하면 구 전체 재계산(refreshLatest)이 끝날 때까지 그 단지 가격이 지도에서 빠지므로,
        // 이 달에 거래가 있던 단지와 새로 들어온 단지의 최근 거래를 같은 트랜잭션에서 다시 계산합니다.
        // 처음 받는 달에는 하지 않습니다. 전체 수집 때 매달 반복하면 느리고, 구 단위 재계산이 뒤따릅니다
        if (recollect) {
            rows.forEach(row -> touched.add(row.complexId()));
            for (List<Long> ids : chunks(touched)) {
                collectMapper.deleteLatestSalesOf(ids);
                collectMapper.insertLatestSalesOf(ids);
            }
        }

        collectMapper.saveCollectLog("SALE", lawdCd, dealYmd, rows.size());

        return new CollectResult("SALE", lawdCd, dealYmd, items.size(), rows.size(), skipped);
    }

    // 흐름은 매매와 같습니다
    @Transactional
    public CollectResult replaceRents(String lawdCd, String dealYmd, List<RentItem> items) {
        Set<Long> touched = new HashSet<>(collectMapper.findRentComplexIds(lawdCd, dealYmd));
        boolean recollect = !touched.isEmpty();

        collectMapper.deleteRents(lawdCd, dealYmd);

        Map<String, Long> complexIds = new HashMap<>();
        List<RentInsert> rows = new ArrayList<>();
        int skipped = 0;

        for (RentItem item : items) {
            // 보증금이 비어 있으면 0원 전세로 저장되지 않도록 건너뜁니다
            if (item.aptNm() == null || item.umdNm() == null
                    || item.dealDate() == null || item.excluArea() == null || item.deposit() == null) {
                skipped++;
                continue;
            }
            long complexId = findOrCreateComplex(
                    regionOf(item.sggCd(), lawdCd), item.umdNm(), item.jibun(), item.aptNm(),
                    item.buildYear(), item.aptSeq(), item.roadNm(), complexIds);
            rows.add(new RentInsert(complexId, item));
        }

        for (int from = 0; from < rows.size(); from += BATCH_SIZE) {
            collectMapper.insertRents(lawdCd, dealYmd, rows.subList(from, Math.min(from + BATCH_SIZE, rows.size())));
        }

        if (recollect) {
            rows.forEach(row -> touched.add(row.complexId()));
            for (List<Long> ids : chunks(touched)) {
                collectMapper.deleteLatestRentsOf(ids);
                collectMapper.insertLatestRentsOf(ids);
            }
        }

        collectMapper.saveCollectLog("RENT", lawdCd, dealYmd, rows.size());

        return new CollectResult("RENT", lawdCd, dealYmd, items.size(), rows.size(), skipped);
    }

    // IN 목록이 너무 길어지지 않게 나눕니다
    private List<List<Long>> chunks(Set<Long> ids) {
        List<Long> all = new ArrayList<>(ids);
        List<List<Long>> out = new ArrayList<>();
        for (int from = 0; from < all.size(); from += BATCH_SIZE) {
            out.add(all.subList(from, Math.min(from + BATCH_SIZE, all.size())));
        }
        return out;
    }

    // 응답의 시군구 코드가 비어 있으면 요청한 코드를 씁니다.
    // 비어 있는 한 건 때문에 NOT NULL 위반으로 그 달 전체가 롤백되지 않게 합니다
    private String regionOf(String itemSggCd, String lawdCd) {
        return itemSggCd == null || itemSggCd.isBlank() ? lawdCd : itemSggCd;
    }

    // 단지 ID를 반환합니다. 단지 테이블에 없으면 새로 넣습니다
    // 매매와 전월세가 같이 써서, 매매로 먼저 들어온 단지를 전월세가 그대로 찾아 씁니다
    private long findOrCreateComplex(String sggCd, String umdNm, String rawJibun, String aptNm,
                                     Integer buildYear, String aptSeq, String roadNm,
                                     Map<String, Long> complexIds) {
        // 지번이 비어 있는 거래가 드물게 있어서 빈 문자열로 맞춥니다
        String jibun = rawJibun == null ? "" : rawJibun;

        String key = sggCd + "|" + umdNm + "|" + jibun + "|" + aptNm;
        Long remembered = complexIds.get(key);
        if (remembered != null) {
            return remembered;
        }

        Long id = collectMapper.findComplexId(sggCd, umdNm, jibun, aptNm);
        if (id == null) {
            collectMapper.insertComplex(sggCd, umdNm, jibun, aptNm, buildYear, aptSeq, roadNm);
            id = collectMapper.findComplexId(sggCd, umdNm, jibun, aptNm);
        }

        complexIds.put(key, id);
        return id;
    }
}
