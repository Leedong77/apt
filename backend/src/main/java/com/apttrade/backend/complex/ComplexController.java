package com.apttrade.backend.complex;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ComplexController {

    private final ComplexService complexService;

    public ComplexController(ComplexService complexService) {
        this.complexService = complexService;
    }

    // 단지 요약 목록. 파라미터에 따라 네 가지로 동작합니다
    //   /api/complexes?ids=1,2,3                          → ID로 지정한 단지 (관심 단지 화면)
    //   /api/complexes?sggCd=11110                        → 한 구의 모든 단지 (시연용 파일 생성)
    //   /api/complexes?swLat=..&swLng=..&neLat=..&neLng=..  → 지도 범위 안의 단지 (지도 화면)
    //   /api/complexes                                    → 범위 제한 없음 (지도를 못 불러왔을 때)
    @GetMapping("/api/complexes")
    public List<ComplexSummary> summaries(@RequestParam(name = "ids", required = false) List<Long> ids,
                                          @RequestParam(name = "sggCd", required = false) String sggCd,
                                          @RequestParam(name = "swLat", required = false) Double swLat,
                                          @RequestParam(name = "swLng", required = false) Double swLng,
                                          @RequestParam(name = "neLat", required = false) Double neLat,
                                          @RequestParam(name = "neLng", required = false) Double neLng) {
        if (ids != null) {
            return complexService.findSummariesByIds(ids);
        }
        if (sggCd != null) {
            return complexService.findSummariesBySggCd(sggCd);
        }
        if (swLat != null && swLng != null && neLat != null && neLng != null) {
            return complexService.findSummariesInBounds(swLat, swLng, neLat, neLng);
        }
        return complexService.findAnySummaries();
    }

    // 예: /api/complexes/search?keyword=자이
    @GetMapping("/api/complexes/search")
    public List<ComplexInfo> search(@RequestParam(name = "keyword", defaultValue = "") String keyword) {
        return complexService.search(keyword);
    }

    // 예: /api/complexes/1
    @GetMapping("/api/complexes/{complexId}")
    public ComplexDetail detail(@PathVariable("complexId") long complexId) {
        return complexService.findDetail(complexId);
    }

    // 단지가 있는 지역 목록 (지도 화면의 "지역으로 이동")
    // 예: /api/regions
    @GetMapping("/api/regions")
    public List<RegionInfo> regions() {
        return complexService.findRegions();
    }

    // 데이터 기준일
    // 예: /api/data-info
    @GetMapping("/api/data-info")
    public DataInfo dataInfo() {
        return complexService.findDataInfo();
    }
}