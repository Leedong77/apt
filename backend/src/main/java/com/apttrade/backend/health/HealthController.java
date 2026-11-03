package com.apttrade.backend.health;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// 서버와 DB가 살아 있는지 확인하는 주소를 담당합니다
// @RestController를 붙이면 돌려준 값이 화면(HTML)이 아니라 데이터(JSON)로 나갑니다
@RestController
public class HealthController {

    private final HealthMapper healthMapper;

    // 스프링이 HealthMapper를 만들어서 여기로 넣어 줍니다
    public HealthController(HealthMapper healthMapper) {
        this.healthMapper = healthMapper;
    }

    // 브라우저에서 /api/health 로 들어오면 이 메서드가 실행됩니다
    @GetMapping("/api/health")
    public Map<String, Object> health() {
        // DB에 실제로 물어봅니다. 연결이 안 되면 여기서 오류가 납니다
        int count = healthMapper.countComplexes();

        // {"status":"ok","complexCount":0} 같은 모양으로 돌려줍니다
        return Map.of("status", "ok", "complexCount", count);
    }
}