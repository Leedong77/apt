package com.apttrade.backend.collect;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

// apttrade.admin.enabled를 켜지 않은 서버(배포 환경)에는 수집 API가 등록되지 않는다
@SpringBootTest(properties = "apttrade.admin.enabled=false")
@AutoConfigureMockMvc
class CollectControllerDisabledTest {

    @Autowired
    private MockMvc mvc;

    @Test
    void 설정이_꺼져_있으면_수집_주소는_404() throws Exception {
        mvc.perform(post("/api/collect/job/start").with(csrf()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/collect/job"))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/collect/geocode").with(csrf()))
                .andExpect(status().isNotFound());
    }
}
