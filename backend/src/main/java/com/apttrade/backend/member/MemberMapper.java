package com.apttrade.backend.member;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface MemberMapper {

    // 없으면 null
    LoginMember findByUsername(@Param("username") String username);

    // 같은 아이디가 이미 있으면 유니크 제약에 걸려 DuplicateKeyException이 납니다
    void insert(@Param("username") String username, @Param("passwordHash") String passwordHash);
}
