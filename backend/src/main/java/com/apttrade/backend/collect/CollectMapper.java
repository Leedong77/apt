package com.apttrade.backend.collect;

import java.util.Collection;
import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface CollectMapper {

    // 없으면 null
    Long findComplexId(@Param("sggCd") String sggCd,
                       @Param("umdNm") String umdNm,
                       @Param("jibun") String jibun,
                       @Param("aptNm") String aptNm);

    void insertComplex(@Param("sggCd") String sggCd,
                       @Param("umdNm") String umdNm,
                       @Param("jibun") String jibun,
                       @Param("aptNm") String aptNm,
                       @Param("buildYear") Integer buildYear,
                       @Param("aptSeq") String aptSeq,
                       @Param("roadNm") String roadNm);

    // 한 구의 한 달 치 매매를 전부 삭제합니다 (재수집 전에 실행)
    void deleteSales(@Param("sggCd") String sggCd, @Param("dealYm") String dealYm);

    // 여러 건을 한 번의 INSERT로 저장합니다. rows는 비어 있으면 안 됩니다
    void insertSales(@Param("sggCd") String sggCd,
                     @Param("dealYm") String dealYm,
                     @Param("rows") List<SaleInsert> rows);

    void resetNewHigh(@Param("sggCd") String sggCd);

    void markNewHigh(@Param("sggCd") String sggCd);

    void deleteLatestSales(@Param("sggCd") String sggCd);

    // 그 구·그 달에 거래가 있는 단지 ID (재수집 전에 조회)
    List<Long> findSaleComplexIds(@Param("sggCd") String sggCd, @Param("dealYm") String dealYm);

    List<Long> findRentComplexIds(@Param("sggCd") String sggCd, @Param("dealYm") String dealYm);

    // 주어진 단지들의 최근 거래만 다시 계산합니다. complexIds는 비어 있으면 안 됩니다
    void deleteLatestSalesOf(@Param("complexIds") Collection<Long> complexIds);

    void insertLatestSalesOf(@Param("complexIds") Collection<Long> complexIds);

    void deleteLatestRentsOf(@Param("complexIds") Collection<Long> complexIds);

    void insertLatestRentsOf(@Param("complexIds") Collection<Long> complexIds);

    void insertLatestSales(@Param("sggCd") String sggCd);

    void deleteLatestRents(@Param("sggCd") String sggCd);

    void insertLatestRents(@Param("sggCd") String sggCd);

    // 한 구의 한 달 치 전월세를 전부 삭제합니다 (재수집 전에 실행)
    void deleteRents(@Param("sggCd") String sggCd, @Param("dealYm") String dealYm);

    void insertRents(@Param("sggCd") String sggCd,
                     @Param("dealYm") String dealYm,
                     @Param("rows") List<RentInsert> rows);

    // 같은 종류·구·월의 이력이 이미 있으면 그 행을 갱신합니다
    void saveCollectLog(@Param("tradeType") String tradeType,
                        @Param("sggCd") String sggCd,
                        @Param("dealYm") String dealYm,
                        @Param("rowCount") int rowCount);

    // 결과가 1이면 이미 수집한 달입니다
    int countCollectLog(@Param("tradeType") String tradeType,
                        @Param("sggCd") String sggCd,
                        @Param("dealYm") String dealYm);

    // 지역 테이블의 모든 시군구 코드. 수집 대상 목록입니다
    List<String> findRegionCodes();
}