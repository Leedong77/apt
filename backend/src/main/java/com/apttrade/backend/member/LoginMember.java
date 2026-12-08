package com.apttrade.backend.member;

import java.util.Collection;
import java.util.List;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

// 로그인한 회원. Spring Security의 principal로 세션에 저장됩니다
public record LoginMember(
        long id,              // 회원 ID (찜 저장에 사용)
        String username,      // 아이디
        String passwordHash   // 비밀번호 해시. 로그인 검증에만 씁니다
) implements UserDetails {

    // 회원별 권한을 나누지 않아서 빈 목록입니다 (관리자 기능이 생기면 ROLE_ADMIN 등을 넣습니다)
    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of();
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return username;
    }

    // 비밀번호 해시를 뺀 복사본. 인증이 끝난 뒤 세션에는 이 값을 저장합니다 (AuthController)
    // 세션에 비밀번호 해시를 둘 이유가 없기 때문입니다
    public LoginMember withoutPassword() {
        return new LoginMember(id, username, null);
    }

    // 로그에 찍혀도 비밀번호 해시가 노출되지 않게 합니다
    @Override
    public String toString() {
        return "LoginMember[id=" + id + ", username=" + username + "]";
    }
}
