-- 아파트 실거래가 조회 서비스 스키마 (MySQL 8.4)
-- 새 환경에서 한 번 실행하면 DB와 테이블이 전부 만들어집니다.
-- 이미 테이블이 있는 DB에 다시 실행하면 오류가 납니다.

-- 이 파일은 UTF-8입니다. 클라이언트 기본 문자셋이 다르면(예: Docker 이미지의 mysql 클라이언트) 한글이 깨져
-- 'Data too long' 오류가 나므로, 어떤 클라이언트에서 실행해도 같게 읽히도록 지정합니다.
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS apt_trade
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

USE apt_trade;

-- 1. 단지 테이블
-- 단지 하나가 한 행입니다. 거래 테이블은 이 테이블의 id로 단지를 참조합니다.
CREATE TABLE apt_complex (
  id          BIGINT        NOT NULL AUTO_INCREMENT COMMENT '단지 번호 (화면 주소 /complex/1 의 그 번호)',
  sgg_cd      CHAR(5)       NOT NULL COMMENT '시군구 코드 (예: 11110 = 서울 종로구)',
  umd_nm      VARCHAR(40)   NOT NULL COMMENT '법정동 이름 (예: 홍파동, 남양읍 신남리)',
  jibun       VARCHAR(20)   NOT NULL COMMENT '지번',
  apt_nm      VARCHAR(100)  NOT NULL COMMENT '단지명',
  build_year  SMALLINT      NULL     COMMENT '준공연도',
  apt_seq     VARCHAR(20)   NULL     COMMENT '국토부가 붙인 단지 일련번호',
  road_nm     VARCHAR(100)  NULL     COMMENT '도로명 주소',
  lat         DECIMAL(10,7) NULL     COMMENT '위도 (좌표를 구하기 전에는 비어 있음)',
  lng         DECIMAL(10,7) NULL     COMMENT '경도',
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '이 줄이 만들어진 때',
  PRIMARY KEY (id),
  -- 구·동·지번·단지명이 같으면 같은 단지로 보고, 중복 저장을 막습니다
  UNIQUE KEY uk_complex (sgg_cd, umd_nm, jibun, apt_nm),
  -- 지도 범위 조회용
  KEY idx_complex_location (lat, lng)
  -- 단지명 인덱스는 두지 않습니다. 검색이 LIKE '%검색어%'라 인덱스로 범위를 좁힐 수 없습니다
) COMMENT = '아파트 단지';

-- 2. 매매 거래 테이블
-- 거래 한 건이 한 행입니다.
CREATE TABLE apt_sale (
  id            BIGINT       NOT NULL AUTO_INCREMENT COMMENT '거래 번호',
  complex_id    BIGINT       NOT NULL COMMENT '어느 단지의 거래인지 (apt_complex.id)',
  sgg_cd        CHAR(5)      NOT NULL COMMENT '시군구 코드. 수집기가 구·월 단위로 다시 받을 때 씁니다',
  deal_ym       CHAR(6)      NOT NULL COMMENT '계약년월 (예: 202409)',
  deal_date     DATE         NOT NULL COMMENT '계약일',
  deal_amount   INT          NOT NULL COMMENT '거래금액 (만원)',
  exclu_area    DECIMAL(8,4) NOT NULL COMMENT '전용면적 (㎡)',
  floor         INT          NULL     COMMENT '층',
  apt_dong      VARCHAR(40)  NULL     COMMENT '동 (예: 101동)',
  dealing_type  VARCHAR(10)  NULL     COMMENT '거래유형 (중개거래 또는 직거래)',
  canceled      TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '해제된 거래인지 (1이면 해제)',
  cancel_date   DATE         NULL     COMMENT '해제 사유 발생일',
  new_high      TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '신고가인지 (수집 뒤에 계산해서 채웁니다)',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '이 줄이 만들어진 때',
  PRIMARY KEY (id),
  CONSTRAINT fk_sale_complex FOREIGN KEY (complex_id) REFERENCES apt_complex (id),
  -- 단지 상세 화면: 한 단지의 거래를 최신순으로
  KEY idx_sale_complex_date (complex_id, deal_date),
  -- 목록 화면: 전체 거래를 최신순으로
  KEY idx_sale_date (deal_date),
  -- 목록 화면: 전체 거래를 금액순으로 (거래가 백만 건을 넘으면서 추가)
  KEY idx_sale_amount (deal_amount),
  -- 수집기: 구·월 단위로 지우고 다시 넣을 때
  KEY idx_sale_sgg_ym (sgg_cd, deal_ym)
) COMMENT = '아파트 매매 실거래';

