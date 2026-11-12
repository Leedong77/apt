package com.apttrade.backend.member;

import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

// 회원가입을 처리하고, 로그인할 때 Spring Security에게 회원 정보를 찾아 줍니다
// UserDetailsService: Spring Security가 "이 아이디의 회원 정보를 달라"고 부르는 창구입니다
@Service
public class MemberService implements UserDetailsService {

    // 아이디: 영문과 숫자만 4~20자 (화면의 회원가입 검사와 같은 규칙)
    private static final Pattern USERNAME = Pattern.compile("[a-zA-Z0-9]{4,20}");

    // 비밀번호 길이 (글자 수)
    private static final int PASSWORD_MIN = 8;
    private static final int PASSWORD_MAX = 64;

    // BCrypt가 읽을 수 있는 최대 크기(바이트). 이보다 긴 비밀번호는 BCrypt가 받지 않습니다
    // 영문과 숫자는 한 글자가 1바이트라 64자면 넉넉하지만, 한글은 한 글자가 3바이트라 25자만 돼도 넘습니다
    // 그래서 글자 수와 따로 바이트 수도 확인합니다 (화면의 회원가입 검사와 같은 규칙)
    private static final int PASSWORD_MAX_BYTES = 72;

    private final MemberMapper memberMapper;
    private final PasswordEncoder passwordEncoder;

    public MemberService(MemberMapper memberMapper, PasswordEncoder passwordEncoder) {
        this.memberMapper = memberMapper;
        this.passwordEncoder = passwordEncoder;
    }

    // 회원가입: 입력을 검사하고, 비밀번호는 BCrypt로 바꾼 값만 저장합니다
    public void signup(String username, String password) {
        if (username == null || !USERNAME.matcher(username).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "아이디는 영문과 숫자로 4~20자여야 합니다.");
        }
        if (password == null || password.length() < PASSWORD_MIN || password.length() > PASSWORD_MAX) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "비밀번호는 " + PASSWORD_MIN + "~" + PASSWORD_MAX + "자여야 합니다.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > PASSWORD_MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "비밀번호가 너무 깁니다. 한글은 24자까지 쓸 수 있습니다.");
        }

        // 같은 아이디가 있는지 먼저 물어보지 않고 바로 넣습니다
        // 먼저 물어보면, 물어본 뒤 넣기 전 사이에 다른 사람이 같은 아이디로 가입할 수 있습니다
        // DB의 "아이디 중복 금지"(uk_member_username)가 마지막 문지기 역할을 합니다
        try {
            memberMapper.insert(username, passwordEncoder.encode(password));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 사용 중인 아이디입니다.");
        }
    }

    // 로그인할 때 Spring Security가 부릅니다. 비밀번호를 맞춰 보는 일은 Spring Security가 합니다
    @Override
    public UserDetails loadUserByUsername(String username) {
        LoginMember member = memberMapper.findByUsername(username);
        if (member == null) {
            throw new UsernameNotFoundException("회원이 없습니다.");
        }
        return member;
    }
}
