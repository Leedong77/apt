package com.apttrade.backend.favorite;

import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface FavoriteMapper {

    // 먼저 찜한 순
    List<Long> findComplexIds(@Param("memberId") long memberId);

    // 단지 존재 여부 (있으면 1)
    int countComplex(@Param("complexId") long complexId);

    // 이미 찜한 단지면 아무 일도 하지 않습니다
    void insert(@Param("memberId") long memberId, @Param("complexId") long complexId);

    // 찜하지 않은 단지면 아무 일도 하지 않습니다
    void delete(@Param("memberId") long memberId, @Param("complexId") long complexId);
}