-- 3. 전월세 거래 테이블
-- 월세가 0이면 전세, 0보다 크면 월세입니다.
CREATE TABLE apt_rent (
  id                BIGINT       NOT NULL AUTO_INCREMENT COMMENT '거래 번호',
  complex_id        BIGINT       NOT NULL COMMENT '어느 단지의 거래인지 (apt_complex.id)',
  sgg_cd            CHAR(5)      NOT NULL COMMENT '시군구 코드',
  deal_ym           CHAR(6)      NOT NULL COMMENT '계약년월 (예: 202409)',
  deal_date         DATE         NOT NULL COMMENT '계약일',
  deposit           INT          NOT NULL COMMENT '보증금 (만원)',
  monthly_rent      INT          NOT NULL DEFAULT 0 COMMENT '월세 (만원). 0이면 전세',
  exclu_area        DECIMAL(8,4) NOT NULL COMMENT '전용면적 (㎡)',
  floor             INT          NULL     COMMENT '층',
  contract_type     VARCHAR(10)  NULL     COMMENT '계약구분 (신규 또는 갱신)',
  contract_term     VARCHAR(20)  NULL     COMMENT '계약기간 (예: 24.09~26.09)',
  use_renewal_right TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '갱신요구권을 썼는지 (1이면 사용)',
  pre_deposit       INT          NULL     COMMENT '갱신 전 보증금 (만원)',
  pre_monthly_rent  INT          NULL     COMMENT '갱신 전 월세 (만원)',
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '이 줄이 만들어진 때',
  PRIMARY KEY (id),
  CONSTRAINT fk_rent_complex FOREIGN KEY (complex_id) REFERENCES apt_complex (id),
  -- 단지 상세 화면: 한 단지의 거래를 최신순으로
  KEY idx_rent_complex_date (complex_id, deal_date),
  -- 목록 화면: 전체 거래를 최신순으로
  KEY idx_rent_date (deal_date),
  -- 목록 화면: 전체 거래를 보증금순으로 (거래가 많아지면서 추가)
  KEY idx_rent_deposit (deposit),
  -- 수집기: 구·월 단위로 지우고 다시 넣을 때
  KEY idx_rent_sgg_ym (sgg_cd, deal_ym)
) COMMENT = '아파트 전월세 실거래';

-- 4. 회원 테이블
-- 비밀번호는 평문이 아니라 해시만 저장합니다.
CREATE TABLE member (
  id             BIGINT       NOT NULL AUTO_INCREMENT COMMENT '회원 번호',
  username       VARCHAR(20)  NOT NULL COMMENT '아이디',
  password_hash  VARCHAR(100) NOT NULL COMMENT '비밀번호를 되돌릴 수 없게 바꾼 값',
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '가입한 때',
  PRIMARY KEY (id),
  -- 같은 아이디로 중복 가입할 수 없게 합니다
  UNIQUE KEY uk_member_username (username)
) COMMENT = '회원';

-- 5. 찜 테이블
-- 회원과 단지의 조합이 한 행입니다.
CREATE TABLE favorite (
  member_id   BIGINT   NOT NULL COMMENT '찜한 회원 (member.id)',
  complex_id  BIGINT   NOT NULL COMMENT '찜한 단지 (apt_complex.id)',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '찜한 때',
  -- 복합 기본 키(회원, 단지)라서 같은 단지를 두 번 찜할 수 없습니다
  PRIMARY KEY (member_id, complex_id),
  -- 회원이 탈퇴하면 그 회원의 찜도 함께 삭제합니다
  CONSTRAINT fk_favorite_member FOREIGN KEY (member_id) REFERENCES member (id) ON DELETE CASCADE,
  CONSTRAINT fk_favorite_complex FOREIGN KEY (complex_id) REFERENCES apt_complex (id)
) COMMENT = '관심 단지';

