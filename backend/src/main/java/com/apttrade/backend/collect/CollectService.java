package com.apttrade.backend.collect;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// 수집 흐름: 조회 → 삭제 → 저장 → 이력 기록
@Service
public class CollectService {

    // 페이지당 건수. 총 건수가 더 많으면 여러 페이지로 나눠 받습니다
    private static final int PAGE_SIZE = 1000;

    private final MolitApiClient molitApiClient;
    private final MolitXmlParser molitXmlParser;
    private final CollectMapper collectMapper;

    public CollectService(MolitApiClient molitApiClient,
                          MolitXmlParser molitXmlParser,
                          CollectMapper collectMapper) {
        this.molitApiClient = molitApiClient;
        this.molitXmlParser = molitXmlParser;
        this.collectMapper = collectMapper;
    }

    // 한 구의 한 달 치 매매를 수집합니다
    // 한 트랜잭션이라, 중간에 실패해도 삭제만 되고 저장은 안 된 상태로 남지 않습니다
    // 신고가는 여기서 계산하지 않습니다. 여러 달을 받을 때 매달 재계산하면 느려서,
    // 전부 받은 뒤에 refreshNewHigh를 한 번 호출합니다
    @Transactional
    public CollectResult collectSales(String lawdCd, String dealYmd) {
        // 1) 국토교통부 API에서 전체 페이지를 받습니다
        List<SaleItem> items = new ArrayList<>();
        int pageNo = 1;
        while (true) {
            byte[] xml = molitApiClient.fetchSaleXml(lawdCd, dealYmd, pageNo, PAGE_SIZE);
            SalePage page = molitXmlParser.parseSales(xml);
            items.addAll(page.items());

            if (page.items().isEmpty() || items.size() >= page.totalCount()) {
                break;
            }
            pageNo++;
        }

        // 2) 그 구·그 달의 기존 거래를 삭제합니다. 같은 달을 다시 받아도 중복되지 않습니다
        collectMapper.deleteSales(lawdCd, dealYmd);

        // 3) 한 건씩 저장합니다. 같은 단지의 거래가 많아서, 조회한 단지 ID는 캐시해 두고 재사용합니다
        Map<String, Long> complexIds = new HashMap<>();
        int saved = 0;
        int skipped = 0;

        for (SaleItem item : items) {
            // 단지명·동 이름이 없으면 단지를 식별할 수 없고, 계약일·금액·면적이 없으면 저장할 수 없어서 건너뜁니다
            if (item.aptNm() == null || item.umdNm() == null
                    || item.dealDate() == null || item.dealAmount() == null || item.excluArea() == null) {
                skipped++;
                continue;
            }

            long complexId = findOrCreateComplex(
                    item.sggCd(), item.umdNm(), item.jibun(), item.aptNm(),
                    item.buildYear(), item.aptSeq(), item.roadNm(), complexIds);

            collectMapper.insertSale(
                    complexId, lawdCd, dealYmd,
                    item.dealDate(), item.dealAmount(), item.excluArea(),
                    item.floor(), item.aptDong(), item.dealingType(),
                    item.canceled(), item.cancelDate());
            saved++;
        }

        // 4) 수집 이력을 남깁니다
        collectMapper.saveCollectLog("SALE", lawdCd, dealYmd, saved);

        return new CollectResult("SALE", lawdCd, dealYmd, items.size(), saved, skipped);
    }

    // 한 구의 신고가를 처음부터 다시 계산합니다
    // 거래가 추가되거나 해제로 바뀌면 신고가 여부도 달라져서, 초기화하고 다시 표시합니다
    @Transactional
    public void refreshNewHigh(String lawdCd) {
        collectMapper.resetNewHigh(lawdCd);
        collectMapper.markNewHigh(lawdCd);
    }

    public List<String> regionCodes() {
        return collectMapper.findRegionCodes();
    }

    // 한 구의 단지별 최근 거래 테이블을 처음부터 다시 계산합니다 (지도가 이 테이블을 읽습니다)
    // 거래를 지우고 다시 넣으면 최근 거래도 거래 ID도 바뀌므로, 수집 후에는 반드시 다시 계산합니다
    // 삭제와 저장을 한 트랜잭션으로 처리해서, 계산하는 동안에도 지도에는 이전 값이 보입니다
    @Transactional
    public void refreshLatest(String lawdCd) {
        collectMapper.deleteLatestSales(lawdCd);
        collectMapper.insertLatestSales(lawdCd);
        collectMapper.deleteLatestRents(lawdCd);
        collectMapper.insertLatestRents(lawdCd);
    }

    // 한 구의 한 달 치 전월세를 수집합니다. 흐름은 매매와 같습니다
    @Transactional
    public CollectResult collectRents(String lawdCd, String dealYmd) {
        List<RentItem> items = new ArrayList<>();
        int pageNo = 1;
        while (true) {
            byte[] xml = molitApiClient.fetchRentXml(lawdCd, dealYmd, pageNo, PAGE_SIZE);
            RentPage page = molitXmlParser.parseRents(xml);
            items.addAll(page.items());

            if (page.items().isEmpty() || items.size() >= page.totalCount()) {
                break;
            }
            pageNo++;
        }

        collectMapper.deleteRents(lawdCd, dealYmd);

        // 받은 그대로 전부 저장합니다. 필터링은 여기서 하지 않습니다
        Map<String, Long> complexIds = new HashMap<>();
        int saved = 0;
        int skipped = 0;

        for (RentItem item : items) {
            // 매매와 같은 이유로, 단지를 식별할 수 없거나 계약일·면적이 없는 거래는 건너뜁니다
            if (item.aptNm() == null || item.umdNm() == null
                    || item.dealDate() == null || item.excluArea() == null) {
                skipped++;
                continue;
            }

            long complexId = findOrCreateComplex(
                    item.sggCd(), item.umdNm(), item.jibun(), item.aptNm(),
                    item.buildYear(), item.aptSeq(), item.roadNm(), complexIds);

            collectMapper.insertRent(
                    complexId, lawdCd, dealYmd,
                    item.dealDate(), item.deposit(), item.monthlyRent(), item.excluArea(),
                    item.floor(), item.contractType(), item.contractTerm(),
                    item.useRenewalRight(), item.preDeposit(), item.preMonthlyRent());
            saved++;
        }

        collectMapper.saveCollectLog("RENT", lawdCd, dealYmd, saved);

        return new CollectResult("RENT", lawdCd, dealYmd, items.size(), saved, skipped);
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