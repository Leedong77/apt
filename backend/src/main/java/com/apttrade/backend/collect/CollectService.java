package com.apttrade.backend.collect;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// 수집의 전체 순서를 맡습니다: 받아오기 → 지우기 → 넣기 → 기록하기
@Service
public class CollectService {

    // 한 번에 받을 건수. 이보다 많으면 여러 페이지에 걸쳐 받습니다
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

    // 한 구의 한 달 치 매매 거래를 받아서 DB에 넣습니다
    // @Transactional: 이 안의 DB 작업은 전부 성공하거나 전부 취소됩니다
    // 중간에 오류가 나도 "지우기만 하고 넣지는 못한" 상태로 남지 않습니다
    //
    // 신고가는 여기서 계산하지 않습니다. 여러 달을 받을 때 매달 다시 계산하면 느려지기 때문에,
    // 다 받은 뒤에 refreshNewHigh를 한 번 부르는 방식입니다
    @Transactional
    public CollectResult collectSales(String lawdCd, String dealYmd) {
        // 1) 국토교통부에서 전부 받아옵니다. 건수가 많으면 여러 페이지에 걸쳐 받습니다
        List<SaleItem> items = new ArrayList<>();
        int pageNo = 1;
        while (true) {
            byte[] xml = molitApiClient.fetchSaleXml(lawdCd, dealYmd, pageNo, PAGE_SIZE);
            SalePage page = molitXmlParser.parseSales(xml);
            items.addAll(page.items());

            // 더 받을 게 없으면 멈춥니다
            if (page.items().isEmpty() || items.size() >= page.totalCount()) {
                break;
            }
            pageNo++;
        }

        // 2) 그 구, 그 달의 기존 거래를 지웁니다. 같은 달을 다시 받아도 중복되지 않게 하려는 것입니다
        collectMapper.deleteSales(lawdCd, dealYmd);

        // 3) 거래를 하나씩 넣습니다
        // 같은 단지의 거래가 여러 건이라, 한 번 찾은 단지 번호는 기억해 두고 다시 씁니다
        Map<String, Long> complexIds = new HashMap<>();
        int saved = 0;
        int skipped = 0;

        for (SaleItem item : items) {
            // 단지명이나 동 이름이 없는 거래는 어느 단지인지 알 수 없어서 건너뜁니다
            // 계약일, 금액, 면적이 비어 있거나 읽을 수 없는 거래도 DB에 넣을 수 없어서 건너뜁니다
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

        // 4) 수집 기록을 남깁니다
        collectMapper.saveCollectLog("SALE", lawdCd, dealYmd, saved);

        return new CollectResult("SALE", lawdCd, dealYmd, items.size(), saved, skipped);
    }

    // 한 구의 신고가를 처음부터 다시 계산합니다
    // 거래가 새로 들어오거나 해제로 바뀌면 어느 거래가 신고가인지도 달라지기 때문에, 지우고 다시 매깁니다
    @Transactional
    public void refreshNewHigh(String lawdCd) {
        collectMapper.resetNewHigh(lawdCd);
        collectMapper.markNewHigh(lawdCd);
    }

    // 지역 표에 있는 모든 시군구 코드
    public List<String> regionCodes() {
        return collectMapper.findRegionCodes();
    }

    // 한 구의 "단지별 최근 거래" 표를 처음부터 다시 계산합니다 (지도가 이 표를 읽습니다)
    // 거래가 새로 들어오거나 지우고 다시 넣으면 최근 거래도, 거래 번호도 바뀌기 때문에 받은 뒤에 꼭 다시 계산합니다
    // 지우기와 넣기를 한 묶음으로 처리해서, 계산하는 동안에도 지도에는 예전 값이 그대로 보입니다
    @Transactional
    public void refreshLatest(String lawdCd) {
        collectMapper.deleteLatestSales(lawdCd);
        collectMapper.insertLatestSales(lawdCd);
        collectMapper.deleteLatestRents(lawdCd);
        collectMapper.insertLatestRents(lawdCd);
    }

    // 한 구의 한 달 치 전월세 거래를 받아서 DB에 넣습니다. 순서는 매매와 같습니다
    @Transactional
    public CollectResult collectRents(String lawdCd, String dealYmd) {
        // 1) 국토교통부에서 전부 받아옵니다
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

        // 2) 그 구, 그 달의 기존 거래를 지웁니다
        collectMapper.deleteRents(lawdCd, dealYmd);

        // 3) 거래를 하나씩 넣습니다. 받은 그대로 전부 넣고, 걸러내는 일은 여기서 하지 않습니다
        Map<String, Long> complexIds = new HashMap<>();
        int saved = 0;
        int skipped = 0;

        for (RentItem item : items) {
            // 매매와 같은 이유로, 단지를 알 수 없거나 계약일·면적이 없는 거래는 건너뜁니다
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

        // 4) 수집 기록을 남깁니다
        collectMapper.saveCollectLog("RENT", lawdCd, dealYmd, saved);

        return new CollectResult("RENT", lawdCd, dealYmd, items.size(), saved, skipped);
    }

    // 거래가 속한 단지의 번호를 돌려줍니다. 단지 표에 없으면 새로 넣고 그 번호를 돌려줍니다
    // 매매와 전월세가 같이 씁니다. 그래서 매매로 먼저 들어온 단지를 전월세가 그대로 찾아 씁니다
    private long findOrCreateComplex(String sggCd, String umdNm, String rawJibun, String aptNm,
                                     Integer buildYear, String aptSeq, String roadNm,
                                     Map<String, Long> complexIds) {
        // 지번이 비어 있는 거래가 드물게 있어서, 그때는 빈 글자로 맞춥니다
        String jibun = rawJibun == null ? "" : rawJibun;

        // 이번 수집에서 이미 찾은 단지면 기억해 둔 번호를 씁니다
        String key = sggCd + "|" + umdNm + "|" + jibun + "|" + aptNm;
        Long remembered = complexIds.get(key);
        if (remembered != null) {
            return remembered;
        }

        // 단지 표에서 찾아보고, 없으면 새로 넣은 뒤 다시 찾습니다
        Long id = collectMapper.findComplexId(sggCd, umdNm, jibun, aptNm);
        if (id == null) {
            collectMapper.insertComplex(sggCd, umdNm, jibun, aptNm, buildYear, aptSeq, roadNm);
            id = collectMapper.findComplexId(sggCd, umdNm, jibun, aptNm);
        }

        complexIds.put(key, id);
        return id;
    }
}