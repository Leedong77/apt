package com.apttrade.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

import com.apttrade.backend.member.LoginMember;
import com.apttrade.backend.member.MemberService;

// 인증·보안 설정
//
// [인가]
//   수집은 지정한 회원만, 찜은 로그인한 회원만, 지도와 목록은 누구나 조회할 수 있습니다
//   비로그인 상태로 찜 API를 호출하면 로그인 페이지로 리다이렉트하지 않고 401만 응답합니다. 화면 이동은 React가 합니다
//
// [CSRF 방어]
//   세션 방식은 브라우저가 쿠키를 자동으로 보내므로, 다른 사이트가 사용자 몰래 우리 서버로 요청을 보내게 할 수 있습니다
//   서버가 XSRF-TOKEN 쿠키로 난수 토큰을 내려주고, 프론트엔드는 상태를 바꾸는 요청(POST, PUT, DELETE)마다 그 값을 X-XSRF-TOKEN 헤더에 실어 보냅니다
//   다른 사이트는 우리 쿠키 값을 읽을 수 없어서 헤더를 맞출 수 없습니다
//   spa(): Spring Security가 제공하는 SPA용 CSRF 기본 설정입니다
@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   SecurityContextRepository securityContextRepository,
                                                   @Value("${apttrade.admin.enabled:false}") boolean enabled,
                                                   @Value("${apttrade.admin.member-id:0}") long adminId) throws Exception {
        http
                .authorizeHttpRequests(auth -> {
                    // 비활성 상태에서는 컨트롤러가 등록되지 않아 기존처럼 404를 반환합니다.
                    if (enabled) {
                        auth.requestMatchers("/api/collect/**").access((authentication, context) ->
                                new AuthorizationDecision(adminId > 0
                                        && authentication.get().getPrincipal() instanceof LoginMember member
                                        && member.id() == adminId));
                    }
                    auth.requestMatchers("/api/favorites/**", "/api/favorites").authenticated()
                            .anyRequest().permitAll();
                })
                .csrf(csrf -> csrf.spa())
                // 인증 정보는 세션에 저장합니다. AuthController가 로그인할 때 같은 저장소를 씁니다
                .securityContext(context -> context.securityContextRepository(securityContextRepository))
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                // 로그아웃: POST /api/auth/logout. 세션을 무효화하고 204로 응답합니다
                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)));

        return http.build();
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    // BCrypt는 salt가 붙어 같은 비밀번호도 해시가 매번 다르고, 계산이 느려서 무차별 대입이 어렵습니다
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // 회원 조회는 MemberService가, 비밀번호 비교는 BCrypt가 맡습니다
    @Bean
    public AuthenticationManager authenticationManager(MemberService memberService, PasswordEncoder passwordEncoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(memberService);
        provider.setPasswordEncoder(passwordEncoder);
        return new ProviderManager(provider);
    }
}
