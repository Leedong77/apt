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

    // 이미 찜했으면 1
    int exists(@Param("memberId") long memberId, @Param("complexId") long complexId);

    // 찜이 max개 미만일 때만 넣습니다. 넣었으면 1, 한도에 걸렸거나 이미 찜한 단지면 0
    int insertIfUnderLimit(@Param("memberId") long memberId,
                           @Param("complexId") long complexId,
                           @Param("max") int max);

    // 찜하지 않은 단지면 아무 일도 하지 않습니다
    void delete(@Param("memberId") long memberId, @Param("complexId") long complexId);
}
