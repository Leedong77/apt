package com.apttrade.backend.trade;

import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

// 거래 목록을 DB에서 꺼내는 창구
// 실제 SQL은 resources/mapper/TradeMapper.xml에 적혀 있습니다
@Mapper
public interface TradeMapper {

    // 조건에 맞는 매매 거래를 한 페이지만큼 꺼냅니다
    // offset: 앞에서 몇 건을 건너뛸지, size: 몇 건을 가져올지
    List<SaleRow> findSales(@Param("keyword") String keyword,
                            @Param("sort") String sort,
                            @Param("offset") int offset,
                            @Param("size") int size);

    // 조건에 맞는 매매 거래의 전체 건수
    long countSales(@Param("keyword") String keyword);

    // 조건에 맞는 전월세 거래를 한 페이지만큼 꺼냅니다
    List<RentRow> findRents(@Param("keyword") String keyword,
                            @Param("sort") String sort,
                            @Param("offset") int offset,
                            @Param("size") int size);

    // 조건에 맞는 전월세 거래의 전체 건수
    long countRents(@Param("keyword") String keyword);
}