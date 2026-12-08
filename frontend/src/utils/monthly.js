function average(numbers) {
  if (numbers.length === 0) {
    return null;
  }
  const sum = numbers.reduce((acc, n) => acc + n, 0);
  return Math.round(sum / numbers.length);
}

// "2024-09" 같은 달을 월 인덱스로 바꿉니다: 2024 × 12 + 8
// 숫자로 바꿔 두면 달 사이의 차이를 뺄셈으로 구할 수 있습니다
function toIndex(month) {
  const parts = month.split("-");
  return Number(parts[0]) * 12 + (Number(parts[1]) - 1);
}

function toMonth(index) {
  const year = Math.floor(index / 12);
  const month = index % 12 + 1;
  return year + "-" + String(month).padStart(2, "0");
}

// ("2026-10", -11) → "2025-11"
export function shiftMonth(month, diff) {
  return toMonth(toIndex(month) + diff);
}

export function currentMonth() {
  const now = new Date();
  return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
}

// "2025-03-14" 또는 "2025-03" → "2025년 3월"
export function monthText(value) {
  return Number(value.slice(0, 4)) + "년 " + Number(value.slice(5, 7)) + "월";
}

// label: 구간의 키, title: 툴팁 문구, axisText: 가로축 문구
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

// 매매와 전월세 거래를 구간별로 묶어 평균 가격과 건수를 돌려줍니다
// 거래가 없는 구간도 포함합니다. 그래야 차트 가로축에서 1년의 폭이 어디서나 같습니다
export function periodStats(sales, rents, fromMonth, toMonthValue, unit) {
  const from = toIndex(fromMonth);
  const to = toIndex(toMonthValue);

  // 1) 시작 달부터 끝 달까지 구간마다 빈 버킷을 만듭니다
  const labels = [];   // 구간 키 (시간순)
  const buckets = {};
  for (let i = from; i <= to; i++) {
    const info = bucketInfo(i, unit);
    if (!buckets[info.label]) {
      buckets[info.label] = { info: info, saleAmounts: [], jeonseDeposits: [], monthlyCount: 0 };
      labels.push(info.label);
    }
  }

  function bucketOf(trade) {
    const index = toIndex(trade.dealDate.slice(0, 7));  // "2024-09-12" → "2024-09"
    if (index < from || index > to) {
      return null;
    }
    return buckets[bucketInfo(index, unit).label];
  }

  // 2) 매매 거래를 버킷에 담습니다
  sales.forEach((t) => {
    const bucket = bucketOf(t);
    if (bucket) {
      bucket.saleAmounts.push(t.dealAmount);
    }
  });

  // 3) 전월세 거래를 담습니다. 월세가 0이면 전세입니다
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

  // 4) 구간별 평균과 건수. 거래가 없는 구간은 평균이 null, 건수가 0입니다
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

// 전부 표시하면 겹치므로 일정한 간격으로 8개 안팎만 고릅니다
export function pickTicks(stats) {
  const step = Math.max(1, Math.ceil(stats.length / 8));
  return stats.filter((s, i) => i % step === 0).map((s) => s.label);
}

export function axisTextOf(stats) {
  const texts = {};
  stats.forEach((s) => {
    texts[s.label] = s.axisText;
  });
  return (label) => texts[label] || "";
}

export function titleOf(stats) {
  const titles = {};
  stats.forEach((s) => {
    titles[s.label] = s.title;
  });
  return (label) => titles[label] || label;
}