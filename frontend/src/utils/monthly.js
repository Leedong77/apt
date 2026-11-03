// 거래를 월별 또는 분기별로 묶어 통계를 내는 함수

// 숫자 배열의 평균을 구합니다 (비어 있으면 null)
function average(numbers) {
  if (numbers.length === 0) {
    return null;
  }
  // reduce: 배열을 처음부터 끝까지 돌면서 값을 하나로 합칩니다 (여기서는 전부 더하기)
  const sum = numbers.reduce((acc, n) => acc + n, 0);
  return Math.round(sum / numbers.length);
}

// "2024-09" 같은 달을 계산하기 쉬운 숫자로 바꿉니다: 2024 × 12 + 8
// 달을 숫자로 바꿔 두면 "몇 달 전"을 뺄셈 한 번으로 구할 수 있습니다
function toIndex(month) {
  const parts = month.split("-");
  return Number(parts[0]) * 12 + (Number(parts[1]) - 1);
}

// 숫자를 다시 "2024-09" 같은 달로 바꿉니다
function toMonth(index) {
  const year = Math.floor(index / 12);
  const month = index % 12 + 1;
  return year + "-" + String(month).padStart(2, "0");
}

// 어떤 달에서 몇 달 앞이나 뒤의 달을 구합니다: ("2026-10", -11) → "2025-11"
export function shiftMonth(month, diff) {
  return toMonth(toIndex(month) + diff);
}

// 지금이 몇 년 몇 월인지 구합니다: "2026-10"
export function currentMonth() {
  const now = new Date();
  return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
}

// 날짜나 달을 읽기 쉬운 글로 바꿉니다: "2025-03-14" 또는 "2025-03" → "2025년 3월"
export function monthText(value) {
  return Number(value.slice(0, 4)) + "년 " + Number(value.slice(5, 7)) + "월";
}

// 어떤 달이 속한 묶음의 정보를 만듭니다
// unit이 "quarter"면 분기로, "month"면 달 그대로 묶습니다
// label: 묶음을 구분하는 이름, title: 말풍선에 보여줄 글, axisText: 가로축에 적을 글
function bucketInfo(index, unit) {
  const year = Math.floor(index / 12);
  const month = index % 12 + 1;

  if (unit === "quarter") {
    const quarter = Math.floor((month - 1) / 3) + 1;  // 1~3월은 1, 4~6월은 2, ...
    const startMonth = (quarter - 1) * 3 + 1;
    return {
      label: year + "년 " + quarter + "분기",
      title: year + "년 " + quarter + "분기 (" + startMonth + "~" + (startMonth + 2) + "월)",
      axisText: year + "년 " + quarter + "분기"
    };
  }

  return {
    label: toMonth(index),
    title: year + "년 " + month + "월",
    axisText: String(year).slice(2) + "년 " + month + "월"  // "24년 1월"
  };
}

// 매매와 전월세 거래를 기간별로 묶어 평균 가격과 건수를 돌려줍니다
// fromMonth부터 toMonthValue까지를 unit("month" 또는 "quarter") 단위로 나눕니다
// 거래가 없는 달이나 분기도 빠뜨리지 않습니다. 그래야 그래프의 가로축에서 1년이 어디서나 같은 폭이 됩니다
export function periodStats(sales, rents, fromMonth, toMonthValue, unit) {
  const from = toIndex(fromMonth);
  const to = toIndex(toMonthValue);

  // 1) 시작 달부터 끝 달까지 훑으면서, 묶음마다 빈 바구니를 하나씩 만듭니다
  const labels = [];   // 묶음 이름을 시간순으로 기억해 둡니다
  const buckets = {};
  for (let i = from; i <= to; i++) {
    const info = bucketInfo(i, unit);
    if (!buckets[info.label]) {
      buckets[info.label] = { info: info, saleAmounts: [], jeonseDeposits: [], monthlyCount: 0 };
      labels.push(info.label);
    }
  }

  // 거래가 들어갈 바구니를 찾습니다. 기간 밖의 거래면 null을 돌려줍니다
  function bucketOf(trade) {
    const index = toIndex(trade.dealDate.slice(0, 7));  // "2024-09-12" → "2024-09"
    if (index < from || index > to) {
      return null;
    }
    return buckets[bucketInfo(index, unit).label];
  }

  // 2) 매매 거래를 바구니에 담습니다
  sales.forEach((t) => {
    const bucket = bucketOf(t);
    if (bucket) {
      bucket.saleAmounts.push(t.dealAmount);
    }
  });

  // 3) 전월세 거래를 담습니다. 월세가 0이면 전세, 0보다 크면 월세입니다
  rents.forEach((t) => {
    const bucket = bucketOf(t);
    if (!bucket) {
      return;
    }
    if (t.monthlyRent === 0) {
      bucket.jeonseDeposits.push(t.deposit);
    } else {
      bucket.monthlyCount = bucket.monthlyCount + 1;
    }
  });

  // 4) 묶음마다 평균과 건수를 냅니다. 거래가 없는 묶음은 평균이 null, 건수가 0입니다
  return labels.map((label) => {
    const bucket = buckets[label];
    return {
      label: label,
      title: bucket.info.title,
      axisText: bucket.info.axisText,
      saleAvg: average(bucket.saleAmounts),
      saleCount: bucket.saleAmounts.length,
      jeonseAvg: average(bucket.jeonseDeposits),
      jeonseCount: bucket.jeonseDeposits.length,
      monthlyCount: bucket.monthlyCount
    };
  });
}

// 가로축에 글자를 적을 자리를 고릅니다
// 모든 자리에 적으면 글자가 겹치므로, 처음부터 일정한 간격으로 건너뛰며 8개 안팎만 고릅니다
// 고른 자리는 그래프의 점과 정확히 같은 달·분기를 가리킵니다
export function pickTicks(stats) {
  const step = Math.max(1, Math.ceil(stats.length / 8));
  return stats.filter((s, i) => i % step === 0).map((s) => s.label);
}

// 묶음 이름을 넣으면 가로축에 적을 글을 돌려주는 함수를 만듭니다
export function axisTextOf(stats) {
  const texts = {};
  stats.forEach((s) => {
    texts[s.label] = s.axisText;
  });
  return (label) => texts[label] || "";
}

// 묶음 이름을 넣으면 말풍선에 보여줄 글을 돌려주는 함수를 만듭니다
export function titleOf(stats) {
  const titles = {};
  stats.forEach((s) => {
    titles[s.label] = s.title;
  });
  return (label) => titles[label] || label;
}