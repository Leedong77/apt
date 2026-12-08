package com.apttrade.backend.trade;

import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface TradeMapper {

    // offset: 건너뛸 건수, size: 가져올 건수
    List<SaleRow> findSales(@Param("keyword") String keyword,
                            @Param("sort") String sort,
                            @Param("offset") int offset,
                            @Param("size") int size);

    long countSales(@Param("keyword") String keyword);

    List<RentRow> findRents(@Param("keyword") String keyword,
                            @Param("sort") String sort,
                            @Param("offset") int offset,
                            @Param("size") int size);

    long countRents(@Param("keyword") String keyword);
}