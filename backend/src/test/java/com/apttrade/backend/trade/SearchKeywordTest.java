package com.apttrade.backend.trade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.apttrade.backend.common.SearchKeyword;
import com.apttrade.backend.complex.ComplexMapper;

// 단지명 검색어 규칙: 한 글자는 받지 않고, LIKE 와일드카드(%, _)는 문자 그대로 찾는다
@SpringBootTest
@AutoConfigureMockMvc
class SearchKeywordTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private TradeMapper tradeMapper;

    @MockitoBean
    private ComplexMapper complexMapper;

    @Test
    void 와일드카드와_역슬래시를_이스케이프한다() {
        assertThat(SearchKeyword.escapeLike("50%_a\\b")).isEqualTo("50\\%\\_a\\\\b");
        assertThat(SearchKeyword.escapeLike("자이")).isEqualTo("자이");
    }

    @Test
    void 목록_검색은_한_글자면_400이고_DB를_조회하지_않는다() throws Exception {
        // 오류 응답은 ProblemDetail 형식이고, 안내 문구가 detail에 실린다
        mvc.perform(get("/api/trades").param("keyword", "자"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.detail").value("검색어는 2글자 이상 입력하세요."));
        mvc.perform(get("/api/trades").param("keyword", " _ "))
                .andExpect(status().isBadRequest());

        verify(tradeMapper, never()).findSales(anyString(), anyString(), anyInt(), anyInt());
        verify(tradeMapper, never()).countSales(anyString());
    }

    @Test
    void 목록_검색은_이스케이프한_값으로_조회하고_응답에는_받은_검색어를_돌려준다() throws Exception {
        mvc.perform(get("/api/trades").param("keyword", "%_"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.keyword").value("%_"));

        verify(tradeMapper).findSales(eq("\\%\\_"), eq("dateDesc"), eq(0), eq(10));
        verify(tradeMapper).countSales("\\%\\_");
    }

    @Test
    void 검색어가_없으면_전체_목록을_조회한다() throws Exception {
        mvc.perform(get("/api/trades"))
                .andExpect(status().isOk());

        verify(tradeMapper).findSales(eq(""), eq("dateDesc"), eq(0), eq(10));
    }

    @Test
    void 지도_검색은_한_글자면_빈_목록이고_DB를_조회하지_않는다() throws Exception {
        mvc.perform(get("/api/complexes/search").param("keyword", "_"))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));

        verify(complexMapper, never()).searchByName(anyList(), anyString(), anyInt());
    }

    @Test
    @SuppressWarnings("unchecked")
    void 지도_검색은_토큰마다_이스케이프한다() throws Exception {
        mvc.perform(get("/api/complexes/search").param("keyword", "오포 100%"))
                .andExpect(status().isOk());

        ArgumentCaptor<List<String>> tokens = ArgumentCaptor.forClass(List.class);
        verify(complexMapper).searchByName(tokens.capture(), eq("오포100\\%"), anyInt());
        assertThat(tokens.getValue()).containsExactly("오포", "100\\%");
    }
}
