package com.apttrade.backend.collect;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

// 수집한 데이터를 DB에 넣는 창구
// 실제 SQL은 resources/mapper/CollectMapper.xml에 적혀 있습니다
@Mapper
public interface CollectMapper {

    // 단지 번호를 찾습니다. 없으면 null을 돌려줍니다
    Long findComplexId(@Param("sggCd") String sggCd,
                       @Param("umdNm") String umdNm,
                       @Param("jibun") String jibun,
                       @Param("aptNm") String aptNm);

    // 단지를 새로 넣습니다
    void insertComplex(@Param("sggCd") String sggCd,
                       @Param("umdNm") String umdNm,
                       @Param("jibun") String jibun,
                       @Param("aptNm") String aptNm,
                       @Param("buildYear") Integer buildYear,
                       @Param("aptSeq") String aptSeq,
                       @Param("roadNm") String roadNm);

    // 한 구의 한 달 치 매매 거래를 전부 지웁니다 (다시 받기 전에 실행)
    void deleteSales(@Param("sggCd") String sggCd, @Param("dealYm") String dealYm);

    // 매매 거래 한 건을 넣습니다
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

    // 한 구의 신고가 표시를 전부 지웁니다 (다시 계산하기 전에 실행)
    void resetNewHigh(@Param("sggCd") String sggCd);

    // 한 구의 신고가를 계산해서 표시합니다
    void markNewHigh(@Param("sggCd") String sggCd);

    // 한 구의 "단지·평형별 최근 매매" 줄을 전부 지웁니다 (다시 계산하기 전에 실행)
    void deleteLatestSales(@Param("sggCd") String sggCd);

    // 한 구의 단지·평형별 최근 매매를 계산해서 넣습니다
    void insertLatestSales(@Param("sggCd") String sggCd);

    // 한 구의 "단지별 최근 전세·월세" 줄을 전부 지웁니다 (다시 계산하기 전에 실행)
    void deleteLatestRents(@Param("sggCd") String sggCd);

    // 한 구의 단지별 최근 전세·월세를 계산해서 넣습니다
    void insertLatestRents(@Param("sggCd") String sggCd);

    // 한 구의 한 달 치 전월세 거래를 전부 지웁니다 (다시 받기 전에 실행)
    void deleteRents(@Param("sggCd") String sggCd, @Param("dealYm") String dealYm);

    // 전월세 거래 한 건을 넣습니다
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

    // 수집 기록을 남깁니다. 같은 종류·구·달의 기록이 이미 있으면 그 줄을 고칩니다
    void saveCollectLog(@Param("tradeType") String tradeType,
                        @Param("sggCd") String sggCd,
                        @Param("dealYm") String dealYm,
                        @Param("rowCount") int rowCount);

    // 그 종류·구·달의 수집 기록이 몇 줄인지 셉니다. 1이면 이미 받은 달입니다
    int countCollectLog(@Param("tradeType") String tradeType,
                        @Param("sggCd") String sggCd,
                        @Param("dealYm") String dealYm);

    // 지역 표에 있는 모든 시군구 코드를 꺼냅니다. 수집할 구의 목록입니다
    List<String> findRegionCodes();
}