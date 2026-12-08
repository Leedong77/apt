package com.apttrade.backend.collect;

import java.math.BigDecimal;
import java.time.LocalDate;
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

    void insertSale(@Param("complexId") long complexId,
                    @Param("sggCd") String sggCd,
                    @Param("dealYm") String dealYm,
                    @Param("dealDate") LocalDate dealDate,
                    @Param("dealAmount") int dealAmount,
                    @Param("excluArea") BigDecimal excluArea,
                    @Param("floor") Integer floor,
                    @Param("aptDong") String aptDong,
                    @Param("dealingType") String dealingType,
                    @Param("canceled") boolean canceled,
                    @Param("cancelDate") LocalDate cancelDate);

    void resetNewHigh(@Param("sggCd") String sggCd);

    void markNewHigh(@Param("sggCd") String sggCd);

    void deleteLatestSales(@Param("sggCd") String sggCd);

    void insertLatestSales(@Param("sggCd") String sggCd);

    void deleteLatestRents(@Param("sggCd") String sggCd);

    void insertLatestRents(@Param("sggCd") String sggCd);

    // 한 구의 한 달 치 전월세를 전부 삭제합니다 (재수집 전에 실행)
    void deleteRents(@Param("sggCd") String sggCd, @Param("dealYm") String dealYm);

    void insertRent(@Param("complexId") long complexId,
                    @Param("sggCd") String sggCd,
                    @Param("dealYm") String dealYm,
                    @Param("dealDate") LocalDate dealDate,
                    @Param("deposit") int deposit,
                    @Param("monthlyRent") int monthlyRent,
                    @Param("excluArea") BigDecimal excluArea,
                    @Param("floor") Integer floor,
                    @Param("contractType") String contractType,
                    @Param("contractTerm") String contractTerm,
                    @Param("useRenewalRight") boolean useRenewalRight,
                    @Param("preDeposit") Integer preDeposit,
                    @Param("preMonthlyRent") Integer preMonthlyRent);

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