-- 6. 수집 이력 테이블
-- 수집기가 어느 구의 어느 달을 언제 받았는지 기록합니다.
-- 중간에 끊겨도 어디까지 받았는지 알 수 있어서 이어서 받을 수 있습니다.
CREATE TABLE collect_log (
  id            BIGINT      NOT NULL AUTO_INCREMENT COMMENT '기록 번호',
  trade_type    VARCHAR(10) NOT NULL COMMENT '받은 자료의 종류 (SALE 또는 RENT)',
  sgg_cd        CHAR(5)     NOT NULL COMMENT '시군구 코드',
  deal_ym       CHAR(6)     NOT NULL COMMENT '계약년월',
  row_count     INT         NOT NULL DEFAULT 0 COMMENT '받은 거래 건수',
  collected_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '받은 때',
  PRIMARY KEY (id),
  -- 같은 종류·구·월의 이력은 한 행만 둡니다 (다시 받으면 그 행을 갱신합니다)
  UNIQUE KEY uk_collect (trade_type, sgg_cd, deal_ym)
) COMMENT = '수집 기록';

-- 7. 지역 테이블
-- 시군구 코드와 이름의 매핑입니다. 수집 대상 지역을 정하고, 주소를 조합할 때 씁니다.
-- 여기에 행을 추가하면 코드 수정 없이 수집 지역이 늘어납니다.
CREATE TABLE region (
  sgg_cd   CHAR(5)     NOT NULL COMMENT '시군구 코드 (예: 11110)',
  sido_nm  VARCHAR(20) NOT NULL COMMENT '시도 이름 (예: 서울)',
  sgg_nm   VARCHAR(20) NOT NULL COMMENT '시군구 이름 (예: 종로구, 성남시 분당구)',
  PRIMARY KEY (sgg_cd)
) COMMENT = '지역';

-- 서울 25개 구
INSERT INTO region (sgg_cd, sido_nm, sgg_nm) VALUES
  ('11110', '서울', '종로구'),
  ('11140', '서울', '중구'),
  ('11170', '서울', '용산구'),
  ('11200', '서울', '성동구'),
  ('11215', '서울', '광진구'),
  ('11230', '서울', '동대문구'),
  ('11260', '서울', '중랑구'),
  ('11290', '서울', '성북구'),
  ('11305', '서울', '강북구'),
  ('11320', '서울', '도봉구'),
  ('11350', '서울', '노원구'),
  ('11380', '서울', '은평구'),
  ('11410', '서울', '서대문구'),
  ('11440', '서울', '마포구'),
  ('11470', '서울', '양천구'),
  ('11500', '서울', '강서구'),
  ('11530', '서울', '구로구'),
  ('11545', '서울', '금천구'),
  ('11560', '서울', '영등포구'),
  ('11590', '서울', '동작구'),
  ('11620', '서울', '관악구'),
  ('11650', '서울', '서초구'),
  ('11680', '서울', '강남구'),
  ('11710', '서울', '송파구'),
  ('11740', '서울', '강동구');

