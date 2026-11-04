package com.apttrade.backend.favorite;

import java.util.List;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

// 찜 표를 다루는 창구
// 실제 SQL은 resources/mapper/FavoriteMapper.xml에 적혀 있습니다
@Mapper
public interface FavoriteMapper {

    // 한 회원이 찜한 단지 번호들 (먼저 찜한 순서)
    List<Long> findComplexIds(@Param("memberId") long memberId);

    // 그런 번호의 단지가 있는지 (있으면 1)
    int countComplex(@Param("complexId") long complexId);

    // 찜을 넣습니다. 이미 찜한 단지면 아무 일도 하지 않습니다
    void insert(@Param("memberId") long memberId, @Param("complexId") long complexId);

    // 찜을 뺍니다. 찜하지 않은 단지면 아무 일도 하지 않습니다
    void delete(@Param("memberId") long memberId, @Param("complexId") long complexId);
}
