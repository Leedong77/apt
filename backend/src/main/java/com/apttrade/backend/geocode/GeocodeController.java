package com.apttrade.backend.geocode;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

// 좌표 구하기를 실행하는 관리용 주소를 담당합니다
//
// [잠금] 설정에 apttrade.admin.enabled=true가 있을 때만 이 컨트롤러가 만들어집니다
//   이 설정은 집 컴퓨터의 application-secret.properties에만 있어서, 배포한 서버에서는 이 주소가 없습니다
@RestController
@ConditionalOnProperty(name = "apttrade.admin.enabled", havingValue = "true")
public class GeocodeController {

    private final GeocodeService geocodeService;

    public GeocodeController(GeocodeService geocodeService) {
        this.geocodeService = geocodeService;
    }

    // 좌표가 없는 단지 전부의 좌표를 구해서 채웁니다
    // DB를 바꾸는 주소라 POST입니다 (CSRF 확인을 거칩니다)
    // 예: POST /api/collect/geocode
    @PostMapping("/api/collect/geocode")
    public GeocodeResult geocode() {
        return geocodeService.geocodeAll();
    }
}