-- 경기도 31개 시·군 (구가 있는 시는 구마다 한 행, 모두 47곳)
-- 부천시와 화성시는 구가 신설된 곳입니다. 국토교통부가 과거 거래도 새 구 코드로 옮겨 두어 새 코드만 씁니다
INSERT INTO region (sgg_cd, sido_nm, sgg_nm) VALUES
  ('41111', '경기', '수원시 장안구'),
  ('41113', '경기', '수원시 권선구'),
  ('41115', '경기', '수원시 팔달구'),
  ('41117', '경기', '수원시 영통구'),
  ('41131', '경기', '성남시 수정구'),
  ('41133', '경기', '성남시 중원구'),
  ('41135', '경기', '성남시 분당구'),
  ('41150', '경기', '의정부시'),
  ('41171', '경기', '안양시 만안구'),
  ('41173', '경기', '안양시 동안구'),
  ('41192', '경기', '부천시 원미구'),
  ('41194', '경기', '부천시 소사구'),
  ('41196', '경기', '부천시 오정구'),
  ('41210', '경기', '광명시'),
  ('41220', '경기', '평택시'),
  ('41250', '경기', '동두천시'),
  ('41271', '경기', '안산시 상록구'),
  ('41273', '경기', '안산시 단원구'),
  ('41281', '경기', '고양시 덕양구'),
  ('41285', '경기', '고양시 일산동구'),
  ('41287', '경기', '고양시 일산서구'),
  ('41290', '경기', '과천시'),
  ('41310', '경기', '구리시'),
  ('41360', '경기', '남양주시'),
  ('41370', '경기', '오산시'),
  ('41390', '경기', '시흥시'),
  ('41410', '경기', '군포시'),
  ('41430', '경기', '의왕시'),
  ('41450', '경기', '하남시'),
  ('41461', '경기', '용인시 처인구'),
  ('41463', '경기', '용인시 기흥구'),
  ('41465', '경기', '용인시 수지구'),
  ('41480', '경기', '파주시'),
  ('41500', '경기', '이천시'),
  ('41550', '경기', '안성시'),
  ('41570', '경기', '김포시'),
  ('41591', '경기', '화성시 만세구'),
  ('41593', '경기', '화성시 효행구'),
  ('41595', '경기', '화성시 병점구'),
  ('41597', '경기', '화성시 동탄구'),
  ('41610', '경기', '광주시'),
  ('41630', '경기', '양주시'),
  ('41650', '경기', '포천시'),
  ('41670', '경기', '여주시'),
  ('41800', '경기', '연천군'),
  ('41820', '경기', '가평군'),
  ('41830', '경기', '양평군');

-- 8. 단지별 최근 거래 테이블 (지도 조회 성능을 위한 요약 테이블)
-- 지도에 단지 300곳이 보일 때, 그 단지들의 거래 전체를 매번 정렬해서 최근 거래를 고르면 느립니다.
-- 그래서 "단지·평형별 최근 매매", "단지별 최근 전세·월세"에 해당하는 거래 ID만 미리 저장해 둡니다.
-- 거래 내용은 거래 테이블에만 있고 여기에는 ID만 있어서, 데이터가 중복되지 않습니다.
-- 수집기가 한 구를 받고 나면 그 구의 행을 지우고 다시 계산합니다.
-- 거래 ID에 외래 키를 걸지 않습니다. 수집기가 한 달 치 거래를 지우고 다시 넣을 때 제약에 걸리지 않게 하기 위해서입니다.
CREATE TABLE apt_latest_sale (
  complex_id  BIGINT   NOT NULL COMMENT '단지 번호 (apt_complex.id)',
  area_group  INT      NOT NULL COMMENT '평형 묶음: 전용면적의 소수점 아래를 버린 값 (예: 84.97 → 84)',
  sale_id     BIGINT   NOT NULL COMMENT '그 단지·평형의 가장 최근 매매 (apt_sale.id, 해제된 거래는 빼고)',
  sgg_cd      CHAR(5)  NOT NULL COMMENT '시군구 코드. 한 구만 다시 계산할 때 씁니다',
  PRIMARY KEY (complex_id, area_group),
  KEY idx_latest_sale_sgg (sgg_cd)
) COMMENT = '단지·평형별 최근 매매';

CREATE TABLE apt_latest_rent (
  complex_id  BIGINT   NOT NULL COMMENT '단지 번호 (apt_complex.id)',
  rent_kind   CHAR(1)  NOT NULL COMMENT '종류: J(전세, 월세 0) 또는 M(월세)',
  rent_id     BIGINT   NOT NULL COMMENT '그 단지의 가장 최근 전세 또는 월세 (apt_rent.id)',
  sgg_cd      CHAR(5)  NOT NULL COMMENT '시군구 코드. 한 구만 다시 계산할 때 씁니다',
  PRIMARY KEY (complex_id, rent_kind),
  KEY idx_latest_rent_sgg (sgg_cd)
) COMMENT = '단지별 최근 전세·월세';
