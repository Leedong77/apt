# 13일차: 객체지향과 스프링

## 오늘의 목표
- **의존성 주입(DI)**과 **스프링 빈**을 이 프로젝트의 코드로 설명할 수 있다
- 객체지향의 핵심(캡슐화, 추상화/인터페이스, 다형성)을 이 프로젝트의 예로 말할 수 있다
- 계층을 나누는 이유를 "테스트"와 연결해서 말할 수 있다

## 1. 스프링 빈과 DI (50분)
`FavoriteController`를 봅니다.
```java
@RestController
public class FavoriteController {
    private final FavoriteService favoriteService;

    public FavoriteController(FavoriteService favoriteService) {   // ← 누가 넣어 주나?
        this.favoriteService = favoriteService;
    }
}
```
- 서버가 켜질 때 Spring이 `@RestController`, `@Service`, `@Component`, `@Mapper`, `@Bean`이 붙은 것들을 **하나씩 만들어 보관**합니다. 이것을 **빈(Bean)**이라고 합니다.
- 생성자에 필요한 것이 있으면 보관함에서 꺼내 **넣어 줍니다**. 이것이 **의존성 주입(DI)**입니다.
- 내가 `new`로 만들지 않고, Spring이 만들어 관리한다 → **제어의 역전(IoC)**.

**왜 좋은가?**
`AuthAndFavoriteTest.java`를 엽니다.
```java
@MockitoBean
private FavoriteMapper favoriteMapper;   // 진짜 대신 가짜를 보관함에 넣음
```
`FavoriteService`는 생성자로 받기만 하니까, 진짜 DB Mapper 대신 **가짜를 끼워** 넣어도 똑같이 동작합니다. 그래서 DB 없이 테스트할 수 있었습니다. 만약 `FavoriteService` 안에서 `new FavoriteMapperImpl()`처럼 직접 만들었다면 바꿔 끼울 수 없습니다.

## 2. 인터페이스와 다형성 (40분)
### 예 1: Mapper
`FavoriteMapper`는 **interface**입니다. 함수 이름만 있고 몸통이 없습니다. 실제 몸통은 MyBatis가 XML을 보고 만들어 줍니다. 테스트에서는 Mockito가 가짜 몸통을 만듭니다. **쓰는 쪽(Service)은 어느 쪽인지 모릅니다.**

### 예 2: Spring Security의 UserDetailsService
```java
public class MemberService implements UserDetailsService {
    @Override
    public UserDetails loadUserByUsername(String username) { ... }
}
```
Spring Security는 "회원을 어떻게 찾는지" 모릅니다. 그냥 `UserDetailsService`라는 **약속(인터페이스)**만 압니다. 우리가 그 약속대로 구현해서 넘기면, Spring Security는 우리 DB에서 회원을 찾게 됩니다. `LoginMember`가 `UserDetails`를 구현한 것도 같은 이유입니다.

### 예 3: 화면의 창구 스위치
`serverApi.js`와 `demoApi.js`는 같은 이름·같은 모양의 함수를 가진 두 구현입니다. 화면은 `tradeApi.js`만 보고 어느 쪽인지 모릅니다. 자바 인터페이스와 같은 생각입니다.

## 3. 캡슐화 (20분)
- `private final` 필드: 밖에서 바꿀 수 없음
- `record LoginMember`: 한번 만들면 값이 안 바뀜(불변). 세션에 넣을 때는 `withoutPassword()`로 **새 객체**를 만듦
- `LoginMember.toString()`을 직접 써서 비밀번호 해시가 로그에 찍히지 않게 함 → 감출 것은 감춘다

## 4. 계층 나누기 다시 보기 (30분)
| 계층 | 바꿀 일이 생기는 이유 | 다른 계층에 영향? |
|---|---|---|
| Controller | 주소나 입력 형식이 바뀜 | Service는 그대로 |
| Service | 규칙이 바뀜 (예: 찜 300 → 500) | SQL은 그대로 |
| Mapper/XML | SQL을 빠르게 고침 | 규칙은 그대로 |

→ "바꿀 이유가 같은 것끼리 모으고, 다른 것은 나눈다" (**단일 책임 원칙**, SOLID의 S)

## 직접 해 보기
1. `SecurityConfig`에서 `@Bean`이 붙은 함수 4개를 찾고, 각각 무엇을 만들어 보관하는지 적으세요.
2. `MemberService`는 `PasswordEncoder`를 생성자로 받습니다. 그 `PasswordEncoder`의 실제 정체(클래스)는 무엇이고, 어디서 만들어지나요?

<details><summary>정답 보기</summary>

1. `securityFilterChain`(보안 규칙), `securityContextRepository`(로그인 정보를 세션에 저장하는 곳), `passwordEncoder`(BCrypt), `authenticationManager`(아이디·비번 확인 담당).
2. `BCryptPasswordEncoder`. `SecurityConfig.passwordEncoder()`의 `@Bean`이 만들어 보관하고, Spring이 `MemberService` 생성자에 넣어 줍니다. `MemberService`는 `PasswordEncoder`라는 인터페이스만 알아서, 나중에 다른 방식으로 바꿔도 `MemberService`는 고칠 필요가 없습니다.
</details>

## 스스로 확인
1. DI가 무엇이고, 이 프로젝트에서 어떤 이득이 있었나요?
2. 인터페이스를 쓰면 무엇이 좋은가요? 예를 하나 드세요.
3. 계층을 나누면 테스트가 왜 쉬워지나요?

<details><summary>정답 보기</summary>

1. 필요한 객체를 직접 만들지 않고 Spring이 생성자로 넣어 주는 것. 테스트에서 Mapper를 가짜로 바꿔 끼워 DB 없이 로그인·찜을 시험할 수 있었습니다.
2. 쓰는 쪽이 구현을 몰라도 돼서 갈아 끼울 수 있습니다. 예: Spring Security는 `UserDetailsService`만 알고, 우리가 구현한 `MemberService`로 우리 DB에서 회원을 찾습니다.
3. 아래 계층(Mapper)만 가짜로 바꾸면 위 계층(Service, Controller)을 DB 없이 시험할 수 있습니다.
</details>

## 오늘 새로 안 것 3줄
1.
2.
3.
