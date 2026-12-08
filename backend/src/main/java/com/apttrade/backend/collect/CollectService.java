package com.apttrade.backend.collect;

import java.util.ArrayList;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// 수집 흐름: 국토교통부 API 조회(트랜잭션 밖) → CollectStore가 한 트랜잭션으로 삭제·저장·이력 기록
@Service
public class CollectService {

    private static final Logger log = LoggerFactory.getLogger(CollectService.class);

    // 페이지당 건수. 총 건수가 더 많으면 여러 페이지로 나눠 받습니다
    private static final int PAGE_SIZE = 1000;

    private final MolitApiClient molitApiClient;
    private final MolitXmlParser molitXmlParser;
    private final CollectMapper collectMapper;
    private final CollectStore collectStore;

    public CollectService(MolitApiClient molitApiClient,
                          MolitXmlParser molitXmlParser,
                          CollectMapper collectMapper,
                          CollectStore collectStore) {
        this.molitApiClient = molitApiClient;
        this.molitXmlParser = molitXmlParser;
        this.collectMapper = collectMapper;
        this.collectStore = collectStore;
    }

    // 한 구의 한 달 치 매매를 수집합니다
    // 전체 페이지를 다 받은 뒤에 DB를 바꿉니다. 받다가 실패하면 기존 데이터는 그대로 남습니다
    public CollectResult collectSales(String lawdCd, String dealYmd) {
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

        CollectResult result = collectStore.replaceSales(lawdCd, dealYmd, items);
        log.info("매매 수집 lawdCd={} dealYmd={} 받음={} 저장={} 건너뜀={}",
                lawdCd, dealYmd, items.size(), result.saved(), result.skipped());
        return result;
    }

    // 한 구의 한 달 치 전월세를 수집합니다. 흐름은 매매와 같습니다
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

        CollectResult result = collectStore.replaceRents(lawdCd, dealYmd, items);
        log.info("전월세 수집 lawdCd={} dealYmd={} 받음={} 저장={} 건너뜀={}",
                lawdCd, dealYmd, items.size(), result.saved(), result.skipped());
        return result;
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
    // 삭제와 저장을 한 트랜잭션으로 처리해서, 이 테이블을 다시 계산하는 동안에는 지도에 이전 값이 보입니다
    @Transactional
    public void refreshLatest(String lawdCd) {
        collectMapper.deleteLatestSales(lawdCd);
        collectMapper.insertLatestSales(lawdCd);
        collectMapper.deleteLatestRents(lawdCd);
        collectMapper.insertLatestRents(lawdCd);
    }
}
