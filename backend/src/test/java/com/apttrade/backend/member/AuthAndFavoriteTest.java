package com.apttrade.backend.member;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.apttrade.backend.favorite.FavoriteMapper;

// 회원가입, 로그인, 찜이 보안 설정과 함께 제대로 동작하는지 확인합니다
// DB 없이 돌 수 있도록 회원 표와 찜 표의 창구(Mapper)는 가짜(Mockito)로 바꿔 끼웁니다
@SpringBootTest
@AutoConfigureMockMvc
class AuthAndFavoriteTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoBean
    private MemberMapper memberMapper;

    @MockitoBean
    private FavoriteMapper favoriteMapper;

    // 가입돼 있는 회원: tester / password1
    @BeforeEach
    void 회원_한_명이_있다() {
        when(memberMapper.findByUsername("tester"))
                .thenReturn(new LoginMember(1, "tester", passwordEncoder.encode("password1")));
    }

    private String json(String username, String password) {
        return "{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}";
    }

    // 로그인하고, 그 세션(번호표)을 돌려줍니다
    private MockHttpSession 로그인() throws Exception {
        return (MockHttpSession) mvc.perform(post("/api/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json("tester", "password1")))
                .andExpect(status().isOk())
                .andReturn().getRequest().getSession(false);
    }

    // ----- 회원가입 -----

    @Test
    void 가입하면_비밀번호는_BCrypt_값으로만_저장한다() throws Exception {
        mvc.perform(post("/api/auth/signup").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json("newbie", "password1")))
                .andExpect(status().isCreated());

        ArgumentCaptor<String> hash = ArgumentCaptor.forClass(String.class);
        verify(memberMapper).insert(eq("newbie"), hash.capture());
        assertThat(hash.getValue()).isNotEqualTo("password1").startsWith("$2");
        assertThat(passwordEncoder.matches("password1", hash.getValue())).isTrue();
    }

    @Test
    void CSRF_확인값이_없으면_가입을_막는다() throws Exception {
        mvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON).content(json("newbie", "password1")))
                .andExpect(status().isForbidden());

        verify(memberMapper, never()).insert(anyString(), anyString());
    }

    @Test
    void 이미_있는_아이디면_409() throws Exception {
        doThrow(new DuplicateKeyException("uk_member_username")).when(memberMapper).insert(eq("tester"), anyString());

        mvc.perform(post("/api/auth/signup").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json("tester", "password1")))
                .andExpect(status().isConflict());
    }

    @Test
    void 아이디나_비밀번호_조건이_맞지_않으면_400() throws Exception {
        mvc.perform(post("/api/auth/signup").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json("한글아이디", "password1")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/auth/signup").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json("newbie", "short")))
                .andExpect(status().isBadRequest());
        // 한글 30자는 글자 수로는 64자 안쪽이지만 90바이트라서 BCrypt가 받지 못합니다
        mvc.perform(post("/api/auth/signup").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json("newbie", "가".repeat(30))))
                .andExpect(status().isBadRequest());

        verify(memberMapper, never()).insert(anyString(), anyString());
    }

    // ----- 로그인 -----

    @Test
    void 비밀번호가_틀리거나_없는_아이디면_똑같이_401() throws Exception {
        mvc.perform(post("/api/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json("tester", "wrong-password")))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json("nobody", "password1")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void 로그인하면_세션으로_누구인지_안다() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").doesNotExist());

        MockHttpSession session = 로그인();

        mvc.perform(get("/api/auth/me").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("tester"));
    }

    @Test
    void 로그아웃하면_세션이_끝난다() throws Exception {
        MockHttpSession session = 로그인();

        mvc.perform(post("/api/auth/logout").with(csrf()).session(session))
                .andExpect(status().isNoContent());
        assertThat(session.isInvalid()).isTrue();
    }

    // ----- 찜 -----

    @Test
    void 로그인하지_않으면_찜을_볼_수_없다() throws Exception {
        mvc.perform(get("/api/favorites")).andExpect(status().isUnauthorized());
    }

    @Test
    void 찜은_로그인한_회원의_번호로만_저장한다() throws Exception {
        when(favoriteMapper.countComplex(12)).thenReturn(1);
        when(favoriteMapper.findComplexIds(1)).thenReturn(List.of(5L));
        MockHttpSession session = 로그인();

        mvc.perform(get("/api/favorites").session(session))
                .andExpect(status().isOk())
                .andExpect(content().json("[5]"));

        mvc.perform(put("/api/favorites/12").with(csrf()).session(session))
                .andExpect(status().isNoContent());
        verify(favoriteMapper).insert(1L, 12L);
    }

    @Test
    void 없는_단지는_찜할_수_없다() throws Exception {
        when(favoriteMapper.countComplex(999)).thenReturn(0);
        MockHttpSession session = 로그인();

        mvc.perform(put("/api/favorites/999").with(csrf()).session(session))
                .andExpect(status().isNotFound());
        verify(favoriteMapper, never()).insert(anyLong(), anyLong());
    }

    @Test
    void 찜은_300곳까지() throws Exception {
        List<Long> full = new ArrayList<>(Collections.nCopies(300, 0L));
        for (int i = 0; i < 300; i++) {
            full.set(i, (long) (i + 1000));
        }
        when(favoriteMapper.countComplex(12)).thenReturn(1);
        when(favoriteMapper.findComplexIds(1)).thenReturn(full);
        MockHttpSession session = 로그인();

        mvc.perform(put("/api/favorites/12").with(csrf()).session(session))
                .andExpect(status().isBadRequest());
        verify(favoriteMapper, never()).insert(anyLong(), anyLong());
    }
}
