package com.apttrade.backend.member;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// 회원가입, 로그인, "지금 로그인한 사람" 주소를 담당합니다
// 로그아웃은 SecurityConfig에서 Spring Security가 직접 처리합니다 (POST /api/auth/logout)
//
// [로그인 방식: 세션]
//   로그인에 성공하면 서버가 "이 사람이 로그인했다"는 기록(세션)을 만들고, 브라우저에는 그 기록의 번호표(JSESSIONID 쿠키)만 줍니다
//   이후 요청마다 브라우저가 번호표를 자동으로 보내고, 서버는 번호표로 누구인지 압니다
@RestController
public class AuthController {

    private final MemberService memberService;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;

    public AuthController(MemberService memberService,
                          AuthenticationManager authenticationManager,
                          SecurityContextRepository securityContextRepository) {
        this.memberService = memberService;
        this.authenticationManager = authenticationManager;
        this.securityContextRepository = securityContextRepository;
    }

    // 화면이 보내는 아이디와 비밀번호
    public record Credentials(String username, String password) {
    }

    // "지금 로그인한 사람"의 답. 로그인하지 않았으면 username이 null입니다
    public record Me(String username) {
    }

    // 회원가입. 가입만 하고 로그인은 따로 합니다 (화면이 로그인 화면으로 보냅니다)
    // 예: POST /api/auth/signup  {"username": "tester", "password": "password1"}
    @PostMapping("/api/auth/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public void signup(@RequestBody Credentials body) {
        memberService.signup(body.username(), body.password());
    }

    // 로그인. 성공하면 세션에 로그인 정보를 넣고, 로그인한 아이디를 돌려줍니다
    // 예: POST /api/auth/login  {"username": "tester", "password": "password1"}
    @PostMapping("/api/auth/login")
    public Me login(@RequestBody Credentials body, HttpServletRequest request, HttpServletResponse response) {
        String username = body.username() == null ? "" : body.username().trim();
        String password = body.password() == null ? "" : body.password();

        // 1) 아이디와 비밀번호를 Spring Security에게 맞춰 보게 합니다
        //    (MemberService가 회원을 찾고, BCrypt로 비밀번호를 비교합니다)
        Authentication result;
        try {
            result = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(username, password));
        } catch (BadCredentialsException e) {
            // 아이디가 없는 경우와 비밀번호가 틀린 경우를 같은 문구로 답합니다
            // 따로 알려주면 "이 아이디는 가입돼 있다"는 정보를 흘리게 됩니다
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "아이디 또는 비밀번호가 맞지 않습니다.");
        } catch (AuthenticationException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인할 수 없습니다.");
        }

        // 2) 세션에는 비밀번호 해시를 뺀 회원 정보만 넣습니다
        LoginMember member = ((LoginMember) result.getPrincipal()).withoutPassword();
        Authentication loggedIn = UsernamePasswordAuthenticationToken.authenticated(
                member, null, member.getAuthorities());

        // 3) 로그인 전에 쓰던 세션 번호표가 있으면 새 번호로 바꿉니다 (세션 고정 공격 막기)
        //    누가 미리 심어 둔 번호표로 로그인하게 만든 뒤 그 번호표를 가로채는 공격이 있어서, 로그인할 때 번호를 바꿉니다
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }

        // 4) "이 사람이 로그인했다"를 세션에 저장합니다. 다음 요청부터는 Spring Security가 세션에서 꺼내 씁니다
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(loggedIn);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response);

        return new Me(member.username());
    }

    // 지금 로그인한 사람. 화면이 처음 열릴 때 불러서 로그인 상태를 알아냅니다
    // csrfToken: 이 값을 한 번 꺼내면 Spring Security가 CSRF 확인용 쿠키(XSRF-TOKEN)를 브라우저에 보내 줍니다
    //   화면은 그 쿠키 값을 로그인·찜 같은 요청에 실어 보냅니다 (SecurityConfig 참고)
    // 예: GET /api/auth/me → {"username": "tester"} 또는 {"username": null}
    @GetMapping("/api/auth/me")
    public Me me(@AuthenticationPrincipal LoginMember member, CsrfToken csrfToken) {
        csrfToken.getToken();
        return new Me(member == null ? null : member.username());
    }
}
