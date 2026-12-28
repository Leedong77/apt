package com.apttrade.backend.collect;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.apttrade.backend.geocode.GeocodeService;
import com.apttrade.backend.member.LoginMember;

// 관리용 수집 API가 켜져 있을 때(apttrade.admin.enabled=true), DB를 변경하는 API는 POST와 CSRF 검증을 거쳐야 실행된다
// 실제 수집이 돌지 않도록 서비스는 mock으로 대체한다
@SpringBootTest(properties = {"apttrade.admin.enabled=true", "apttrade.admin.member-id=42"})
@AutoConfigureMockMvc
class CollectControllerTest {

    private final LoginMember admin = new LoginMember(42, "operator", null);

    @Test
    void 비회원과_일반회원은_수집과_상태_조회가_불가능하다() throws Exception {
        LoginMember other = new LoginMember(43, "other", null);
        mvc.perform(get("/api/collect/job")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/collect/job/start").with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/collect/job").with(user(other))).andExpect(status().isForbidden());
        mvc.perform(post("/api/collect/job/start").with(user(other)).with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/collect/geocode").with(user(other)).with(csrf()))
                .andExpect(status().isForbidden());
        verify(collectJobService, never()).start(anyString(), anyString());
        verify(geocodeService, never()).geocodeAll();
    }

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private CollectService collectService;

    @MockitoBean
    private CollectRangeService collectRangeService;

    @MockitoBean
    private CollectJobService collectJobService;

    @MockitoBean
    private GeocodeService geocodeService;

    @Test
    void GET으로는_수집_작업을_시작할_수_없다() throws Exception {
        mvc.perform(get("/api/collect/job/start").with(user(admin)))
                .andExpect(status().isMethodNotAllowed());

        verify(collectJobService, never()).start(anyString(), anyString());
    }

    @Test
    void CSRF_확인값이_없는_POST는_막는다() throws Exception {
        mvc.perform(post("/api/collect/job/start").with(user(admin)))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/collect/sales").with(user(admin)).param("lawdCd", "11110").param("dealYmd", "202409"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/collect/geocode").with(user(admin)))
                .andExpect(status().isForbidden());

        verify(collectJobService, never()).start(anyString(), anyString());
        verify(collectService, never()).collectSales(anyString(), anyString());
        verify(geocodeService, never()).geocodeAll();
    }

    @Test
    void CSRF_확인값이_있는_POST만_실행된다() throws Exception {
        mvc.perform(post("/api/collect/job/start").with(user(admin)).with(csrf()))
                .andExpect(status().isOk());
        mvc.perform(post("/api/collect/job/stop").with(user(admin)).with(csrf()))
                .andExpect(status().isOk());

        verify(collectJobService).start("200601", "202311");
        verify(collectJobService).stop();
    }

    @Test
    void 진행_상황은_GET으로_볼_수_있다() throws Exception {
        mvc.perform(get("/api/collect/job").with(user(admin)))
                .andExpect(status().isOk());

        verify(collectJobService).status();
    }
}
