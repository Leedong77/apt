package com.apttrade.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;
import org.testcontainers.utility.MountableFile;

import com.apttrade.backend.collect.CollectResult;
import com.apttrade.backend.collect.CollectService;
import com.apttrade.backend.collect.CollectStore;
import com.apttrade.backend.collect.MolitApiClient;
import com.apttrade.backend.collect.RentItem;
import com.apttrade.backend.collect.SaleItem;
import com.apttrade.backend.common.SearchKeyword;
import com.apttrade.backend.favorite.FavoriteMapper;
import com.apttrade.backend.trade.SaleRow;
import com.apttrade.backend.trade.TradeMapper;

// MyBatis SQL을 실제 MySQL 8.4에서 검증합니다 (윈도 함수, 배치 INSERT, 정렬·페이징, LIKE 이스케이프)
// 저장소의 schema.sql로 테이블을 만들기 때문에, 스키마와 SQL이 어긋나면 여기서 드러납니다
// Docker가 없는 환경에서는 이 클래스만 건너뜁니다
@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class SqlIntegrationTest {

    private static final String SGG = "11110";      // 서울 종로구 (schema.sql의 region에 있음)
    private static final String MONTH = "202501";

    @Container
    @ServiceConnection
    static MySQLContainer mysql = new MySQLContainer("mysql:8.4")
            .withDatabaseName("apt_trade")
            .withCopyFileToContainer(MountableFile.forHostPath("../schema.sql"),
                    "/docker-entrypoint-initdb.d/schema.sql");

    @Autowired
    private CollectStore collectStore;

    @Autowired
    private CollectService collectService;

    @Autowired
    private TradeMapper tradeMapper;

    @Autowired
    private FavoriteMapper favoriteMapper;

    @Autowired
    private JdbcTemplate jdbc;

    // 국토교통부 API는 호출하지 않습니다
    @MockitoBean
    private MolitApiClient molitApiClient;

    @BeforeEach
    void 테이블을_비운다() {
        for (String table : List.of("apt_latest_sale", "apt_latest_rent", "apt_sale", "apt_rent",
                "favorite", "member", "apt_complex", "collect_log")) {
            jdbc.update("DELETE FROM " + table);
        }
    }

    private SaleItem sale(String aptNm, String date, int amount, String area, boolean canceled) {
        return new SaleItem(SGG, "사직동", "1", aptNm, 2000, null, null,
                LocalDate.parse(date), amount, new BigDecimal(area), 5, null, "중개거래", canceled, null);
    }

    private RentItem rent(String aptNm, String date, Integer deposit, int monthlyRent) {
        return new RentItem(SGG, "사직동", "1", aptNm, 2000, null, null,
                LocalDate.parse(date), deposit, monthlyRent, new BigDecimal("84.5"), 5, "신규", null, false, null, null);
    }

    private int count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Integer.class, args);
    }

    // ----- 저장 -----

    @Test
    void 배치_크기를_넘는_건수도_전부_저장하고_단지는_한_번만_만든다() {
        List<SaleItem> items = new ArrayList<>();
        for (int i = 0; i < 1201; i++) {
            items.add(sale("단지" + (i % 3), "2025-01-15", 50000 + i, "84.5", false));
        }

        CollectResult result = collectStore.replaceSales(SGG, MONTH, items);

        assertThat(result.saved()).isEqualTo(1201);
        assertThat(count("SELECT COUNT(*) FROM apt_sale")).isEqualTo(1201);
        assertThat(count("SELECT COUNT(*) FROM apt_complex")).isEqualTo(3);
        assertThat(count("SELECT row_count FROM collect_log WHERE trade_type='SALE' AND sgg_cd=? AND deal_ym=?", SGG, MONTH))
                .isEqualTo(1201);
    }

    @Test
    void 같은_달을_다시_받으면_그_달만_교체한다() {
        collectStore.replaceSales(SGG, "202412", List.of(sale("가", "2024-12-10", 90000, "84.5", false)));
        collectStore.replaceSales(SGG, MONTH, List.of(
                sale("가", "2025-01-10", 100000, "84.5", false),
                sale("가", "2025-01-20", 101000, "84.5", false)));

        collectStore.replaceSales(SGG, MONTH, List.of(sale("가", "2025-01-10", 100000, "84.5", true)));

        assertThat(count("SELECT COUNT(*) FROM apt_sale WHERE deal_ym = ?", MONTH)).isEqualTo(1);
        assertThat(count("SELECT COUNT(*) FROM apt_sale WHERE deal_ym = '202412'")).isEqualTo(1);
        assertThat(count("SELECT canceled FROM apt_sale WHERE deal_ym = ?", MONTH)).isEqualTo(1);
        assertThat(count("SELECT COUNT(*) FROM apt_complex")).isEqualTo(1);
    }

    @Test
    void 저장할_수_없는_거래만_건너뛰고_시군구_코드가_비면_요청한_코드를_쓴다() {
        SaleItem noAmount = new SaleItem(SGG, "사직동", "1", "가", 2000, null, null,
                LocalDate.parse("2025-01-10"), null, new BigDecimal("84.5"), 5, null, null, false, null);
        SaleItem noName = new SaleItem(SGG, "사직동", "1", null, 2000, null, null,
                LocalDate.parse("2025-01-10"), 100000, new BigDecimal("84.5"), 5, null, null, false, null);
        SaleItem noRegion = new SaleItem(null, "사직동", "2", "나", 2000, null, null,
                LocalDate.parse("2025-01-11"), 100000, new BigDecimal("84.5"), 5, null, null, false, null);

        CollectResult result = collectStore.replaceSales(SGG, MONTH, List.of(noAmount, noName, noRegion));

        assertThat(result.saved()).isEqualTo(1);
        assertThat(result.skipped()).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT sgg_cd FROM apt_complex WHERE apt_nm = '나'", String.class)).isEqualTo(SGG);
    }

    @Test
    void 전월세는_보증금이_비면_건너뛰고_전세와_월세를_구분해_최근_거래를_고른다() {
        CollectResult result = collectStore.replaceRents(SGG, MONTH, List.of(
                rent("가", "2025-01-05", 50000, 0),
                rent("가", "2025-01-20", 52000, 0),
                rent("가", "2025-01-10", 10000, 150),
                rent("가", "2025-01-12", null, 0)));

        assertThat(result.saved()).isEqualTo(3);
        assertThat(result.skipped()).isEqualTo(1);

        collectService.refreshLatest(SGG);

        assertThat(count("SELECT r.deposit FROM apt_latest_rent l JOIN apt_rent r ON r.id = l.rent_id WHERE l.rent_kind = 'J'"))
                .isEqualTo(52000);
        assertThat(count("SELECT r.monthly_rent FROM apt_latest_rent l JOIN apt_rent r ON r.id = l.rent_id WHERE l.rent_kind = 'M'"))
                .isEqualTo(150);
    }

    @Test
    void API_조회가_실패하면_기존_거래를_지우지_않는다() {
        collectStore.replaceSales(SGG, MONTH, List.of(sale("가", "2025-01-10", 100000, "84.5", false)));
        when(molitApiClient.fetchSaleXml(anyString(), anyString(), anyInt(), anyInt()))
                .thenThrow(new IllegalStateException("일일 호출 한도 초과"));

        assertThatThrownBy(() -> collectService.collectSales(SGG, MONTH)).isInstanceOf(IllegalStateException.class);

        assertThat(count("SELECT COUNT(*) FROM apt_sale WHERE deal_ym = ?", MONTH)).isEqualTo(1);
    }

    // ----- 신고가, 최근 거래 -----

    @Test
    void 신고가는_같은_단지_같은_평형의_이전_최고가를_넘은_거래에만_표시한다() {
        collectStore.replaceSales(SGG, MONTH, List.of(
                sale("가", "2025-01-01", 100000, "84.50", false),   // 첫 거래: 비교 대상이 없어 표시 안 함
                sale("가", "2025-01-02", 90000, "84.90", false),    // 이전 최고가보다 낮음
                sale("가", "2025-01-03", 110000, "84.10", false),   // 신고가
                sale("가", "2025-01-04", 120000, "84.50", true),    // 해제 거래: 표시하지 않고 비교에서도 제외
                sale("가", "2025-01-05", 115000, "84.50", false),   // 해제된 12억을 빼면 신고가
                sale("가", "2025-01-06", 115000, "84.50", false),   // 같은 금액은 신고가가 아님
                sale("가", "2025-01-07", 60000, "59.90", false),    // 다른 평형의 첫 거래
                sale("나", "2025-01-08", 200000, "84.50", false))); // 다른 단지의 첫 거래

        collectService.refreshNewHigh(SGG);

        List<String> newHighDates = jdbc.queryForList(
                "SELECT DATE_FORMAT(deal_date, '%Y-%m-%d') FROM apt_sale WHERE new_high = 1 ORDER BY deal_date", String.class);
        assertThat(newHighDates).containsExactly("2025-01-03", "2025-01-05");

        // 다시 계산해도 결과가 같다 (초기화 후 재계산)
        collectService.refreshNewHigh(SGG);
        assertThat(count("SELECT COUNT(*) FROM apt_sale WHERE new_high = 1")).isEqualTo(2);
    }

    @Test
    void 최근_거래_테이블은_단지와_평형마다_해제되지_않은_가장_최근_거래_하나를_가리킨다() {
        collectStore.replaceSales(SGG, MONTH, List.of(
                sale("가", "2025-01-01", 100000, "84.50", false),
                sale("가", "2025-01-10", 105000, "84.90", false),
                sale("가", "2025-01-20", 130000, "84.50", true),    // 가장 최근이지만 해제됨
                sale("가", "2025-01-05", 60000, "59.90", false)));

        collectService.refreshLatest(SGG);
        collectService.refreshLatest(SGG);   // 두 번 실행해도 중복 없이 같은 결과

        assertThat(count("SELECT COUNT(*) FROM apt_latest_sale")).isEqualTo(2);
        assertThat(count("SELECT s.deal_amount FROM apt_latest_sale l JOIN apt_sale s ON s.id = l.sale_id WHERE l.area_group = 84"))
                .isEqualTo(105000);
        assertThat(count("SELECT s.deal_amount FROM apt_latest_sale l JOIN apt_sale s ON s.id = l.sale_id WHERE l.area_group = 59"))
                .isEqualTo(60000);
    }

    @Test
    void 달을_다시_받아도_최근_거래_테이블이_끊기지_않는다() {
        collectStore.replaceSales(SGG, "202412", List.of(sale("나", "2024-12-10", 70000, "84.5", false)));
        collectStore.replaceSales(SGG, MONTH, List.of(
                sale("가", "2025-01-10", 100000, "84.5", false),
                sale("나", "2025-01-15", 80000, "84.5", false)));
        collectService.refreshLatest(SGG);

        // 같은 달을 다시 수집: 거래 ID가 새로 매겨지고, "가"는 금액이 바뀌고, "나"의 1월 거래는 사라짐(해제 등)
        collectStore.replaceSales(SGG, MONTH, List.of(sale("가", "2025-01-10", 105000, "84.5", false)));

        // refreshLatest를 다시 부르지 않아도, 지도가 쓰는 조인에서 두 단지가 모두 나온다
        String latestAmount = "SELECT s.deal_amount FROM apt_latest_sale l JOIN apt_sale s ON s.id = l.sale_id "
                + "JOIN apt_complex c ON c.id = l.complex_id WHERE c.apt_nm = ?";
        assertThat(count("SELECT COUNT(*) FROM apt_latest_sale l JOIN apt_sale s ON s.id = l.sale_id")).isEqualTo(2);
        assertThat(count(latestAmount, "가")).isEqualTo(105000);
        assertThat(count(latestAmount, "나")).isEqualTo(70000);   // 1월 거래가 없어져서 12월 거래로 돌아감
    }

    @Test
    void 전월세도_달을_다시_받으면_최근_거래를_같이_맞춘다() {
        collectStore.replaceRents(SGG, MONTH, List.of(rent("가", "2025-01-05", 50000, 0)));
        collectService.refreshLatest(SGG);

        collectStore.replaceRents(SGG, MONTH, List.of(rent("가", "2025-01-05", 51000, 0), rent("가", "2025-01-07", 10000, 120)));

        assertThat(count("SELECT r.deposit FROM apt_latest_rent l JOIN apt_rent r ON r.id = l.rent_id WHERE l.rent_kind = 'J'"))
                .isEqualTo(51000);
        assertThat(count("SELECT r.monthly_rent FROM apt_latest_rent l JOIN apt_rent r ON r.id = l.rent_id WHERE l.rent_kind = 'M'"))
                .isEqualTo(120);
    }

    // ----- 찜 -----

    @Test
    void 찜은_한도_아래일_때만_들어가고_같은_단지는_한_번만_들어간다() {
        jdbc.update("INSERT INTO member (id, username, password_hash) VALUES (1, 'tester', 'x')");
        collectStore.replaceSales(SGG, MONTH, List.of(
                sale("가", "2025-01-01", 1, "84.5", false),
                sale("나", "2025-01-01", 1, "84.5", false),
                sale("다", "2025-01-01", 1, "84.5", false)));
        List<Long> ids = jdbc.queryForList("SELECT id FROM apt_complex ORDER BY id", Long.class);

        assertThat(favoriteMapper.insertIfUnderLimit(1, ids.get(0), 2)).isEqualTo(1);
        assertThat(favoriteMapper.insertIfUnderLimit(1, ids.get(0), 2)).isEqualTo(0);   // 이미 찜함
        assertThat(favoriteMapper.insertIfUnderLimit(1, ids.get(1), 2)).isEqualTo(1);
        assertThat(favoriteMapper.insertIfUnderLimit(1, ids.get(2), 2)).isEqualTo(0);   // 한도(2)에 걸림

        assertThat(favoriteMapper.findComplexIds(1)).containsExactly(ids.get(0), ids.get(1));
        assertThat(favoriteMapper.exists(1, ids.get(2))).isEqualTo(0);
    }

    // ----- 목록 조회 -----

    @Test
    void 목록은_정렬_기준대로_나오고_페이지가_겹치지_않는다() {
        collectStore.replaceSales(SGG, MONTH, List.of(
                sale("가", "2025-01-01", 30000, "84.5", false),
                sale("가", "2025-01-02", 10000, "84.5", false),
                sale("가", "2025-01-03", 20000, "84.5", false),
                sale("가", "2025-01-03", 20000, "84.5", false),
                sale("가", "2025-01-04", 40000, "84.5", false)));

        List<SaleRow> latest = tradeMapper.findSales("", "dateDesc", 0, 5);
        assertThat(latest).extracting(row -> row.dealDate().toString())
                .containsExactly("2025-01-04", "2025-01-03", "2025-01-03", "2025-01-02", "2025-01-01");
        assertThat(latest.get(0).aptName()).isEqualTo("가");
        assertThat(latest.get(0).umdName()).isEqualTo("종로구 사직동");

        assertThat(tradeMapper.findSales("", "amountAsc", 0, 5)).extracting(SaleRow::dealAmount)
                .containsExactly(10000, 20000, 20000, 30000, 40000);
        assertThat(tradeMapper.findSales("", "amountDesc", 0, 5)).extracting(SaleRow::dealAmount)
                .containsExactly(40000, 30000, 20000, 20000, 10000);

        // 금액이 같은 두 건이 페이지 경계에 걸려도 빠지거나 겹치지 않는다
        List<Long> ids = new ArrayList<>();
        for (int offset = 0; offset < 6; offset += 2) {
            tradeMapper.findSales("", "amountAsc", offset, 2).forEach(row -> ids.add(row.id()));
        }
        assertThat(ids).hasSize(5).doesNotHaveDuplicates();
        assertThat(tradeMapper.countSales("")).isEqualTo(5);
    }

    @Test
    void 검색어의_퍼센트와_밑줄은_문자_그대로_찾는다() {
        collectStore.replaceSales(SGG, MONTH, List.of(
                sale("자이100%", "2025-01-01", 30000, "84.5", false),
                sale("자이1000", "2025-01-02", 30000, "84.5", false),
                sale("래미안_1", "2025-01-03", 30000, "84.5", false),
                sale("래미안A1", "2025-01-04", 30000, "84.5", false)));

        assertThat(tradeMapper.findSales(SearchKeyword.escapeLike("100%"), "dateDesc", 0, 10))
                .extracting(SaleRow::aptName).containsExactly("자이100%");
        assertThat(tradeMapper.findSales(SearchKeyword.escapeLike("안_1"), "dateDesc", 0, 10))
                .extracting(SaleRow::aptName).containsExactly("래미안_1");
        assertThat(tradeMapper.countSales(SearchKeyword.escapeLike("자이"))).isEqualTo(2);
    }
}
