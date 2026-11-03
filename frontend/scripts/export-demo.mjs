// 시연용 데이터 뽑기
// 켜져 있는 서버(localhost:8080)에게 차례로 물어봐서, 받은 답을 public/demo 폴더에 파일로 저장합니다.
// 이 파일들을 화면과 함께 올려두면, 서버 없이도 화면이 데이터를 보여줄 수 있습니다.
//
// 실행: frontend 폴더에서  node scripts/export-demo.mjs   (서버가 켜져 있어야 합니다)

import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// 데이터를 받아올 서버
const SERVER = "http://localhost:8080";

// 목록 화면용으로 뽑을 최근 거래: 100건씩 20쪽 = 2,000건
const LIST_SIZE = 100;
const LIST_PAGES = 20;

// 파일을 저장할 폴더: frontend/public/demo
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "..", "public", "demo");

// 서버에 요청해서 답을 받아옵니다
async function getJson(url) {
  const res = await fetch(SERVER + url);
  if (!res.ok) {
    throw new Error(`${url} 요청이 실패했습니다. (${res.status})`);
  }
  return res.json();
}

// 받은 답을 파일로 저장합니다. 폴더가 없으면 만듭니다
async function save(file, data) {
  const full = path.join(OUT, file);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, JSON.stringify(data));
}

// 단지 상세 파일에 넣을 매매 거래 한 건: 화면이 쓰는 칸만 남겨서 파일을 작게 만듭니다
// 값이 false이거나 기본값인 칸은 아예 빼고, 화면은 "없으면 아닌 것"으로 읽습니다
function slimSale(t) {
  const row = { id: t.id, dealDate: t.dealDate, dealAmount: t.dealAmount, excluArea: t.excluArea, floor: t.floor };
  if (t.dealingType === "직거래") row.dealingType = t.dealingType;
  if (t.canceled) row.canceled = true;
  if (t.newHigh) row.newHigh = true;
  return row;
}

// 단지 상세 파일에 넣을 전월세 거래 한 건
function slimRent(t) {
  const row = { id: t.id, dealDate: t.dealDate, deposit: t.deposit, monthlyRent: t.monthlyRent, excluArea: t.excluArea, floor: t.floor };
  if (t.contractType) row.contractType = t.contractType;
  return row;
}

async function main() {
  const startedAt = Date.now();

  // 예전에 뽑아둔 파일이 있으면 지우고 새로 시작합니다
  await rm(OUT, { recursive: true, force: true });

  // 1) 지역 목록
  const regions = await getJson("/api/regions");
  await save("regions.json", regions);
  console.log(`지역 ${regions.length}곳`);

  // 2) 기준일. 시연용이라는 표시와 뽑은 날짜를 같이 적어 둡니다
  const dataInfo = await getJson("/api/data-info");
  await save("data-info.json", {
    latestDealDate: dataInfo.latestDealDate,
    sample: false,
    demo: true,
    exportedAt: new Date().toISOString().slice(0, 10)
  });

  // 3) 구마다: 단지 요약, 시장 동향, 그리고 단지마다 상세 파일
  const index = [];  // 검색에 쓸 "모든 단지의 이름과 위치"
  let complexCount = 0;

  for (const region of regions) {
    const summaries = await getJson(`/api/complexes?sggCd=${region.sggCd}`);
    await save(`summaries/${region.sggCd}.json`, summaries);

    const market = await getJson(`/api/market?sggCd=${region.sggCd}`);
    await save(`market/${region.sggCd}.json`, market);

    for (const s of summaries) {
      const c = s.complex;
      index.push({ id: c.id, aptName: c.aptName, umdName: c.umdName, lat: c.lat, lng: c.lng, sggCd: region.sggCd });

      const detail = await getJson(`/api/complexes/${c.id}`);
      await save(`complex/${c.id}.json`, {
        complex: detail.complex,
        sales: detail.sales.map(slimSale),
        rents: detail.rents.map(slimRent)
      });
      complexCount++;
    }

    console.log(`${region.sidoName} ${region.sggName}: 단지 ${summaries.length}곳 (누적 ${complexCount}곳)`);
  }

  // 4) 검색용 단지 목록
  await save("complexes-index.json", index);

  // 5) 목록 화면용 최근 거래
  for (const type of ["sale", "rent"]) {
    const items = [];
    for (let page = 1; page <= LIST_PAGES; page++) {
      const res = await getJson(`/api/trades?type=${type}&keyword=&sort=dateDesc&page=${page}&size=${LIST_SIZE}`);
      items.push(...res.items);
    }
    await save(`trades-${type}.json`, items);
    console.log(`최근 ${type === "sale" ? "매매" : "전월세"} ${items.length}건`);
  }

  const minutes = ((Date.now() - startedAt) / 60000).toFixed(1);
  console.log(`끝났습니다. 단지 ${complexCount}곳, ${minutes}분 걸렸습니다.`);
}

main().catch((error) => {
  console.error("실패했습니다:", error.message);
  process.exit(1);
});